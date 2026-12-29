import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { SUPPORTED_CURRENCIES } from "@/lib/money";
import { SUPPORTED_LOCALES } from "@/lib/i18n";
import {
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../_helpers";

export const dynamic = "force-dynamic";

const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  defaultCurrency: z.enum(SUPPORTED_CURRENCIES).optional(),
  defaultLocale: z.enum(SUPPORTED_LOCALES).optional(),
  taxLabel: z.string().trim().min(1).max(40).optional(),
  taxId: z.string().trim().max(80).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  phone: z.string().trim().max(60).nullable().optional(),
  email: z.string().trim().max(160).nullable().optional(),
  logoUrl: z.string().trim().max(500).nullable().optional(),
  accentColor: z.string().trim().max(32).optional(),
  invoiceTheme: z.enum(["EDITORIAL", "MINIMAL", "THERMAL"]).optional(),
  loyaltyRate: z.number().int().min(0).max(1000).optional(),
  newTaxRule: z
    .object({
      name: z.string().trim().min(1).max(80),
      rate: z.number().min(0).max(100),
      isCompound: z.boolean().optional(),
      isDefault: z.boolean().optional(),
    })
    .optional(),
});

export async function GET() {
  try {
    const workspace = await getDefaultWorkspace();
    const taxRules = await prisma.taxRule.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ isDefault: "desc" }, { rate: "desc" }, { name: "asc" }],
    });

    return NextResponse.json({ workspace, taxRules });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: Request) {
  try {
    const raw = await parseJsonBody(req, {});
    const input = updateWorkspaceSchema.parse(raw);

    const result = await prisma.$transaction(async (tx) => {
      const current = await getDefaultWorkspace(tx);

      const { newTaxRule, ...fields } = input;
      const hasFieldUpdates = Object.values(fields).some(
        (v) => v !== undefined
      );

      const workspace = hasFieldUpdates
        ? await tx.workspace.update({
            where: { id: current.id },
            data: fields,
          })
        : current;

      if (newTaxRule) {
        if (newTaxRule.isDefault) {
          await tx.taxRule.updateMany({
            where: { workspaceId: current.id },
            data: { isDefault: false },
          });
        }
        await tx.taxRule.create({
          data: {
            workspaceId: current.id,
            name: newTaxRule.name,
            rate: newTaxRule.rate,
            isCompound: newTaxRule.isCompound ?? false,
            isDefault: newTaxRule.isDefault ?? false,
          },
        });
      }

      const taxRules = await tx.taxRule.findMany({
        where: { workspaceId: current.id },
        orderBy: [{ isDefault: "desc" }, { rate: "desc" }, { name: "asc" }],
      });

      return { workspace, taxRules };
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
