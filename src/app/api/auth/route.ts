import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_SESSION_TTL_SECONDS,
  DEMO_ROLE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionToken,
  getActiveUser,
  isValidRole,
  verifyPassword,
  type ActiveUser,
  type RoleCode,
} from "@/lib/auth";
import {
  checkAndAutoResetDemoIfExpired,
  ensureDefaultWorkspaceUsers,
  isDemoMode,
} from "@/lib/demo-guard";
import { getLicenseCapabilities } from "@/lib/license";
import {
  ApiHttpError,
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../_helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await checkAndAutoResetDemoIfExpired().catch(() => null);
    const workspace = await getDefaultWorkspace();
    await ensureDefaultWorkspaceUsers(prisma, workspace.id);

    const user = await getActiveUser(request);
    const capabilities = getLicenseCapabilities(workspace.licenseTier);

    return NextResponse.json({
      user,
      demoMode: isDemoMode(),
      strictAuth: process.env.KASA_AUTH_STRICT === "true",
      licenseTier: capabilities.tier,
      licensedTo: workspace.licensedTo ?? null,
      capabilities,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody<Record<string, unknown>>(request, {});
    const action =
      typeof body.action === "string" ? body.action.trim().toUpperCase() : "";

    if (action === "LOGIN") {
      const workspace = await getDefaultWorkspace();
      await ensureDefaultWorkspaceUsers(prisma, workspace.id);

      const rawEmail =
        typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const rawPassword =
        typeof body.password === "string" ? body.password : "";
      const rawPinCode =
        typeof body.pinCode === "string" ? body.pinCode.trim() : "";

      let matchedUser = null;

      if (rawEmail) {
        if (!rawPassword) {
          throw new ApiHttpError(400, "Email and password are required.");
        }
        const candidate = await prisma.user.findFirst({
          where: {
            workspaceId: workspace.id,
            email: rawEmail,
            isActive: true,
          },
        });
        if (!candidate || !verifyPassword(rawPassword, candidate.passwordHash)) {
          throw new ApiHttpError(401, "Invalid email or password.");
        }
        matchedUser = candidate;
      } else if (rawPinCode) {
        if (!/^\d{4,}$/.test(rawPinCode)) {
          throw new ApiHttpError(400, "PIN code must be at least 4 digits.");
        }
        const candidate = await prisma.user.findFirst({
          where: {
            workspaceId: workspace.id,
            pinCode: rawPinCode,
            isActive: true,
          },
          orderBy: { createdAt: "asc" },
        });
        if (!candidate) {
          throw new ApiHttpError(401, "Invalid PIN code.");
        }
        matchedUser = candidate;
      } else {
        throw new ApiHttpError(
          400,
          "Provide email + password or a 4+ digit pinCode."
        );
      }

      const role: RoleCode = isValidRole(matchedUser.role)
        ? matchedUser.role
        : "OWNER";
      const user: ActiveUser = {
        id: matchedUser.id,
        workspaceId: matchedUser.workspaceId,
        email: matchedUser.email,
        name: matchedUser.name,
        role,
        pinCode: matchedUser.pinCode ?? null,
        isDemoFallback: false,
      };

      const token = createSessionToken(user);
      const res = NextResponse.json({ ok: true, user });
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: DEFAULT_SESSION_TTL_SECONDS,
      });
      return res;
    }

    if (action === "LOGOUT") {
      const res = NextResponse.json({ ok: true });
      res.cookies.set(SESSION_COOKIE_NAME, "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
      res.cookies.set(DEMO_ROLE_COOKIE_NAME, "", {
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
      return res;
    }

    if (action === "SWITCH_DEMO_ROLE") {
      const strictAuth = process.env.KASA_AUTH_STRICT === "true";
      const demoExplicitlyDisabled = process.env.KASA_DEMO_MODE === "false";
      if (strictAuth || (!isDemoMode() && demoExplicitlyDisabled)) {
        throw new ApiHttpError(
          403,
          "Demo role switching is disabled in strict authentication mode."
        );
      }

      const rawRole =
        typeof body.role === "string" ? body.role.trim().toUpperCase() : "";
      if (!isValidRole(rawRole)) {
        throw new ApiHttpError(
          400,
          'Invalid demo role. Expected "OWNER", "CASHIER", or "ACCOUNTANT".'
        );
      }

      const workspace = await getDefaultWorkspace();
      await ensureDefaultWorkspaceUsers(prisma, workspace.id);

      const syntheticReq = new Request("http://localhost/api/auth", {
        headers: {
          cookie: `${DEMO_ROLE_COOKIE_NAME}=${encodeURIComponent(rawRole)}`,
        },
      });
      const user = await getActiveUser(syntheticReq);

      const res = NextResponse.json({ ok: true, user });
      res.cookies.set(SESSION_COOKIE_NAME, "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
      res.cookies.set(DEMO_ROLE_COOKIE_NAME, rawRole, {
        sameSite: "lax",
        path: "/",
        maxAge: DEFAULT_SESSION_TTL_SECONDS,
      });
      return res;
    }

    throw new ApiHttpError(
      400,
      'Unsupported auth action. Expected "LOGIN", "LOGOUT", or "SWITCH_DEMO_ROLE".'
    );
  } catch (error) {
    return handleApiError(error);
  }
}
