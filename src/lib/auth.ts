import {
  createHmac,
  pbkdf2Sync,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { prisma } from "./prisma";

export type RoleCode = "OWNER" | "CASHIER" | "ACCOUNTANT";

export const SESSION_COOKIE_NAME = "kasa_session";
export const DEMO_ROLE_COOKIE_NAME = "kasa_demo_role";
export const DEFAULT_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

const PBKDF2_ALGO = "pbkdf2_sha256";
const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_KEYLEN = 32;
const PBKDF2_DIGEST = "sha256";
const DEFAULT_AUTH_SECRET = "kasa-os-v1-dev-session-secret";

function resolveAuthSecret(): string {
  return process.env.KASA_AUTH_SECRET || DEFAULT_AUTH_SECRET;
}

export function isValidRole(role: unknown): role is RoleCode {
  return role === "OWNER" || role === "CASHIER" || role === "ACCOUNTANT";
}

export function canAccessFinance(role: RoleCode | string): boolean {
  return role === "OWNER" || role === "ACCOUNTANT";
}

export function canRecordOutflow(role: RoleCode | string): boolean {
  return role === "OWNER" || role === "ACCOUNTANT";
}

export function canOperatePos(role: RoleCode | string): boolean {
  return role === "OWNER" || role === "CASHIER";
}

/**
 * Pure Node `crypto` PBKDF2-SHA256 salted password hash (`pbkdf2_sha256$100000$<saltHex>$<hashHex>`).
 * Zero native/C++ addon dependencies.
 */
export function hashPassword(password: string, saltHex?: string): string {
  if (typeof password !== "string" || password.length === 0) {
    throw new Error("Password cannot be empty.");
  }
  const salt = saltHex || randomBytes(16).toString("hex");
  const derivedHex = pbkdf2Sync(
    password,
    salt,
    PBKDF2_ITERATIONS,
    PBKDF2_KEYLEN,
    PBKDF2_DIGEST
  ).toString("hex");

  return `${PBKDF2_ALGO}$${PBKDF2_ITERATIONS}$${salt}$${derivedHex}`;
}

/**
 * Constant-time verification of a plaintext password against a `hashPassword` digest.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (
    typeof password !== "string" ||
    !password ||
    typeof storedHash !== "string" ||
    !storedHash
  ) {
    return false;
  }

  const parts = storedHash.split("$");
  if (parts.length !== 4) return false;

  const [algo, iterRaw, salt, expectedHex] = parts;
  if (algo !== PBKDF2_ALGO || !salt || !expectedHex) return false;

  const iterations = Number(iterRaw);
  if (!Number.isInteger(iterations) || iterations < 1000 || iterations > 5_000_000) {
    return false;
  }

  try {
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (expectedBuf.length === 0) return false;

    const derivedBuf = pbkdf2Sync(
      password,
      salt,
      iterations,
      expectedBuf.length,
      PBKDF2_DIGEST
    );

    return (
      derivedBuf.length === expectedBuf.length &&
      timingSafeEqual(derivedBuf, expectedBuf)
    );
  } catch {
    return false;
  }
}

export interface SessionTokenPayload {
  userId: string;
  workspaceId: string;
  email: string;
  name: string;
  role: RoleCode;
  exp: number;
}

export interface SessionUserSeed {
  id: string;
  workspaceId: string;
  email: string;
  name: string;
  role: RoleCode | string;
}

function signSessionPayloadB64(payloadB64Url: string): string {
  return createHmac("sha256", resolveAuthSecret())
    .update(`kasa-session.${payloadB64Url}`, "utf8")
    .digest("base64url");
}

/**
 * Create an HMAC-SHA256 signed session token suitable for the `kasa_session` HTTP-only cookie.
 */
export function createSessionToken(
  user: SessionUserSeed,
  ttlSeconds: number = DEFAULT_SESSION_TTL_SECONDS
): string {
  const role: RoleCode = isValidRole(user.role) ? user.role : "OWNER";
  const exp = Math.floor(Date.now() / 1000) + Math.max(1, Math.floor(ttlSeconds));
  const payload: SessionTokenPayload = {
    userId: user.id,
    workspaceId: user.workspaceId,
    email: user.email,
    name: user.name,
    role,
    exp,
  };

  const payloadB64Url = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sigB64Url = signSessionPayloadB64(payloadB64Url);
  return `${payloadB64Url}.${sigB64Url}`;
}

/**
 * Verify an HMAC-SHA256 `kasa_session` token and check expiration.
 */
export function verifySessionToken(
  token: string | null | undefined
): SessionTokenPayload | null {
  if (typeof token !== "string" || !token.includes(".")) {
    return null;
  }

  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;

  const payloadB64Url = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  const expectedSig = signSessionPayloadB64(payloadB64Url);

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64Url, "base64url").toString("utf8")
    ) as Partial<SessionTokenPayload>;

    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.workspaceId !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.name !== "string" ||
      !isValidRole(parsed.role) ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    return parsed as SessionTokenPayload;
  } catch {
    return null;
  }
}

