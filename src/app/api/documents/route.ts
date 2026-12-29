import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  calculateDocument,
  fromMinor,
  getCurrencyMeta,
} from "@/lib/money";
import {
  postPaymentJournal,
  postSaleInvoiceJournal,
} from "@/lib/ledger";
import {
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../_helpers";

export const dynamic = "force-dynamic";

const documentLineInputSchema = z.object({
  itemId: z.string().trim().optional().nullable(),
  title: z.string().trim().min(1, "Line title is required").max(200),
  unit: z.string().trim().min(1).max(32).optional(),
  qty: z.number().positive("Line quantity must be greater than zero"),
  unitPriceMinor: z.number().int().min(0),
  discountMinor: z.number().int().min(0).optional(),
  taxRate: z.number().min(0).max(100).optional(),
});

const paymentInputSchema = z.object({
  method: z.enum(["CARD", "CASH", "BANK"]),
  amountMinor: z.number().int().min(0),
  reference: z.string().trim().max(160).optional(),
});

const createDocumentSchema = z.object({
  docType: z.enum(["INVOICE", "QUOTE", "RECURRING"]).default("INVOICE"),
  contactId: z.string().trim().optional().nullable(),
  customerName: z.string().trim().max(200).optional().nullable(),
  currency: z.string().trim().min(3).max(8).optional(),
  lines: z
    .array(documentLineInputSchema)
    .min(1, "Document requires at least one line item."),
  orderDiscountMinor: z.number().int().min(0).optional(),
  orderDiscountPercent: z.number().min(0).max(100).optional(),
  payments: z.array(paymentInputSchema).optional(),
  recurringInterval: z.enum(["MONTHLY", "WEEKLY"]).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  redeemPoints: z.number().int().min(0).optional(),
});

export async function GET(req: Request) {
  try {
    const workspace = await getDefaultWorkspace();
    const { searchParams } = new URL(req.url);
    const rawDocType = searchParams.get("docType")?.trim().toUpperCase();
    const rawStatus = searchParams.get("status")?.trim().toUpperCase();
    const q = searchParams.get("q")?.trim();

    const where: Prisma.DocumentWhereInput = {
      workspaceId: workspace.id,
    };

    if (rawDocType && rawDocType !== "ALL") {
      if (rawDocType === "UNPAID" || rawDocType === "OPEN") {
        where.docType = "INVOICE";
        where.status = { in: ["OPEN", "PARTIAL"] };
      } else {
        where.docType = rawDocType;
      }
    }

    if (rawStatus && rawStatus !== "ALL") {
      if (rawStatus === "UNPAID") {
        where.status = { in: ["OPEN", "PARTIAL"] };
      } else {
        where.status = rawStatus;
      }
    }

    if (q && q.length > 0) {
      where.OR = [
        { number: { contains: q } },
        { customerName: { contains: q } },
        { notes: { contains: q } },
        { contact: { name: { contains: q } } },
        { contact: { company: { contains: q } } },
      ];
    }

    const documents = await prisma.document.findMany({
      where,
      include: {
        contact: true,
        lines: true,
        payments: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { issuedAt: "desc" },
    });

    return NextResponse.json({ documents });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const raw = await parseJsonBody(req);
    const input = createDocumentSchema.parse(raw);

    const result = await prisma.$transaction(async (tx) => {
      const workspace = await getDefaultWorkspace(tx);
      const currency = (
        input.currency || workspace.defaultCurrency
      ).toUpperCase();

      const contact =
        input.contactId && input.contactId.length > 0
          ? await tx.contact.findFirst({
              where: { id: input.contactId, workspaceId: workspace.id },
            })
          : null;

      const resolvedCustomerName =
        input.customerName && input.customerName.length > 0
          ? input.customerName
          : contact
            ? contact.company
              ? `${contact.name} (${contact.company})`
              : contact.name
            : null;

      // Load linked catalog items
      const itemIds = Array.from(
        new Set(
          input.lines
            .map((l) => l.itemId)
            .filter((id): id is string => Boolean(id && id.length > 0))
        )
      );

      const catalogItems =
        itemIds.length > 0
          ? await tx.item.findMany({
              where: { workspaceId: workspace.id, id: { in: itemIds } },
              include: { taxRule: true },
            })
          : [];

      const itemMap = new Map(catalogItems.map((it) => [it.id, it]));

      let autoPricedCount = 0;
      const autoPricedItemIds = new Set<string>();
      const priceOverrides: Array<{
        itemId: string;
        name: string;
        catalogPriceMinor: number;
        soldPriceMinor: number;
      }> = [];

      const preparedLines = [];
      for (const line of input.lines) {
        const linkedItem = line.itemId ? itemMap.get(line.itemId) : undefined;

        if (linkedItem) {
          if (
            linkedItem.priceMinor === 0 &&
            line.unitPriceMinor > 0 &&
            !autoPricedItemIds.has(linkedItem.id)
          ) {
            await tx.item.update({
              where: { id: linkedItem.id },
              data: { priceMinor: line.unitPriceMinor },
            });
            autoPricedItemIds.add(linkedItem.id);
            autoPricedCount += 1;
          } else if (
            linkedItem.priceMinor > 0 &&
            line.unitPriceMinor !== linkedItem.priceMinor
          ) {
            priceOverrides.push({
              itemId: linkedItem.id,
              name: linkedItem.name,
              catalogPriceMinor: linkedItem.priceMinor,
              soldPriceMinor: line.unitPriceMinor,
            });
          }
        }

        const taxRate =
          typeof line.taxRate === "number"
            ? line.taxRate
            : linkedItem?.taxRule?.rate ?? 0;

        preparedLines.push({
          item: linkedItem ?? null,
          itemId: linkedItem?.id ?? null,
          title: line.title,
          unit: line.unit ?? linkedItem?.unit ?? "pcs",
          qty: line.qty,
          unitPriceMinor: line.unitPriceMinor,
          unitCostMinor: linkedItem?.costMinor ?? 0,
          discountMinor: line.discountMinor ?? 0,
          taxRate,
        });
      }

      // Loyalty redemption handling
      const ptsToRedeem =
        contact && input.redeemPoints && input.redeemPoints > 0
          ? Math.min(input.redeemPoints, Math.max(0, contact.loyaltyPoints))
          : 0;

      const pointsDiscountMinor =
        ptsToRedeem > 0
          ? ptsToRedeem * getCurrencyMeta(currency).minorFactor
          : 0;

      const effectiveOrderDiscountMinor =
        typeof input.orderDiscountMinor === "number"
          ? input.orderDiscountMinor > 0
            ? input.orderDiscountMinor
            : pointsDiscountMinor > 0
              ? pointsDiscountMinor
              : 0
          : pointsDiscountMinor > 0
            ? pointsDiscountMinor
            : undefined;

      const calc = calculateDocument({
        lines: preparedLines.map((l) => ({
          qty: l.qty,
          unitPriceMinor: l.unitPriceMinor,
          unitCostMinor: l.unitCostMinor,
          lineDiscountMinor: l.discountMinor,
          taxRate: l.taxRate,
        })),
        documentDiscountMinor: effectiveOrderDiscountMinor,
        documentDiscountPercent:
          effectiveOrderDiscountMinor === undefined
            ? input.orderDiscountPercent
            : undefined,
      });

      // Generate collision-free sequential document number
      const prefix =
        input.docType === "QUOTE"
          ? "QUO"
          : input.docType === "RECURRING"
            ? "REC"
            : "INV";

      let seqNum = workspace.nextDocNumber;
      let docNumber = `${prefix}-${seqNum}`;
      while (
        await tx.document.findUnique({
          where: {
            workspaceId_number: {
              workspaceId: workspace.id,
              number: docNumber,
            },
          },
          select: { id: true },
        })
      ) {
        seqNum += 1;
        docNumber = `${prefix}-${seqNum}`;
      }

      await tx.workspace.update({
        where: { id: workspace.id },
        data: { nextDocNumber: seqNum + 1 },
      });

      const publicToken = `kasa-pub-${crypto.randomUUID().slice(0, 12)}`;

      const validPayments =
        input.docType === "INVOICE"
          ? (input.payments ?? []).filter((p) => p.amountMinor > 0)
          : [];

      const paidMinor =
        input.docType === "INVOICE"
          ? validPayments.reduce((sum, p) => sum + p.amountMinor, 0)
          : 0;

      const status =
        input.docType !== "INVOICE"
          ? "OPEN"
          : paidMinor >= calc.totalMinor
            ? "PAID"
            : paidMinor > 0
              ? "PARTIAL"
              : "OPEN";

      const recurringInterval =
        input.docType === "RECURRING"
          ? input.recurringInterval ?? "MONTHLY"
          : input.recurringInterval ?? null;

      const nextRunDate =
        input.docType === "RECURRING"
          ? new Date(
              Date.now() +
                (recurringInterval === "WEEKLY" ? 7 : 30) * 86400_000
            )
          : null;

      const createdDoc = await tx.document.create({
        data: {
          workspaceId: workspace.id,
          number: docNumber,
          docType: input.docType,
          status,
          currency,
          contactId: contact?.id ?? null,
          customerName: resolvedCustomerName,
          subtotalMinor: calc.subtotalMinor,
          discountMinor: calc.discountMinor,
          taxMinor: calc.taxMinor,
          totalMinor: calc.totalMinor,
          paidMinor,
          publicToken,
          recurringInterval,
          nextRunDate,
          notes: input.notes ?? null,
          dueAt:
            input.docType === "INVOICE" && status !== "PAID"
              ? new Date(Date.now() + 14 * 86400_000)
              : input.docType === "QUOTE"
                ? new Date(Date.now() + 7 * 86400_000)
                : null,
          lines: {
            create: preparedLines.map((pl, idx) => ({
              itemId: pl.itemId,
              title: pl.title,
              unit: pl.unit,
              qty: calc.lines[idx].qty,
              unitPriceMinor: calc.lines[idx].unitPriceMinor,
              unitCostMinor: calc.lines[idx].unitCostMinor,
              discountMinor: calc.lines[idx].discountMinor,
              taxRate: calc.lines[idx].taxRate,
              taxMinor: calc.lines[idx].taxMinor,
              lineTotalMinor: calc.lines[idx].lineTotalMinor,
            })),
          },
        },
      });

      if (autoPricedCount > 0) {
        await tx.auditEvent.create({
          data: {
            workspaceId: workspace.id,
            actor: "POS / Billing Engine",
            action: "FIRST_SALE_AUTO_PRICE",
            severity: "INFO",
            summary: `Auto-saved catalog unit price for ${autoPricedCount} previously unpriced item(s) on ${docNumber}.`,
          },
        });
      }

      if (input.docType === "INVOICE") {
        // 1. Decrement stock on stock-tracked items
        for (const pl of preparedLines) {
          if (pl.item && pl.item.trackStock) {
            await tx.item.update({
              where: { id: pl.item.id },
              data: {
                stockQty: {
                  decrement: pl.qty,
                },
              },
            });
          }
        }

        // 2. Partition product vs service net revenue & perpetual COGS (for stock-tracked items)
        let productNetMinor = 0;
        let serviceNetMinor = 0;
        let perpetualCogsMinor = 0;

        preparedLines.forEach((pl, idx) => {
          const lineCalc = calc.lines[idx];
          if (pl.item?.type === "SERVICE") {
            serviceNetMinor += lineCalc.netMinor;
          } else {
            productNetMinor += lineCalc.netMinor;
          }
          if (pl.item?.trackStock) {
            perpetualCogsMinor += lineCalc.cogsMinor;
          }
        });

        // 3. Create Payment records & post balanced double-entry journal(s) without double-counting
        if (validPayments.length === 0) {
          if (calc.totalMinor > 0 || perpetualCogsMinor > 0) {
            await postSaleInvoiceJournal(tx, {
              workspaceId: workspace.id,
              documentId: createdDoc.id,
              documentNumber: docNumber,
              productNetMinor,
              serviceNetMinor,
              taxMinor: calc.taxMinor,
              totalMinor: calc.totalMinor,
              paidMinor: 0,
              cogsMinor: perpetualCogsMinor,
            });
          }
        } else if (validPayments.length === 1) {
          const singlePay = validPayments[0];
          await tx.payment.create({
            data: {
              workspaceId: workspace.id,
              documentId: createdDoc.id,
              contactId: contact?.id ?? null,
              method: singlePay.method,
              amountMinor: singlePay.amountMinor,
              currency,
              reference: singlePay.reference ?? `POS-${singlePay.method}-${seqNum}`,
            },
          });

          if (
            calc.totalMinor > 0 ||
            singlePay.amountMinor > 0 ||
            perpetualCogsMinor > 0
          ) {
            await postSaleInvoiceJournal(tx, {
              workspaceId: workspace.id,
              documentId: createdDoc.id,
              documentNumber: docNumber,
              productNetMinor,
              serviceNetMinor,
              taxMinor: calc.taxMinor,
              totalMinor: calc.totalMinor,
              paidMinor: singlePay.amountMinor,
              paymentMethod: singlePay.method,
              cogsMinor: perpetualCogsMinor,
            });
          }
        } else {
          // Split payments across multiple methods (e.g. CASH + CARD):
          // Book full invoice to AR first, then settle each payment against its exact asset account
          if (calc.totalMinor > 0 || perpetualCogsMinor > 0) {
            await postSaleInvoiceJournal(tx, {
              workspaceId: workspace.id,
              documentId: createdDoc.id,
              documentNumber: docNumber,
              productNetMinor,
              serviceNetMinor,
              taxMinor: calc.taxMinor,
              totalMinor: calc.totalMinor,
              paidMinor: 0,
              cogsMinor: perpetualCogsMinor,
            });
          }

          let remainingReceivable = calc.totalMinor;
          for (const pay of validPayments) {
            const createdPayment = await tx.payment.create({
              data: {
                workspaceId: workspace.id,
                documentId: createdDoc.id,
                contactId: contact?.id ?? null,
                method: pay.method,
                amountMinor: pay.amountMinor,
                currency,
                reference: pay.reference ?? `SPLIT-${pay.method}-${seqNum}`,
              },
            });

            const arCovered = Math.max(
              0,
              Math.min(remainingReceivable, pay.amountMinor)
            );
            const creditPortion = Math.max(0, pay.amountMinor - arCovered);
            remainingReceivable -= arCovered;

            await postPaymentJournal(tx, {
              workspaceId: workspace.id,
              paymentId: createdPayment.id,
              documentNumber: docNumber,
              amountMinor: pay.amountMinor,
              method: pay.method,
              customerCreditPortionMinor: creditPortion,
            });
          }
        }

        // 4. Update Contact balance & loyalty points
        if (contact) {
          const balanceDelta = calc.totalMinor - paidMinor;
          const majorTotal = fromMinor(calc.totalMinor, currency);
          const earnedPoints = Math.max(
            0,
            Math.floor((majorTotal * workspace.loyaltyRate) / 100)
          );
          const netPointsDelta = earnedPoints - ptsToRedeem;

          await tx.contact.update({
            where: { id: contact.id },
            data: {
              balanceMinor: {
                increment: balanceDelta,
              },
              loyaltyPoints: Math.max(
                0,
                contact.loyaltyPoints + netPointsDelta
              ),
            },
          });
        }

        // 5. Anti-fraud AuditEvent (WARN) on manual price override or >= 15% discount
        const highDiscount =
          calc.subtotalMinor > 0 &&
          calc.discountMinor * 100 >= calc.subtotalMinor * 15;

        if (priceOverrides.length > 0 || highDiscount) {
          const discountPct =
            calc.subtotalMinor > 0
              ? Math.round((calc.discountMinor / calc.subtotalMinor) * 1000) /
                10
              : 0;
          const reasons: string[] = [];
          if (priceOverrides.length > 0) {
            reasons.push(
              `manual price override on ${priceOverrides
                .map((o) => o.name)
                .join(", ")}`
            );
          }
          if (highDiscount) {
            reasons.push(`elevated discount (${discountPct}%)`);
          }

          await tx.auditEvent.create({
            data: {
              workspaceId: workspace.id,
              actor: "POS Register Operator",
              action:
                priceOverrides.length > 0
                  ? "PRICE_OVERRIDE_DETECTED"
                  : "HIGH_DISCOUNT_DETECTED",
              severity: "WARN",
              summary: `Flagged ${docNumber}: ${reasons.join(" & ")}.`,
              metaJson: JSON.stringify({
                documentId: createdDoc.id,
                documentNumber: docNumber,
                discountPercent: discountPct,
                priceOverrides,
              }),
            },
          });
        }
      }

      const document = await tx.document.findUniqueOrThrow({
        where: { id: createdDoc.id },
        include: {
          contact: true,
          lines: true,
          payments: {
            orderBy: { createdAt: "desc" },
          },
        },
      });

      return { document, autoPricedCount };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
