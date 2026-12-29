import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  postBalancedJournal,
  postPartialReturnJournal,
  type JournalLineDraft,
} from "@/lib/ledger";
import {
  ApiHttpError,
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../../../_helpers";

export const dynamic = "force-dynamic";

const returnDocumentSchema = z.object({
  lines: z
    .array(
      z.object({
        lineId: z.string().trim().min(1),
        returnQty: z.number().min(0),
      })
    )
    .min(1, "Select at least one line to return."),
  refundMethod: z.enum(["CASH", "CARD", "CREDIT"]),
  reason: z.string().trim().max(400).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const raw = await parseJsonBody(req);
    const input = returnDocumentSchema.parse(raw);

    const activeReturnLines = input.lines.filter((l) => l.returnQty > 0);
    if (activeReturnLines.length === 0) {
      throw new ApiHttpError(
        400,
        "At least one line must have a positive return quantity."
      );
    }

    const document = await prisma.$transaction(async (tx) => {
      const workspace = await getDefaultWorkspace(tx);

      const existing = await tx.document.findFirst({
        where: { id, workspaceId: workspace.id },
        include: {
          contact: true,
          lines: {
            include: { item: true },
          },
          payments: true,
        },
      });

      if (!existing) {
        throw new ApiHttpError(404, "Document not found.");
      }

      if (existing.docType !== "INVOICE") {
        throw new ApiHttpError(
          400,
          "Partial returns can only be processed against issued invoices."
        );
      }

      const lineById = new Map(existing.lines.map((l) => [l.id, l]));

      let returnedGrossMinor = 0;
      let returnedDiscountMinor = 0;
      let refundNetMinor = 0;
      let refundTaxMinor = 0;
      let restockCogsMinor = 0;

      for (const reqLine of activeReturnLines) {
        const docLine = lineById.get(reqLine.lineId);
        if (!docLine) {
          throw new ApiHttpError(
            400,
            `Line "${reqLine.lineId}" does not belong to document ${existing.number}.`
          );
        }

        const remainingQty = docLine.qty - docLine.returnedQty;
        if (reqLine.returnQty > remainingQty + 1e-9) {
          throw new ApiHttpError(
            400,
            `Return quantity (${reqLine.returnQty}) exceeds remaining returnable quantity (${remainingQty}) for "${docLine.title}".`
          );
        }

        const newReturnedQty = Math.min(
          docLine.qty,
          docLine.returnedQty + reqLine.returnQty
        );

        // Telescoping integer minor-unit calculations guarantee zero rounding drift across multiple partial returns
        const origGross = Math.round(docLine.qty * docLine.unitPriceMinor);
        const origNet = docLine.lineTotalMinor - docLine.taxMinor;
        const origDiscount = Math.max(0, origGross - origNet);
        const origTax = docLine.taxMinor;

        const prevGross = Math.round(
          (origGross * docLine.returnedQty) / docLine.qty
        );
        const nextGross = Math.round(
          (origGross * newReturnedQty) / docLine.qty
        );
        const prevDiscount = Math.round(
          (origDiscount * docLine.returnedQty) / docLine.qty
        );
        const nextDiscount = Math.round(
          (origDiscount * newReturnedQty) / docLine.qty
        );

        const lineGrossDelta = nextGross - prevGross;
        const lineDiscountDelta = nextDiscount - prevDiscount;
        const lineNetDelta = lineGrossDelta - lineDiscountDelta;

        const prevTax = Math.round(
          (origTax * docLine.returnedQty) / docLine.qty
        );
        const nextTax = Math.round((origTax * newReturnedQty) / docLine.qty);
        const lineTaxDelta = nextTax - prevTax;

        returnedGrossMinor += lineGrossDelta;
        returnedDiscountMinor += lineDiscountDelta;
        refundNetMinor += lineNetDelta;
        refundTaxMinor += lineTaxDelta;

        await tx.documentLine.update({
          where: { id: docLine.id },
          data: { returnedQty: newReturnedQty },
        });

        if (docLine.item && docLine.item.trackStock) {
          await tx.item.update({
            where: { id: docLine.item.id },
            data: {
              stockQty: {
                increment: reqLine.returnQty,
              },
            },
          });

          const origCogs = Math.round(docLine.qty * docLine.unitCostMinor);
          const prevCogs = Math.round(
            (origCogs * docLine.returnedQty) / docLine.qty
          );
          const nextCogs = Math.round(
            (origCogs * newReturnedQty) / docLine.qty
          );
          restockCogsMinor += Math.max(0, nextCogs - prevCogs);
        }
      }

      const refundTotalMinor = refundNetMinor + refundTaxMinor;
      const returnNumber = `RET-${workspace.nextDocNumber}`;

      await tx.workspace.update({
        where: { id: workspace.id },
        data: { nextDocNumber: workspace.nextDocNumber + 1 },
      });

      const newSubtotalMinor = Math.max(
        0,
        existing.subtotalMinor - returnedGrossMinor
      );
      const newDiscountMinor = Math.max(
        0,
        existing.discountMinor - returnedDiscountMinor
      );
      const newTaxMinor = Math.max(0, existing.taxMinor - refundTaxMinor);
      const newTotalMinor = Math.max(
        0,
        existing.totalMinor - refundTotalMinor
      );

      let newPaidMinor = existing.paidMinor;

      if (input.refundMethod === "CASH" || input.refundMethod === "CARD") {
        // Create negative refund Payment record
        if (refundTotalMinor > 0) {
          await tx.payment.create({
            data: {
              workspaceId: workspace.id,
              documentId: existing.id,
              contactId: existing.contactId,
              method: input.refundMethod,
              amountMinor: -refundTotalMinor,
              currency: existing.currency,
              reference: input.reason
                ? `REFUND (${returnNumber}): ${input.reason}`
                : `REFUND-${returnNumber}`,
            },
          });
        }

        const cashExceedingPaid = Math.max(
          0,
          refundTotalMinor - existing.paidMinor
        );
        newPaidMinor = Math.max(0, existing.paidMinor - refundTotalMinor);

        // If operator refunded cash/card exceeding what customer had actually paid on a partial/open invoice,
        // adjust contact balance appropriately so AR stays synchronized
        if (cashExceedingPaid > 0 && existing.contactId) {
          await tx.contact.update({
            where: { id: existing.contactId },
            data: {
              balanceMinor: {
                increment: cashExceedingPaid,
              },
            },
          });
        }

        if (refundTotalMinor > 0 || restockCogsMinor > 0) {
          await postPartialReturnJournal(tx, {
            workspaceId: workspace.id,
            returnDocumentId: existing.id,
            returnNumber,
            originalDocumentNumber: existing.number,
            refundNetMinor,
            refundTaxMinor,
            refundMethod: input.refundMethod,
            restockCogsMinor,
          });
        }
      } else {
        // refundMethod === "CREDIT": reduce unpaid AR first, and place any excess into Customer Credits (2200)
        const unpaidMinor = Math.max(
          0,
          existing.totalMinor - existing.paidMinor
        );

        if (existing.contactId && refundTotalMinor > 0) {
          await tx.contact.update({
            where: { id: existing.contactId },
            data: {
              balanceMinor: {
                decrement: refundTotalMinor,
              },
            },
          });
        }

        if (unpaidMinor >= refundTotalMinor) {
          // Pure AR reduction
          newPaidMinor = existing.paidMinor;
          if (refundTotalMinor > 0 || restockCogsMinor > 0) {
            await postPartialReturnJournal(tx, {
              workspaceId: workspace.id,
              returnDocumentId: existing.id,
              returnNumber,
              originalDocumentNumber: existing.number,
              refundNetMinor,
              refundTaxMinor,
              refundMethod: "AR_REDUCTION",
              restockCogsMinor,
            });
          }
        } else if (unpaidMinor === 0) {
          // Pure Store Credit on already-paid invoice
          newPaidMinor = Math.max(0, existing.paidMinor - refundTotalMinor);
          if (refundTotalMinor > 0 || restockCogsMinor > 0) {
            await postPartialReturnJournal(tx, {
              workspaceId: workspace.id,
              returnDocumentId: existing.id,
              returnNumber,
              originalDocumentNumber: existing.number,
              refundNetMinor,
              refundTaxMinor,
              refundMethod: "STORE_CREDIT",
              restockCogsMinor,
            });
          }
        } else {
          // Mixed AR clearance + remaining Store Credit
          const storeCreditPortion = refundTotalMinor - unpaidMinor;
          newPaidMinor = newTotalMinor;

          const lines: JournalLineDraft[] = [];
          if (refundNetMinor > 0) {
            lines.push({
              accountCode: "4900",
              debitMinor: refundNetMinor,
              note: `Sales return ${returnNumber}`,
            });
          }
          if (refundTaxMinor > 0) {
            lines.push({
              accountCode: "2100",
              debitMinor: refundTaxMinor,
              note: `Tax reversal on ${returnNumber}`,
            });
          }
          if (unpaidMinor > 0) {
            lines.push({
              accountCode: "1200",
              creditMinor: unpaidMinor,
              note: `Receivable reversed (${existing.number})`,
            });
          }
          if (storeCreditPortion > 0) {
            lines.push({
              accountCode: "2200",
              creditMinor: storeCreditPortion,
              note: `Store credit issued (${existing.number})`,
            });
          }
          if (restockCogsMinor > 0) {
            lines.push({
              accountCode: "1300",
              debitMinor: restockCogsMinor,
              note: `Inventory restocked (${returnNumber})`,
            });
            lines.push({
              accountCode: "5000",
              creditMinor: restockCogsMinor,
              note: `COGS reversal (${returnNumber})`,
            });
          }

          if (lines.length >= 2) {
            await postBalancedJournal(tx, {
              workspaceId: workspace.id,
              memo: `Sales Return ${returnNumber} (against ${existing.number})`,
              sourceType: "RETURN",
              sourceId: existing.id,
              lines,
            });
          }
        }
      }

      const newStatus =
        newTotalMinor === 0
          ? "VOID"
          : newPaidMinor >= newTotalMinor
            ? "PAID"
            : newPaidMinor > 0
              ? "PARTIAL"
              : "OPEN";

      await tx.auditEvent.create({
        data: {
          workspaceId: workspace.id,
          actor: "Returns & Refunds Desk",
          action: "PARTIAL_RETURN",
          severity: "WARN",
          summary: `Processed return ${returnNumber} on ${existing.number} via ${input.refundMethod}${
            input.reason ? ` (${input.reason})` : ""
          }.`,
          metaJson: JSON.stringify({
            documentId: existing.id,
            documentNumber: existing.number,
            returnNumber,
            refundMethod: input.refundMethod,
            refundTotalMinor,
            reason: input.reason ?? null,
          }),
        },
      });

      return tx.document.update({
        where: { id: existing.id },
        data: {
          subtotalMinor: newSubtotalMinor,
          discountMinor: newDiscountMinor,
          taxMinor: newTaxMinor,
          totalMinor: newTotalMinor,
          paidMinor: newPaidMinor,
          status: newStatus,
        },
        include: {
          contact: true,
          lines: {
            include: { item: true },
          },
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
