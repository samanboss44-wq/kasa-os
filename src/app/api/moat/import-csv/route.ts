import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "@/app/api/_helpers";
import {
  commitCsvMigration,
  parseContactsCsv,
  parseItemsCsv,
} from "@/lib/csv-migrator";

export const dynamic = "force-dynamic";

const ImportCsvSchema = z.object({
  target: z.enum(["ITEMS", "CONTACTS"]),
  csvText: z.string().min(1, "csvText cannot be empty."),
  dryRun: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await parseJsonBody(req);
    const body = ImportCsvSchema.parse(raw);

    if (body.dryRun) {
      const workspace = await getDefaultWorkspace(prisma);
      const parsed =
        body.target === "ITEMS"
          ? parseItemsCsv(body.csvText, workspace.defaultCurrency)
          : parseContactsCsv(body.csvText, workspace.defaultCurrency);

      return NextResponse.json({
        ok: true,
        dryRun: true,
        target: body.target,
        detectedSource: parsed.detectedSource,
        mappedCount: parsed.mappedCount,
        previewRows: parsed.previewRows,
        warnings: parsed.warnings,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const workspace = await getDefaultWorkspace(tx);
      return commitCsvMigration(tx, {
        workspaceId: workspace.id,
        currency: workspace.defaultCurrency,
        target: body.target,
        csvText: body.csvText,
      });
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
