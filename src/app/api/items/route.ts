import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../_helpers";

export const dynamic = "force-dynamic";

const optionalTrimmedNullable = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null));

const createItemSchema = z.object({
  type: z.enum(["PRODUCT", "SERVICE"]).default("PRODUCT"),
  name: z.string().trim().min(1, "Item name is required").max(160),
  sku: optionalTrimmedNullable,
  barcode: optionalTrimmedNullable,
  category: optionalTrimmedNullable,
  unit: z.string().trim().min(1).max(32).default("pcs"),
  costMinor: z.number().int().min(0).default(0),
  priceMinor: z.number().int().min(0).default(0),
  trackStock: z.boolean().default(false),
  stockQty: z.number().default(0),
  lowStockThreshold: z.number().min(0).default(5),
  taxRuleId: optionalTrimmedNullable,
  isFavorite: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export async function GET(req: Request) {
  try {
    const workspace = await getDefaultWorkspace();
    const { searchParams } = new URL(req.url);
    const includeInactive = searchParams.get("includeInactive") === "true";

    const items = await prisma.item.findMany({
      where: {
        workspaceId: workspace.id,
        ...(includeInactive ? {} : { isActive: true }),
      },
      include: {
        taxRule: true,
      },
      orderBy: [{ isFavorite: "desc" }, { name: "asc" }],
    });

    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const raw = await parseJsonBody(req);
    const input = createItemSchema.parse(raw);
    const workspace = await getDefaultWorkspace();

    let validTaxRuleId: string | null = input.taxRuleId ?? null;
    if (validTaxRuleId) {
      const rule = await prisma.taxRule.findFirst({
        where: { id: validTaxRuleId, workspaceId: workspace.id },
        select: { id: true },
      });
      if (!rule) validTaxRuleId = null;
    }

    const item = await prisma.item.create({
      data: {
        workspaceId: workspace.id,
        type: input.type,
        name: input.name,
        sku: input.sku ?? null,
        barcode: input.barcode ?? null,
        category: input.category ?? null,
        unit: input.unit,
        costMinor: input.costMinor,
        priceMinor: input.priceMinor,
        trackStock: input.trackStock,
        stockQty: input.stockQty,
        lowStockThreshold: input.lowStockThreshold,
        taxRuleId: validTaxRuleId,
        isFavorite: input.isFavorite,
        isActive: input.isActive,
      },
      include: {
        taxRule: true,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
