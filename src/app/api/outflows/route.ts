import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  canAccessFinance,
  canRecordOutflow,
  getActiveUser,
} from "@/lib/auth";
import { checkAndAutoResetDemoIfExpired } from "@/lib/demo-guard";
import {
  postInventoryPurchase,
  postOperatingExpense,
  postPartnerDraw,
  type StoredInventoryPurchaseLine,
} from "@/lib/ledger";
import {
  ApiHttpError,
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../_helpers";

export const dynamic = "force-dynamic";

const DEFAULT_EXPENSE_CATEGORIES = [
  "Commission",
  "Rent",
  "Supplies",
  "Utilities",
] as const;

const OUTFLOW_KINDS = ["PURCHASE", "EXPENSE", "PARTNER_DRAW"] as const;
type OutflowKind = (typeof OUTFLOW_KINDS)[number];

function isOutflowKind(value: string): value is OutflowKind {
  return (OUTFLOW_KINDS as readonly string[]).includes(value);
}

function parseDateBound(
  raw: string | null,
  bound: "from" | "to"
): Date | undefined {
  if (!raw || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const iso =
      bound === "to"
        ? `${trimmed}T23:59:59.999Z`
        : `${trimmed}T00:00:00.000Z`;
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) {
      throw new ApiHttpError(400, `Invalid "${bound}" date filter.`);
    }
    return parsed;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiHttpError(400, `Invalid "${bound}" date filter.`);
  }
  return parsed;
}

