import type { PaidLicenseTier } from "./license";

export interface DeliverLicenseEmailParams {
  email: string;
  orgName: string;
  tier: PaidLicenseTier;
  licenseKey: string;
}

export interface LicenseEmailDeliveryResult {
  attempted: boolean;
  sent: boolean;
  provider: "resend" | "none";
  messageId?: string;
  error?: string;
}

const RESEND_EMAILS_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_FROM_EMAIL = "Aurex Licenses <licenses@kasaos.dev>";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildLicenseEmailContent(
  params: DeliverLicenseEmailParams,
  publicAppUrl?: string
): { subject: string; html: string; text: string } {
  const { email, orgName, tier, licenseKey } = params;
  const tierLabel = tier === "AGENCY" ? "Agency" : "Pro";
  const workspaceLimitLabel =
    tier === "AGENCY"
      ? "Unlimited / Multi-Client Workspaces"
      : "Up to 3 Workspaces";
  const normalizedBaseUrl = publicAppUrl?.replace(/\/+$/, "");
  const activationPath = "/settings#license";
  const activationTarget = normalizedBaseUrl
    ? `${normalizedBaseUrl}${activationPath}`
    : activationPath;

  const subject = `Your Aurex ${tierLabel} License Key — ${orgName}`;

  const text = [
    `Aurex ${tierLabel} License Issued (by Kasa — https://kasaos.space)`,
    `========================================`,
    ``,
    `Licensed Organization: ${orgName}`,
    `Registered Email: ${email}`,
    `Tier: ${tier} (${workspaceLimitLabel}, White-Label Portal, Signed Fiscal Export)`,
    ``,
    `Offline Cryptographic License Key:`,
    `${licenseKey}`,
    ``,
    `How to Activate (100% Offline Verification):`,
    `1. Open your Aurex workspace at ${activationTarget} (Settings -> License).`,
    `2. Paste your AUREX-${tier}-* key into the License Key field.`,
    `3. Click "Activate License" to unlock ${tierLabel} capabilities immediately.`,
    ``,
    `Keep this email for your records. Your key is self-verifying via HMAC-SHA256 and requires zero external phone-home servers.`,
  ].join("\n");

  const safeOrg = escapeHtml(orgName);
  const safeEmail = escapeHtml(email);
  const safeTier = escapeHtml(tier);
  const safeTierLabel = escapeHtml(tierLabel);
  const safeWorkspaceLimit = escapeHtml(workspaceLimitLabel);
  const safeKey = escapeHtml(licenseKey);
  const safeActivationTarget = escapeHtml(activationTarget);

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#09090b;color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#18181b;border:1px solid #27272a;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="padding:28px 32px;border-bottom:1px solid #27272a;">
          <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#10b981;font-weight:600;margin-bottom:8px;">
            Aurex by Kasa &bull; Commercial Fulfillment
          </div>
          <h1 style="margin:0;font-size:22px;line-height:1.35;color:#ffffff;font-weight:600;">
            Your Aurex ${safeTierLabel} License Key
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#d4d4d8;">
            Thank you for choosing Aurex. Below is your offline HMAC-SHA256 cryptographic license key for <strong style="color:#ffffff;">${safeOrg}</strong> (<span style="color:#a1a1aa;">${safeEmail}</span>).
          </p>

          <div style="margin:0 0 24px;padding:16px;background-color:#09090b;border:1px solid #27272a;border-radius:8px;">
            <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#a1a1aa;margin-bottom:8px;">
              License Key (${safeTier})
            </div>
            <code style="display:block;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:13px;line-height:1.5;color:#10b981;word-break:break-all;">${safeKey}</code>
          </div>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 24px;border-collapse:collapse;">
            <tr>
              <td style="padding:8px 0;font-size:13px;color:#a1a1aa;border-bottom:1px solid #27272a;">Organization</td>
              <td style="padding:8px 0;font-size:13px;color:#ffffff;text-align:right;border-bottom:1px solid #27272a;">${safeOrg}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;font-size:13px;color:#a1a1aa;border-bottom:1px solid #27272a;">Edition</td>
              <td style="padding:8px 0;font-size:13px;color:#ffffff;text-align:right;border-bottom:1px solid #27272a;">Aurex ${safeTierLabel} (${safeTier})</td>
            </tr>
            <tr>
              <td style="padding:8px 0;font-size:13px;color:#a1a1aa;">Capabilities</td>
              <td style="padding:8px 0;font-size:13px;color:#ffffff;text-align:right;">${safeWorkspaceLimit} &bull; White-Label &bull; Fiscal Seal</td>
            </tr>
          </table>

          <h2 style="margin:0 0 12px;font-size:15px;color:#ffffff;font-weight:600;">
            Activation Steps
          </h2>
          <ol style="margin:0 0 24px;padding-left:20px;font-size:14px;line-height:1.7;color:#d4d4d8;">
            <li>Open <code style="color:#f4f4f5;">${safeActivationTarget}</code> in your Aurex deployment.</li>
            <li>Paste the license key above into the <strong style="color:#ffffff;">License Key</strong> input.</li>
            <li>Click <strong style="color:#ffffff;">Activate License</strong> to unlock ${safeTierLabel} features immediately.</li>
          </ol>

          ${
            normalizedBaseUrl
              ? `<div style="margin:0 0 20px;">
            <a href="${safeActivationTarget}" style="display:inline-block;padding:10px 18px;background-color:#10b981;color:#052e16;font-size:13px;font-weight:600;text-decoration:none;border-radius:6px;">
              Open Settings &rarr; Activate License
            </a>
          </div>`
              : ""
          }

          <p style="margin:0;font-size:12px;line-height:1.6;color:#71717a;">
            Keep this email for your records. Aurex (built by Kasa &mdash; <a href="https://kasaos.space" style="color:#10b981;text-decoration:none;">kasaos.space</a>) verifies license keys locally via offline cryptography with zero external telemetry or phone-home checks.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}

