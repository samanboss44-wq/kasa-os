import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postLicenseWebhook } from "@/app/api/webhooks/license/route";
import { verifyLicenseKey } from "@/lib/license";
import { deliverLicenseEmail } from "@/lib/license-delivery";

const ENV_KEYS = [
  "POLAR_WEBHOOK_SECRET",
  "PADDLE_WEBHOOK_SECRET",
  "RESEND_API_KEY",
  "KASA_LICENSE_FROM_EMAIL",
  "KASA_PUBLIC_APP_URL",
  "KASA_LICENSE_SECRET",
] as const;

describe("License Webhook Fulfillment & Transactional Email Delivery", () => {
  const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> =
    {};
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
    for (const key of ENV_KEYS) {
      const val = savedEnv[key];
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  });

  describe("kasa_tier metadata & CLOUD -> PRO mapping", () => {
    it("mints verifiable PRO and AGENCY keys from Polar.sh kasa_tier product & line-item metadata", async () => {
      // 1. Polar `data.product.metadata.kasa_tier = "PRO"`
      const proRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            type: "order.created",
            data: {
              customer: {
                email: "Founder@StudioNord.io",
                name: "Studio Nord",
              },
              product: {
                name: "KasaOS Self-Hosted Edition",
                metadata: { kasa_tier: "PRO" },
              },
            },
          }),
        })
      );

      expect(proRes.status).toBe(200);
      const proJson = await proRes.json();
      expect(proJson.ok).toBe(true);
      expect(proJson.tier).toBe("PRO");
      expect(proJson.email).toBe("founder@studionord.io");
      expect(proJson.orgName).toBe("Studio Nord");
      expect(proJson.licenseKey).toMatch(/^KASA-PRO-/);
      expect(proJson.delivery).toEqual({
        attempted: false,
        sent: false,
        provider: "none",
      });

      const verifiedPro = verifyLicenseKey(proJson.licenseKey);
      expect(verifiedPro.valid).toBe(true);
      expect(verifiedPro.tier).toBe("PRO");
      expect(verifiedPro.email).toBe("founder@studionord.io");

      // 2. Line-item `data.items[0].product.metadata.kasa_tier = "AGENCY"` (even when top-level metadata is `{}`)
      const agencyRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            type: "order.created",
            metadata: {},
            data: {
              customer: {
                email: "ops@mercerpartners.com",
                organization_name: "Mercer Partners LLP",
              },
              items: [
                {
                  product: {
                    name: "KasaOS Integrator Pack",
                    metadata: { kasa_tier: "AGENCY" },
                  },
                },
              ],
            },
          }),
        })
      );

      expect(agencyRes.status).toBe(200);
      const agencyJson = await agencyRes.json();
      expect(agencyJson.tier).toBe("AGENCY");
      expect(agencyJson.orgName).toBe("Mercer Partners LLP");
      expect(agencyJson.licenseKey).toMatch(/^KASA-AGENCY-/);

      const verifiedAgency = verifyLicenseKey(agencyJson.licenseKey);
      expect(verifiedAgency.valid).toBe(true);
      expect(verifiedAgency.tier).toBe("AGENCY");
    });

    it("maps CLOUD tier metadata and Cloud product names ($24/mo subscription) to PRO license keys while rejecting unknown tiers", async () => {
      // 1. Explicit `kasa_tier: "cloud"` (case-insensitive)
      const explicitCloudRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            type: "subscription.active",
            data: {
              customer: {
                email: "cloud@kasa-client.dev",
                name: "Cloud Subscriber",
              },
              metadata: { kasa_tier: "cloud" },
            },
          }),
        })
      );
      expect(explicitCloudRes.status).toBe(200);
      const explicitCloudJson = await explicitCloudRes.json();
      expect(explicitCloudJson.tier).toBe("PRO");
      expect(explicitCloudJson.licenseKey).toMatch(/^KASA-PRO-/);

      // 2. Product name fallback containing `"Cloud"` without explicit tier metadata
      const namedCloudRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            type: "subscription.active",
            data: {
              customer: {
                email: "managed@roastery.co",
                name: "Kyoto Roastery",
              },
              product: {
                name: "KasaOS Cloud — Managed Workspace ($24/mo)",
              },
            },
          }),
        })
      );
      expect(namedCloudRes.status).toBe(200);
      const namedCloudJson = await namedCloudRes.json();
      expect(namedCloudJson.tier).toBe("PRO");
      expect(namedCloudJson.licenseKey).toMatch(/^KASA-PRO-/);

      // 3. Unknown explicit tier strings (e.g. `"ENTERPRISE"` or `"FREE"`) must still return HTTP 400
      const invalidTierRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: "invalid@example.com",
            kasa_tier: "ENTERPRISE",
          }),
        })
      );
      expect(invalidTierRes.status).toBe(400);
    });
  });

  describe("Polar.sh & Paddle HMAC signature verification", () => {
    it("verifies Polar Standard Webhooks (`whsec_` + `v1,<base64>`) and rejects invalid signatures", async () => {
      const rawKey = Buffer.from("0123456789abcdef0123456789abcdef", "utf8");
      process.env.POLAR_WEBHOOK_SECRET = `whsec_${rawKey.toString("base64")}`;

      const body = JSON.stringify({
        type: "order.created",
        data: {
          customer: { email: "polar@verified.io", name: "Polar Buyer" },
          product: { metadata: { kasa_tier: "PRO" } },
        },
      });
      const msgId = "msg_polar_001";
      const msgTs = "1735500000";
      const stdSig = createHmac("sha256", rawKey)
        .update(`${msgId}.${msgTs}.${body}`, "utf8")
        .digest("base64");

      const okRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "webhook-id": msgId,
            "webhook-timestamp": msgTs,
            "webhook-signature": `v1,${stdSig}`,
          },
          body,
        })
      );
      expect(okRes.status).toBe(200);
      expect((await okRes.json()).tier).toBe("PRO");

      const badRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "webhook-id": msgId,
            "webhook-timestamp": msgTs,
            "webhook-signature": "v1,tamperedSignatureBase64==",
          },
          body,
        })
      );
      expect(badRes.status).toBe(401);
    });

    it("verifies Paddle Billing v2 (`ts=...;h1=<hex>`) HMAC signatures and rejects tampered payloads", async () => {
      const paddleSecret = "pdl_ntfset_test_secret_key";
      process.env.PADDLE_WEBHOOK_SECRET = paddleSecret;

      const body = JSON.stringify({
        event_type: "transaction.completed",
        data: {
          customer: { email: "paddle@agency.co", name: "Paddle Agency" },
          items: [
            {
              price: {
                custom_data: { kasa_tier: "AGENCY" },
              },
            },
          ],
        },
      });
      const ts = "1735500123";
      const h1 = createHmac("sha256", paddleSecret)
        .update(`${ts}:${body}`, "utf8")
        .digest("hex");

      const okRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "paddle-signature": `ts=${ts};h1=${h1}`,
          },
          body,
        })
      );
      expect(okRes.status).toBe(200);
      const okJson = await okRes.json();
      expect(okJson.tier).toBe("AGENCY");
      expect(okJson.licenseKey).toMatch(/^KASA-AGENCY-/);

      const badRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "paddle-signature": `ts=${ts};h1=deadbeef`,
          },
          body,
        })
      );
      expect(badRes.status).toBe(401);
    });
  });

  describe("deliverLicenseEmail & Resend resilience", () => {
    it("skips network call when RESEND_API_KEY is unset or blank", async () => {
      const fetchSpy = vi.fn();
      globalThis.fetch = fetchSpy as unknown as typeof fetch;
      process.env.RESEND_API_KEY = "   ";

      const result = await deliverLicenseEmail({
        email: "buyer@example.com",
        orgName: "Studio Kasa",
        tier: "PRO",
        licenseKey: "KASA-PRO-testpayload-0123456789abcdef",
      });

      expect(result).toEqual({
        attempted: false,
        sent: false,
        provider: "none",
      });
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("delivers executive HTML + plain-text license email via Resend when RESEND_API_KEY is configured", async () => {
      process.env.RESEND_API_KEY = "re_live_test_123456";
      process.env.KASA_LICENSE_FROM_EMAIL =
        "KasaOS Billing <billing@kasaos.dev>";
      process.env.KASA_PUBLIC_APP_URL = "https://app.kasaos.dev/";

      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id: "re_msg_987654321" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const webhookRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            type: "order.created",
            data: {
              customer: {
                email: "ceo@atelierkasa.com",
                name: "Atelier Kasa & Co",
              },
              product: {
                metadata: { kasa_tier: "PRO" },
              },
            },
          }),
        })
      );

      expect(webhookRes.status).toBe(200);
      const json = await webhookRes.json();
      expect(json.ok).toBe(true);
      expect(json.delivery).toEqual({
        attempted: true,
        sent: true,
        provider: "resend",
        messageId: "re_msg_987654321",
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [
        string,
        RequestInit,
      ];
      expect(calledUrl).toBe("https://api.resend.com/emails");
      expect(calledInit.method).toBe("POST");
      expect(calledInit.headers).toEqual({
        Authorization: "Bearer re_live_test_123456",
        "Content-Type": "application/json",
      });

      const sentPayload = JSON.parse(String(calledInit.body)) as {
        from: string;
        to: string[];
        subject: string;
        html: string;
        text: string;
      };
      expect(sentPayload.from).toBe("KasaOS Billing <billing@kasaos.dev>");
      expect(sentPayload.to).toEqual(["ceo@atelierkasa.com"]);
      expect(sentPayload.subject).toContain("Atelier Kasa & Co");
      expect(sentPayload.html).toContain(json.licenseKey);
      expect(sentPayload.html).toContain("Atelier Kasa &amp; Co");
      expect(sentPayload.html).toContain(
        "https://app.kasaos.dev/settings#license"
      );
      expect(sentPayload.text).toContain(json.licenseKey);
      expect(sentPayload.text).toContain("/settings#license");
      expect(sentPayload.text).toContain("Activate License");
    });

    it("degrades gracefully on Resend HTTP errors or network failures without breaking 200 OK webhook fulfillment", async () => {
      process.env.RESEND_API_KEY = "re_live_bad_key";

      // 1. Resend HTTP 403 / 422 API error
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ message: "Domain kasaos.dev is not verified" }),
          { status: 403, headers: { "content-type": "application/json" } }
        )
      ) as unknown as typeof fetch;

      const apiErrResult = await deliverLicenseEmail({
        email: "buyer@example.com",
        orgName: "Studio",
        tier: "PRO",
        licenseKey: "KASA-PRO-abc-0123456789abcdef",
      });
      expect(apiErrResult).toEqual({
        attempted: true,
        sent: false,
        provider: "resend",
        error: "Domain kasaos.dev is not verified",
      });

      // 2. Network exception during webhook POST -> webhook MUST still return 200 OK with licenseKey
      globalThis.fetch = vi
        .fn()
        .mockRejectedValue(
          new Error("ECONNRESET: socket hang up")
        ) as unknown as typeof fetch;

      const webhookRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: "resilient@buyer.io",
            orgName: "Resilient Studio",
            kasa_tier: "AGENCY",
          }),
        })
      );

      expect(webhookRes.status).toBe(200);
      const webhookJson = await webhookRes.json();
      expect(webhookJson.ok).toBe(true);
      expect(webhookJson.tier).toBe("AGENCY");
      expect(webhookJson.licenseKey).toMatch(/^KASA-AGENCY-/);
      expect(webhookJson.delivery).toEqual({
        attempted: true,
        sent: false,
        provider: "resend",
        error: "ECONNRESET: socket hang up",
      });
    });
  });
});
