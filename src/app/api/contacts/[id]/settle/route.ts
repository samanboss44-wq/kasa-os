import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { postPaymentJournal } from "@/lib/ledger";
import {
  ApiHttpError,
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../../../_helpers";

export const dynamic = "force-dynamic";

const settleSchema = z.object({
  amountMinor: z.number().int().positive("Settlement amount must be positive."),
  method: z.enum(["CASH", "CARD", "BANK"]),
  note: z.string().trim().max(300).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const raw = await parseJsonBody(req);
    const input = settleSchema.parse(raw);

    const contact = await prisma.$transaction(async (tx) => {
      const workspace = await getDefaultWorkspace(tx);

      const existing = await tx.contact.findFirst({
        where: { id, workspaceId: workspace.id },
      });
      if (!existing) {
        throw new ApiHttpError(404, "Contact not found.");
      }

      // Apply FIFO settlement against open/partial invoices so document paidMinor stays in sync with AR
      const openInvoices = await tx.document.findMany({
        where: {
          workspaceId: workspace.id,
          contactId: existing.id,
          docType: "INVOICE",
          status: { in: ["OPEN", "PARTIAL"] },
        },
        orderBy: { issuedAt: "asc" },
      });

      let remainingToAllocate = input.amountMinor;
      const settledDocNumbers: string[] = [];
      let singleDocId: string | null = null;

      for (const inv of openInvoices) {
        if (remainingToAllocate <= 0) break;
        const unpaid = Math.max(0, inv.totalMinor - inv.paidMinor);
        if (unpaid <= 0) continue;

        const applied = Math.min(remainingToAllocate, unpaid);
        const nextPaid = inv.paidMinor + applied;
        const nextStatus = nextPaid >= inv.totalMinor ? "PAID" : "PARTIAL";

        await tx.document.update({
          where: { id: inv.id },
          data: {
            paidMinor: nextPaid,
            status: nextStatus,
          },
        });

        settledDocNumbers.push(inv.number);
        if (!singleDocId && settledDocNumbers.length === 1) {
          singleDocId = inv.id;
        } else {
          singleDocId = null;
        }
        remainingToAllocate -= applied;
      }

      const payment = await tx.payment.create({
        data: {
          workspaceId: workspace.id,
          contactId: existing.id,
          documentId: singleDocId,
          method: input.method,
          amountMinor: input.amountMinor,
          currency: workspace.defaultCurrency,
          reference:
            input.note && input.note.length > 0
              ? input.note
              : settledDocNumbers.length > 0
                ? `SETTLE-${settledDocNumbers.join(",")}`
                : "ACCOUNT-SETTLE",
        },
      });

      const receivableCovered = Math.max(
        0,
        Math.min(input.amountMinor, Math.max(0, existing.balanceMinor))
      );
      const customerCreditPortionMinor = Math.max(
        0,
        input.amountMinor - receivableCovered
      );

      await postPaymentJournal(tx, {
        workspaceId: workspace.id,
        paymentId: payment.id,
        documentNumber:
          settledDocNumbers.length === 1 ? settledDocNumbers[0] : undefined,
        amountMinor: input.amountMinor,
        method: input.method,
        customerCreditPortionMinor,
        memo: input.note
          ? `Account settlement (${existing.name}) — ${input.note}`
          : `Account settlement (${existing.name})`,
      });

      await tx.auditEvent.create({
        data: {
          workspaceId: workspace.id,
          actor: "Accounts Operator",
          action: "CONTACT_SETTLEMENT",
          severity: "INFO",
          summary: `Settled ${existing.name} balance via ${input.method}${
            settledDocNumbers.length > 0
              ? ` (${settledDocNumbers.join(", ")})`
              : ""
          }.`,
          metaJson: JSON.stringify({
            contactId: existing.id,
            amountMinor: input.amountMinor,
            method: input.method,
            note: input.note ?? null,
          }),
        },
      });

      return tx.contact.update({
        where: { id: existing.id },
        data: {
          balanceMinor: {
            decrement: input.amountMinor,
          },
        },
        include: {
          _count: {
            select: {
              documents: true,
            },
          },
          documents: {
            orderBy: { issuedAt: "desc" },
            take: 10,
          },
          payments: {
            orderBy: { createdAt: "desc" },
            take: 10,
          },
        },
      });
    });

    return NextResponse.json({ contact });
  } catch (error) {
    return handleApiError(error);
  }
}
