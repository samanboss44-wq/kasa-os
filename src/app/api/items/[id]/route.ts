import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  ApiHttpError,
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../../_helpers";

export const dynamic = "force-dynamic";

const nullableText = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((val) =>
    val === undefined ? undefined : val && val.length > 0 ? val : null
  );

const updateItemSchema = z.object({
  type: z.enum(["PRODUCT", "SERVICE"]).optional(),
  name: z.string().trim().min(1).max(160).optional(),
  unit: z.string().trim().min(1).max(32).optional(),
  priceMinor: z.number().int().min(0).optional(),
  costMinor: z.number().int().min(0).optional(),
  stockQty: z.number().optional(),
  lowStockThreshold: z.number().min(0).optional(),
  trackStock: z.boolean().optional(),
  taxRuleId: nullableText,
  category: nullableText,
  sku: nullableText,
  barcode: nullableText,
  isFavorite: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const raw = await parseJsonBody(req);
    const input = updateItemSchema.parse(raw);
    const workspace = await getDefaultWorkspace();

    const existing = await prisma.item.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      throw new ApiHttpError(404, "Item not found.");
    }

    let nextTaxRuleId = input.taxRuleId;
    if (typeof nextTaxRuleId === "string") {
      const rule = await prisma.taxRule.findFirst({
        where: { id: nextTaxRuleId, workspaceId: workspace.id },
        select: { id: true },
      });
      if (!rule) nextTaxRuleId = null;
    }

    const item = await prisma.item.update({
      where: { id: existing.id },
      data: {
        ...input,
        ...(nextTaxRuleId !== undefined ? { taxRuleId: nextTaxRuleId } : {}),
      },
      include: {
        taxRule: true,
      },
    });

    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const workspace = await getDefaultWorkspace();

    const existing = await prisma.item.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      throw new ApiHttpError(404, "Item not found.");
    }

    const item = await prisma.item.update({
      where: { id: existing.id },
      data: { isActive: false },
      include: { taxRule: true },
    });

    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error);
  }
}