/**
 * Sends a transactional license fulfillment email via Resend REST API (`fetch`).
 * Never throws: if `RESEND_API_KEY` is unset, returns `{ attempted: false, sent: false, provider: "none" }`.
 * If delivery fails, captures `error` and returns `sent: false` so webhook callers still respond `200 OK`.
 */
export async function deliverLicenseEmail(
  params: DeliverLicenseEmailParams
): Promise<LicenseEmailDeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      attempted: false,
      sent: false,
      provider: "none",
    };
  }

  const fromEmail =
    process.env.KASA_LICENSE_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;
  const publicAppUrl = process.env.KASA_PUBLIC_APP_URL?.trim() || undefined;

  const { subject, html, text } = buildLicenseEmailContent(
    params,
    publicAppUrl
  );

  try {
    const response = await fetch(RESEND_EMAILS_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.email],
        subject,
        html,
        text,
      }),
    });

    const rawBody = await response.text();
    let parsed: Record<string, unknown> | null = null;
    if (rawBody) {
      try {
        const json = JSON.parse(rawBody);
        if (json && typeof json === "object" && !Array.isArray(json)) {
          parsed = json as Record<string, unknown>;
        }
      } catch {
        // Non-JSON response body
      }
    }

    if (!response.ok) {
      const apiError =
        (typeof parsed?.message === "string" && parsed.message.trim()) ||
        (typeof parsed?.error === "string" && parsed.error.trim()) ||
        rawBody.trim() ||
        `Resend API responded with HTTP ${response.status}`;

      return {
        attempted: true,
        sent: false,
        provider: "resend",
        error: apiError,
      };
    }

    const messageId =
      typeof parsed?.id === "string" && parsed.id.trim()
        ? parsed.id.trim()
        : undefined;

    return {
      attempted: true,
      sent: true,
      provider: "resend",
      ...(messageId ? { messageId } : {}),
    };
  } catch (err) {
    return {
      attempted: true,
      sent: false,
      provider: "resend",
      error:
        err instanceof Error
          ? err.message
          : "Unexpected error while delivering license email.",
    };
  }
}
