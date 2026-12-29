import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../../_helpers";

export const dynamic = "force-dynamic";

const bulkPriceSchema = z.object({
  percent: z.number().min(-95).max(1000),
  category: z.string().trim().optional(),
  type: z.enum(["ALL", "PRODUCT", "SERVICE"]).optional().default("ALL"),
  roundTo: z.number().int().min(0).optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await parseJsonBody(req);
    const input = bulkPriceSchema.parse(raw);

    const updatedCount = await prisma.$transaction(async (tx) => {
      const workspace = await getDefaultWorkspace(tx);

      const categoryFilter =
        input.category &&
        input.category.length > 0 &&
        input.category.toUpperCase() !== "ALL"
          ? { category: input.category }
          : {};

      const typeFilter =
        input.type && input.type !== "ALL" ? { type: input.type } : {};

      const candidates = await tx.item.findMany({
        where: {
          workspaceId: workspace.id,
          isActive: true,
          priceMinor: { gt: 0 },
          ...categoryFilter,
          ...typeFilter,
        },
        select: {
          id: true,
          priceMinor: true,
        },
      });

      let count = 0;
      for (const item of candidates) {
        let nextPrice = Math.round(
          item.priceMinor * (1 + input.percent / 100)
        );
        if (input.roundTo && input.roundTo > 1) {
          nextPrice = Math.round(nextPrice / input.roundTo) * input.roundTo;
        }
        nextPrice = Math.max(1, nextPrice);

        if (nextPrice !== item.priceMinor) {
          await tx.item.update({
            where: { id: item.id },
            data: { priceMinor: nextPrice },
          });
        }
        count += 1;
      }

      const sign = input.percent >= 0 ? "+" : "";
      await tx.auditEvent.create({
        data: {
          workspaceId: workspace.id,
          actor: "Catalog Operator",
          action: "BULK_PRICE",
          severity: Math.abs(input.percent) >= 15 ? "WARN" : "INFO",
          summary: `Bulk adjusted ${count} catalog items by ${sign}${input.percent}%${
            input.category && input.category !== "ALL"
              ? ` in "${input.category}"`
              : ""
          }.`,
          metaJson: JSON.stringify({
            percent: input.percent,
            category: input.category ?? "ALL",
            type: input.type,
            roundTo: input.roundTo ?? 0,
            updatedCount: count,
          }),
        },
      });

      return count;
    });

    return NextResponse.json({ updatedCount });
  } catch (error) {
    return handleApiError(error);
  }
}
