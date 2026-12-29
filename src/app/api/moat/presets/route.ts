import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  ApiHttpError,
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "@/app/api/_helpers";
import {
  applyVerticalPreset,
  getVerticalPresetById,
  listVerticalPresetSummaries,
} from "@/lib/vertical-presets";

export const dynamic = "force-dynamic";

const ApplyPresetSchema = z.object({
  presetId: z.string().min(1, "presetId is required."),
  replaceCatalog: z.boolean().optional(),
  applyLocale: z.boolean().optional(),
});

export async function GET() {
  try {
    const presets = listVerticalPresetSummaries();
    return NextResponse.json({ presets });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const raw = await parseJsonBody(req);
    const body = ApplyPresetSchema.parse(raw);

    const preset = getVerticalPresetById(body.presetId);
    if (!preset) {
      throw new ApiHttpError(
        400,
        `Unknown industry preset "${body.presetId}".`
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const workspace = await getDefaultWorkspace(tx);
      return applyVerticalPreset(tx, {
        workspaceId: workspace.id,
        presetId: preset.id,
        replaceCatalog: body.replaceCatalog,
        applyLocale: body.applyLocale,
      });
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
