import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { resetStudioKasaWorkspace } from "@/lib/demo-guard";
import {
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../../_helpers";

export const dynamic = "force-dynamic";

const resetSchema = z.object({
  mode: z.enum(["DEMO", "EMPTY"]).default("DEMO"),
});

export async function POST(req: Request) {
  try {
    const raw = await parseJsonBody(req, {});
    const { mode } = resetSchema.parse(raw);

    await prisma.$transaction(async (tx) => {
      const workspace = await getDefaultWorkspace(tx);
      await resetStudioKasaWorkspace(tx, workspace.id, mode);
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
