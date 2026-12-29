import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  postPaymentJournal,
  postSaleInvoiceJournal,
} from "@/lib/ledger";
import {
  ApiHttpError,
  handleApiError,
  parseJsonBody,
} from "../../../_helpers";

export const dynamic = "force-dynamic";

const portalPaySchema = z.object({
  payerNote: z.string().trim().max(300).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const raw = await parseJsonBody(req, {});
    const input = portalPaySchema.parse(raw);

    const document = await prisma.$transaction(async (tx) => {
      const existing = await tx.document.findUnique({
        where: { publicToken: token },
        include: {
          contact: true,
          lines: {
            include: { item: true },
          },
        },
      });

      if (!existing) {
        throw new ApiHttpError(404, "Public document link not found.");
      }

      const remainingMinor = existing.totalMinor - existing.paidMinor;
      if (remainingMinor <= 0) {
        throw new ApiHttpError(400, "This document is already paid in full.");
      }

      const payment = await tx.payment.create({
        data: {
          workspaceId: existing.workspaceId,
          documentId: existing.id,
          contactId: existing.contactId,
          method: "ONLINE_PORTAL",
          amountMinor: remainingMinor,
          currency: existing.currency,
          reference:
            input.payerNote && input.payerNote.length > 0
              ? input.payerNote
              : `PORTAL-${existing.number}`,
        },
      });

      if (existing.docType === "QUOTE" || existing.docType === "RECURRING") {
        // Quote / Recurring accepted & paid directly online: convert to paid INVOICE and post full sale journal
        let productNetMinor = 0;
        let serviceNetMinor = 0;
        let cogsMinor = 0;

        for (const line of existing.lines) {
          const lineNet = line.lineTotalMinor - line.taxMinor;
          if (line.item?.type === "SERVICE") {
            serviceNetMinor += lineNet;
          } else {
            productNetMinor += lineNet;
          }
          if (line.item?.trackStock) {
            await tx.item.update({
              where: { id: line.item.id },
              data: { stockQty: { decrement: line.qty } },
            });
            cogsMinor += Math.round(line.qty * line.unitCostMinor);
          }
        }

        await postSaleInvoiceJournal(tx, {
          workspaceId: existing.workspaceId,
          documentId: existing.id,
          documentNumber: existing.number,
          productNetMinor,
          serviceNetMinor,
          taxMinor: existing.taxMinor,
          totalMinor: existing.totalMinor,
          paidMinor: existing.totalMinor,
          paymentMethod: "ONLINE_PORTAL",
          cogsMinor,
        });
      } else {
        // Standard open/partial INVOICE: settle remaining Accounts Receivable
        if (existing.contactId) {
          await tx.contact.update({
            where: { id: existing.contactId },
            data: {
              balanceMinor: {
                decrement: remainingMinor,
              },
            },
          });
        }

        await postPaymentJournal(tx, {
          workspaceId: existing.workspaceId,
          paymentId: payment.id,
          documentNumber: existing.number,
          amountMinor: remainingMinor,
          method: "ONLINE_PORTAL",
        });
      }

      await tx.auditEvent.create({
        data: {
          workspaceId: existing.workspaceId,
          actor: existing.customerName || "Client Portal",
          action: "ONLINE_PORTAL_PAYMENT",
          severity: "INFO",
          summary: "Instant online portal payment received",
          metaJson: JSON.stringify({
            documentId: existing.id,
            documentNumber: existing.number,
            amountMinor: remainingMinor,
            payerNote: input.payerNote ?? null,
          }),
        },
      });

      return tx.document.update({
        where: { id: existing.id },
        data: {
          docType:
            existing.docType === "QUOTE" ? "INVOICE" : existing.docType,
          paidMinor: existing.totalMinor,
          status: "PAID",
        },
        include: {
          contact: true,
          lines: true,
          payments: {
            orderBy: { createdAt: "desc" },
          },
        },
      });
    });

    return NextResponse.json({ document });
  } catch (error) {
    return handleApiError(error);
  }
}