export function parseCookieHeader(
  cookieHeader: string | null | undefined
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;

  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

async function readAuthCookies(request?: Request): Promise<{
  sessionToken: string | null;
  demoRole: string | null;
}> {
  if (request) {
    const parsed = parseCookieHeader(request.headers.get("cookie"));
    return {
      sessionToken: parsed[SESSION_COOKIE_NAME] ?? null,
      demoRole: parsed[DEMO_ROLE_COOKIE_NAME] ?? null,
    };
  }

  try {
    const { cookies } = await import("next/headers");
    const store = await cookies();
    return {
      sessionToken: store.get(SESSION_COOKIE_NAME)?.value ?? null,
      demoRole: store.get(DEMO_ROLE_COOKIE_NAME)?.value ?? null,
    };
  } catch {
    return { sessionToken: null, demoRole: null };
  }
}

export interface ActiveUser {
  id: string;
  workspaceId: string;
  email: string;
  name: string;
  role: RoleCode;
  pinCode: string | null;
  isDemoFallback: boolean;
}

/**
 * Resolve the currently authenticated KasaOS user for API routes and Server Components:
 * 1. Validates `kasa_session` cookie if present and active in DB.
 * 2. If `KASA_AUTH_STRICT === "true"`, requires a valid `kasa_session` cookie (returns `null` otherwise).
 * 3. If `KASA_DEMO_MODE !== "false"`, falls back to the seeded demo user matching `kasa_demo_role`
 *    (or `"OWNER"` by default) so frictionless sandbox visitors and existing API tests work seamlessly.
 */
export async function getActiveUser(
  request?: Request
): Promise<ActiveUser | null> {
  const { sessionToken, demoRole } = await readAuthCookies(request);

  if (sessionToken) {
    const payload = verifySessionToken(sessionToken);
    if (payload) {
      const dbUser = await prisma.user.findUnique({
        where: { id: payload.userId },
      });
      if (dbUser && dbUser.isActive) {
        const role: RoleCode = isValidRole(dbUser.role) ? dbUser.role : "OWNER";
        return {
          id: dbUser.id,
          workspaceId: dbUser.workspaceId,
          email: dbUser.email,
          name: dbUser.name,
          role,
          pinCode: dbUser.pinCode ?? null,
          isDemoFallback: false,
        };
      }
    }
  }

  if (process.env.KASA_AUTH_STRICT === "true") {
    return null;
  }

  if (process.env.KASA_DEMO_MODE === "false") {
    return null;
  }

  const normalizedRole: RoleCode = isValidRole(demoRole?.toUpperCase())
    ? (demoRole!.toUpperCase() as RoleCode)
    : "OWNER";

  const workspace =
    (await prisma.workspace.findUnique({ where: { slug: "studio-kasa" } })) ??
    (await prisma.workspace.findFirst({ orderBy: { createdAt: "asc" } }));

  if (!workspace) {
    return null;
  }

  const matchedUser =
    (await prisma.user.findFirst({
      where: {
        workspaceId: workspace.id,
        role: normalizedRole,
        isActive: true,
      },
      orderBy: { createdAt: "asc" },
    })) ??
    (normalizedRole === "OWNER"
      ? await prisma.user.findFirst({
          where: { workspaceId: workspace.id, isActive: true },
          orderBy: { createdAt: "asc" },
        })
      : null);

  if (matchedUser) {
    const role: RoleCode = isValidRole(matchedUser.role)
      ? matchedUser.role
      : normalizedRole;
    return {
      id: matchedUser.id,
      workspaceId: matchedUser.workspaceId,
      email: matchedUser.email,
      name: matchedUser.name,
      role,
      pinCode: matchedUser.pinCode ?? null,
      isDemoFallback: true,
    };
  }

  const defaultDemoProfiles: Record<
    RoleCode,
    { email: string; name: string; pinCode: string }
  > = {
    OWNER: {
      email: "owner@kasaos.dev",
      name: "Elena Vance",
      pinCode: "1111",
    },
    CASHIER: {
      email: "cashier@kasaos.dev",
      name: "Marco Rossi",
      pinCode: "2222",
    },
    ACCOUNTANT: {
      email: "cpa@kasaos.dev",
      name: "Claire Moreau, CPA",
      pinCode: "3333",
    },
  };

  const fallback = defaultDemoProfiles[normalizedRole];
  return {
    id: `demo-${normalizedRole.toLowerCase()}`,
    workspaceId: workspace.id,
    email: fallback.email,
    name: fallback.name,
    role: normalizedRole,
    pinCode: fallback.pinCode,
    isDemoFallback: true,
  };
}