function parseOptionalOccurredAt(raw?: string | null): Date | undefined {
  if (!raw || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T12:00:00.000Z`)
    : new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiHttpError(400, "Invalid occurredAt date.");
  }
  return parsed;
}

function parsePurchaseLines(
  linesJson: string | null
): StoredInventoryPurchaseLine[] {
  if (!linesJson) return [];
  try {
    const parsed = JSON.parse(linesJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is Record<string, unknown> =>
          Boolean(entry) && typeof entry === "object"
      )
      .map((entry) => ({
        itemId: typeof entry.itemId === "string" ? entry.itemId : "",
        title: typeof entry.title === "string" ? entry.title : "Item",
        qty: typeof entry.qty === "number" && Number.isFinite(entry.qty) ? entry.qty : 0,
        unitCostMinor:
          typeof entry.unitCostMinor === "number" &&
          Number.isFinite(entry.unitCostMinor)
            ? Math.round(entry.unitCostMinor)
            : 0,
      }))
      .filter((line) => line.itemId && line.qty > 0);
  } catch {
    return [];
  }
}

const createPartnerSchema = z.object({
  action: z.literal("CREATE_PARTNER"),
  name: z.string().trim().min(1, "Partner name is required.").max(120),
  roleTitle: z.string().trim().max(120).nullable().optional(),
});

const createPurchaseSchema = z.object({
  action: z.literal("CREATE_PURCHASE"),
  lines: z
    .array(
      z.object({
        itemId: z.string().trim().min(1, "Item ID is required."),
        qty: z.number().positive("Quantity must be greater than zero."),
        unitCostMinor: z
          .number()
          .int()
          .min(0, "Unit cost must be non-negative integer minor units."),
        title: z.string().trim().max(200).optional(),
      })
    )
    .min(1, "At least one purchase line is required."),
  paidMinor: z.number().int().min(0).optional(),
  paymentMethod: z.enum(["CASH", "BANK", "CREDIT"]),
  contactId: z.string().trim().min(1).nullable().optional(),
  title: z.string().trim().max(200).optional(),
  occurredAt: z.string().trim().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

const createExpenseSchema = z.object({
  action: z.literal("CREATE_EXPENSE"),
  category: z.string().trim().min(1, "Expense category is required.").max(80),
  title: z.string().trim().min(1, "Expense title is required.").max(200),
  amountMinor: z
    .number()
    .int()
    .positive("Expense amountMinor must be greater than zero."),
  paymentMethod: z.enum(["CASH", "BANK"]),
  contactId: z.string().trim().min(1).nullable().optional(),
  occurredAt: z.string().trim().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

const createDrawSchema = z.object({
  action: z.literal("CREATE_DRAW"),
  partnerId: z.string().trim().min(1, "Partner ID is required."),
  amountMinor: z
    .number()
    .int()
    .positive("Partner draw amountMinor must be greater than zero."),
  paymentMethod: z.enum(["CASH", "BANK"]),
  title: z.string().trim().max(200).optional(),
  occurredAt: z.string().trim().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET(request: Request) {
  try {
    await checkAndAutoResetDemoIfExpired().catch(() => null);

    const user = await getActiveUser(request);
    if (!user && process.env.KASA_AUTH_STRICT === "true") {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }
    if (user && !canAccessFinance(user.role)) {
      return NextResponse.json(
        { error: "Forbidden for role" },
        { status: 403 }
      );
    }

    const workspace =
      (user?.workspaceId
        ? await prisma.workspace.findUnique({
            where: { id: user.workspaceId },
          })
        : null) ?? (await getDefaultWorkspace());

    const url = new URL(request.url);
    const fromDate = parseDateBound(url.searchParams.get("from"), "from");
    const toDate = parseDateBound(url.searchParams.get("to"), "to");
    const rawKind = url.searchParams.get("kind")?.trim().toUpperCase() ?? "";
    const kindFilter = isOutflowKind(rawKind) ? rawKind : null;
    if (rawKind && !kindFilter) {
      throw new ApiHttpError(
        400,
        'Invalid kind filter. Expected "PURCHASE", "EXPENSE", or "PARTNER_DRAW".'
      );
    }
    const partnerIdFilter = url.searchParams.get("partnerId")?.trim() || null;
    const categoryFilter = url.searchParams.get("category")?.trim() || null;
    const qFilter = url.searchParams.get("q")?.trim().toLowerCase() || null;

    const occurredAtWhere =
      fromDate || toDate
        ? {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          }
        : undefined;

    const [partners, periodOutflows, historicalExpenseCategories] =
      await Promise.all([
        prisma.partner.findMany({
          where: { workspaceId: workspace.id, isActive: true },
          orderBy: { createdAt: "asc" },
        }),
        prisma.outflow.findMany({
          where: {
            workspaceId: workspace.id,
            ...(occurredAtWhere ? { occurredAt: occurredAtWhere } : {}),
          },
          include: {
            partner: true,
            contact: true,
          },
          orderBy: { occurredAt: "desc" },
          take: 300,
        }),
        prisma.outflow.findMany({
          where: {
            workspaceId: workspace.id,
            kind: "EXPENSE",
            category: { not: null },
          },
          select: { category: true },
          distinct: ["category"],
        }),
      ]);

    // 1. Compute period totals + aggregations
    let purchasesMinor = 0;
    let expensesMinor = 0;
    let drawsMinor = 0;
    let purchasedUnits = 0;

    const partnerAccMap = new Map<
      string,
      { totalDrawnMinor: number; drawCount: number; lastDrawAt: string | null }
    >();
    for (const p of partners) {
      partnerAccMap.set(p.id, {
        totalDrawnMinor: 0,
        drawCount: 0,
        lastDrawAt: null,
      });
    }

    const itemAccMap = new Map<
      string,
      {
        itemId: string;
        title: string;
        totalQty: number;
        totalSpentMinor: number;
        lastPurchasedAt: string;
      }
    >();

    const categoryAccMap = new Map<
      string,
      { category: string; totalMinor: number; count: number }
    >();

    const categorySet = new Map<string, string>();
    for (const defCat of DEFAULT_EXPENSE_CATEGORIES) {
      categorySet.set(defCat.toLowerCase(), defCat);
    }
    for (const row of historicalExpenseCategories) {
      const cat = row.category?.trim();
      if (cat && !categorySet.has(cat.toLowerCase())) {
        categorySet.set(cat.toLowerCase(), cat);
      }
    }

    for (const outflow of periodOutflows) {
      const isoDate = outflow.occurredAt.toISOString();

      if (outflow.kind === "PURCHASE") {
        purchasesMinor += outflow.amountMinor;
        const lines = parsePurchaseLines(outflow.linesJson);
        for (const line of lines) {
          purchasedUnits += line.qty;
          const lineSpent = Math.round(line.qty * line.unitCostMinor);
          const existing = itemAccMap.get(line.itemId);
          if (existing) {
            existing.totalQty += line.qty;
            existing.totalSpentMinor += lineSpent;
            if (isoDate > existing.lastPurchasedAt) {
              existing.lastPurchasedAt = isoDate;
              existing.title = line.title || existing.title;
            }
          } else {
            itemAccMap.set(line.itemId, {
              itemId: line.itemId,
              title: line.title,
              totalQty: line.qty,
              totalSpentMinor: lineSpent,
              lastPurchasedAt: isoDate,
            });
          }
        }
      } else if (outflow.kind === "EXPENSE") {
        expensesMinor += outflow.amountMinor;
        const rawCat = outflow.category?.trim() || "General";
        const catKey = rawCat.toLowerCase();
        const canonicalCat = categorySet.get(catKey) ?? rawCat;
        if (!categorySet.has(catKey)) {
          categorySet.set(catKey, canonicalCat);
        }

        const existingCat = categoryAccMap.get(catKey);
        if (existingCat) {
          existingCat.totalMinor += outflow.amountMinor;
          existingCat.count += 1;
        } else {
          categoryAccMap.set(catKey, {
            category: canonicalCat,
            totalMinor: outflow.amountMinor,
            count: 1,
          });
        }
      } else if (outflow.kind === "PARTNER_DRAW") {
        drawsMinor += outflow.amountMinor;
        if (outflow.partnerId) {
          const pAcc = partnerAccMap.get(outflow.partnerId);
          if (pAcc) {
            pAcc.totalDrawnMinor += outflow.amountMinor;
            pAcc.drawCount += 1;
            if (!pAcc.lastDrawAt || isoDate > pAcc.lastDrawAt) {
              pAcc.lastDrawAt = isoDate;
            }
          }
        }
      }
    }

    const allMinor = purchasesMinor + expensesMinor + drawsMinor;

    // 2. Partner stats for EVERY active Partner (including 0-draw partners)
    const partnerStats = partners.map((p) => {
      const acc = partnerAccMap.get(p.id) ?? {
        totalDrawnMinor: 0,
        drawCount: 0,
        lastDrawAt: null,
      };
      return {
        partnerId: p.id,
        name: p.name,
        roleTitle: p.roleTitle ?? null,
        totalDrawnMinor: acc.totalDrawnMinor,
        drawCount: acc.drawCount,
        lastDrawAt: acc.lastDrawAt,
      };
    });

    // 3. Item stats joined with live Item.stockQty
    const purchasedItemIds = Array.from(itemAccMap.keys());
    const liveItems =
      purchasedItemIds.length > 0
        ? await prisma.item.findMany({
            where: {
              workspaceId: workspace.id,
              id: { in: purchasedItemIds },
            },
            select: {
              id: true,
              name: true,
              stockQty: true,
            },
          })
        : [];
    const liveItemById = new Map(liveItems.map((it) => [it.id, it]));

    const itemStats = Array.from(itemAccMap.values())
      .map((acc) => {
        const live = liveItemById.get(acc.itemId);
        const avgUnitCostMinor =
          acc.totalQty > 0 ? Math.round(acc.totalSpentMinor / acc.totalQty) : 0;
        return {
          itemId: acc.itemId,
          title: live?.name ?? acc.title,
          totalQty: acc.totalQty,
          totalSpentMinor: acc.totalSpentMinor,
          avgUnitCostMinor,
          currentStockQty: live?.stockQty ?? 0,
          lastPurchasedAt: acc.lastPurchasedAt,
        };
      })
      .sort((a, b) => b.totalSpentMinor - a.totalSpentMinor);

    // 4. Category stats & available categories list
    const categories = Array.from(categorySet.values());
    const categoryStats = Array.from(categoryAccMap.values()).sort(
      (a, b) => b.totalMinor - a.totalMinor
    );

    // 5. Optional filtering on returned outflows list
    const outflows = periodOutflows.filter((o) => {
      if (kindFilter && o.kind !== kindFilter) return false;
      if (partnerIdFilter && o.partnerId !== partnerIdFilter) return false;
      if (
        categoryFilter &&
        (o.category ?? "").trim().toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (qFilter) {
        const haystack = [
          o.title,
          o.category ?? "",
          o.notes ?? "",
          o.partner?.name ?? "",
          o.contact?.name ?? "",
          o.linesJson ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(qFilter)) return false;
      }
      return true;
    });

    return NextResponse.json({
      outflows,
      partners,
      categories,
      totals: {
        allMinor,
        purchasesMinor,
        expensesMinor,
        drawsMinor,
        purchasedUnits,
      },
      partnerStats,
      itemStats,
      categoryStats,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getActiveUser(request);
    if (!user || !canRecordOutflow(user.role)) {
      return NextResponse.json(
        { error: "Forbidden for role" },
        { status: 403 }
      );
    }

    const workspace =
      (await prisma.workspace.findUnique({
        where: { id: user.workspaceId },
      })) ?? (await getDefaultWorkspace());

    const raw = await parseJsonBody<Record<string, unknown>>(request);
    const action =
      typeof raw.action === "string" ? raw.action.trim().toUpperCase() : "";

    if (action === "CREATE_PARTNER") {
      const input = createPartnerSchema.parse({ ...raw, action });
      const partner = await prisma.partner.upsert({
        where: {
          workspaceId_name: {
            workspaceId: workspace.id,
            name: input.name,
          },
        },
        update: {
          isActive: true,
          ...(input.roleTitle !== undefined
            ? { roleTitle: input.roleTitle?.trim() || null }
            : {}),
        },
        create: {
          workspaceId: workspace.id,
          name: input.name,
          roleTitle: input.roleTitle?.trim() || null,
          isActive: true,
        },
      });

      return NextResponse.json({ partner }, { status: 201 });
    }

    if (action === "CREATE_PURCHASE") {
      const input = createPurchaseSchema.parse({ ...raw, action });
      const occurredAt = parseOptionalOccurredAt(input.occurredAt);

      const result = await prisma.$transaction(async (tx) => {
        const posted = await postInventoryPurchase(tx, {
          workspaceId: workspace.id,
          lines: input.lines,
          paidMinor: input.paidMinor,
          paymentMethod: input.paymentMethod,
          contactId: input.contactId || undefined,
          title: input.title,
          occurredAt,
          notes: input.notes || undefined,
        });

        await tx.auditEvent.create({
          data: {
            workspaceId: workspace.id,
            actor: user.name,
            action: "INVENTORY_PURCHASE_POSTED",
            severity: "INFO",
            summary: `Recorded stock purchase "${posted.outflow.title}" (${posted.outflow.paymentMethod}).`,
            metaJson: JSON.stringify({
              outflowId: posted.outflow.id,
              journalEntryId: posted.journalEntry.id,
              amountMinor: posted.outflow.amountMinor,
              paidMinor: posted.outflow.paidMinor,
              paymentMethod: posted.outflow.paymentMethod,
            }),
          },
        });

        return posted;
      });

      return NextResponse.json(result, { status: 201 });
    }

    if (action === "CREATE_EXPENSE") {
      const input = createExpenseSchema.parse({ ...raw, action });
      const occurredAt = parseOptionalOccurredAt(input.occurredAt);

      const result = await prisma.$transaction(async (tx) => {
        const posted = await postOperatingExpense(tx, {
          workspaceId: workspace.id,
          category: input.category,
          title: input.title,
          amountMinor: input.amountMinor,
          paymentMethod: input.paymentMethod,
          contactId: input.contactId || undefined,
          occurredAt,
          notes: input.notes || undefined,
        });

        await tx.auditEvent.create({
          data: {
            workspaceId: workspace.id,
            actor: user.name,
            action: "OPERATING_EXPENSE_POSTED",
            severity: "INFO",
            summary: `Recorded ${input.category} expense "${posted.outflow.title}" (${posted.outflow.paymentMethod}).`,
            metaJson: JSON.stringify({
              outflowId: posted.outflow.id,
              journalEntryId: posted.journalEntry.id,
              category: posted.outflow.category,
              amountMinor: posted.outflow.amountMinor,
              paymentMethod: posted.outflow.paymentMethod,
            }),
          },
        });

        return posted;
      });

      return NextResponse.json(result, { status: 201 });
    }

    if (action === "CREATE_DRAW") {
      const input = createDrawSchema.parse({ ...raw, action });
      const occurredAt = parseOptionalOccurredAt(input.occurredAt);

      const result = await prisma.$transaction(async (tx) => {
        const posted = await postPartnerDraw(tx, {
          workspaceId: workspace.id,
          partnerId: input.partnerId,
          amountMinor: input.amountMinor,
          paymentMethod: input.paymentMethod,
          title: input.title,
          occurredAt,
          notes: input.notes || undefined,
        });

        await tx.auditEvent.create({
          data: {
            workspaceId: workspace.id,
            actor: user.name,
            action: "PARTNER_DRAW_POSTED",
            severity: "INFO",
            summary: `Recorded partner draw "${posted.outflow.title}" (${posted.outflow.paymentMethod}).`,
            metaJson: JSON.stringify({
              outflowId: posted.outflow.id,
              journalEntryId: posted.journalEntry.id,
              partnerId: posted.outflow.partnerId,
              amountMinor: posted.outflow.amountMinor,
              paymentMethod: posted.outflow.paymentMethod,
            }),
          },
        });

        return posted;
      });

      return NextResponse.json(result, { status: 201 });
    }

    throw new ApiHttpError(
      400,
      'Unsupported outflow action. Expected "CREATE_PARTNER", "CREATE_PURCHASE", "CREATE_EXPENSE", or "CREATE_DRAW".'
    );
  } catch (error) {
    return handleApiError(error);
  }
}
