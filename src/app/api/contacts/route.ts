import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../_helpers";

export const dynamic = "force-dynamic";

const optionalNullableString = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null));

const createContactSchema = z.object({
  type: z.enum(["CUSTOMER", "VENDOR"]).default("CUSTOMER"),
  name: z.string().trim().min(1, "Contact name is required").max(160),
  company: optionalNullableString,
  email: optionalNullableString,
  phone: optionalNullableString,
  taxNumber: optionalNullableString,
  notes: optionalNullableString,
});

export async function GET() {
  try {
    const workspace = await getDefaultWorkspace();

    const contacts = await prisma.contact.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: {
            documents: true,
          },
        },
        documents: {
          orderBy: { issuedAt: "desc" },
          take: 10,
        },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });

    return NextResponse.json({ contacts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const raw = await parseJsonBody(req);
    const input = createContactSchema.parse(raw);
    const workspace = await getDefaultWorkspace();

    const contact = await prisma.contact.create({
      data: {
        workspaceId: workspace.id,
        type: input.type,
        name: input.name,
        company: input.company ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        taxNumber: input.taxNumber ?? null,
        notes: input.notes ?? null,
      },
      include: {
        _count: {
          select: {
            documents: true,
          },
        },
        documents: {
          orderBy: { issuedAt: "desc" },
          take: 10,
        },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });

    return NextResponse.json({ contact }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
