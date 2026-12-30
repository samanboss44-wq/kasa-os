import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getCheckoutConfig } from "@/app/api/checkout/config/route";
import { POST as postCryptoCheckout } from "@/app/api/checkout/crypto/route";
import { POST as postLicenseWebhook } from "@/app/api/webhooks/license/route";
import { verifyLicenseKey } from "@/lib/license";
import { deliverLicenseEmail } from "@/lib/license-delivery";

const ENV_KEYS = [
  "POLAR_WEBHOOK_SECRET",
  "PADDLE_WEBHOOK_SECRET",
  "CREEM_WEBHOOK_SECRET",
  "OXAPAY_MERCHANT_API_KEY",
  "NOWPAYMENTS_API_KEY",
  "NOWPAYMENTS_IPN_SECRET",
  "RESEND_API_KEY",
  "KASA_LICENSE_FROM_EMAIL",
  "KASA_PUBLIC_APP_URL",
  "KASA_LICENSE_SECRET",
  "KASA_DEMO_MODE",
  "KASA_CHECKOUT_PRO_URL",
  "KASA_CHECKOUT_AGENCY_URL",
  "KASA_CHECKOUT_CLOUD_URL",
  "NEXT_PUBLIC_CHECKOUT_PRO_URL",
  "NEXT_PUBLIC_CHECKOUT_AGENCY_URL",
  "NEXT_PUBLIC_CHECKOUT_CLOUD_URL",
  "KASA_CRYPTO_CHECKOUT_PRO_URL",
  "KASA_CRYPTO_CHECKOUT_AGENCY_URL",
  "KASA_CRYPTO_CHECKOUT_CLOUD_URL",
  "NEXT_PUBLIC_CRYPTO_CHECKOUT_PRO_URL",
  "NEXT_PUBLIC_CRYPTO_CHECKOUT_AGENCY_URL",
  "NEXT_PUBLIC_CRYPTO_CHECKOUT_CLOUD_URL",
  "KASA_DIRECT_USDT_ADDRESS",
  "KASA_DIRECT_EVM_ADDRESS",
  "KASA_DIRECT_USDT_NETWORK",
  "KASA_SALES_TELEGRAM_URL",
  "KASA_SALES_EMAIL",
  "NEXT_PUBLIC_DIRECT_USDT_ADDRESS",
  "NEXT_PUBLIC_DIRECT_EVM_ADDRESS",
  "NEXT_PUBLIC_DIRECT_USDT_NETWORK",
  "NEXT_PUBLIC_SALES_TELEGRAM_URL",
  "NEXT_PUBLIC_SALES_EMAIL",
] as const;

describe("Multi-Rail Checkout, License Webhook Fulfillment & Transactional Email Delivery", () => {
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
      expect(proJson.licenseKey).toMatch(/^AUREX-PRO-/);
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
      expect(agencyJson.licenseKey).toMatch(/^AUREX-AGENCY-/);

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
      expect(explicitCloudJson.licenseKey).toMatch(/^AUREX-PRO-/);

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
      expect(namedCloudJson.licenseKey).toMatch(/^AUREX-PRO-/);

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

  describe("Polar.sh, Paddle, Creem.io, OxaPay & NOWPayments HMAC verification", () => {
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
      expect(okJson.licenseKey).toMatch(/^AUREX-AGENCY-/);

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

    it("verifies Creem.io (`creem-signature` HMAC-SHA256) webhooks including `object` wrapper payloads", async () => {
      const creemSecret = "whsec_creem_live_secret_001";
      process.env.CREEM_WEBHOOK_SECRET = creemSecret;

      const body = JSON.stringify({
        eventType: "checkout.completed",
        object: {
          customer: {
            email: "founder@creemstudio.io",
            name: "Creem Studio",
          },
          metadata: {
            kasa_tier: "PRO",
          },
        },
      });

      const sig = createHmac("sha256", creemSecret)
        .update(body, "utf8")
        .digest("hex");

      const okRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "creem-signature": sig,
          },
          body,
        })
      );
      expect(okRes.status).toBe(200);
      const okJson = await okRes.json();
      expect(okJson.tier).toBe("PRO");
      expect(okJson.email).toBe("founder@creemstudio.io");
      expect(okJson.orgName).toBe("Creem Studio");
      expect(verifyLicenseKey(okJson.licenseKey).valid).toBe(true);

      const badRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "creem-signature": "invalid-hex-sig",
          },
          body,
        })
      );
      expect(badRes.status).toBe(401);
    });

    it("handles OxaPay HMAC-SHA512 webhooks: returns plain-text 'ok' no-op on 'Paying' and mints + emails + returns 'ok' on 'Paid'", async () => {
      const oxaKey = "oxa_merchant_secret_key_999";
      process.env.OXAPAY_MERCHANT_API_KEY = oxaKey;
      process.env.RESEND_API_KEY = "re_test_oxapay_email";

      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id: "re_oxa_msg_1" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      // 1. Intermediate `status: "Paying"` -> 200 "ok", zero email sent
      const payingBody = JSON.stringify({
        track_id: 1849201,
        status: "Paying",
        amount: 199,
        currency: "USD",
        payCurrency: "USDT",
        order_id: "kasa|PRO|crypto@oxabuyer.io|Oxa Studio|1735500500",
        email: "crypto@oxabuyer.io",
      });
      const payingSig = createHmac("sha512", oxaKey)
        .update(payingBody, "utf8")
        .digest("hex");

      const payingRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            HMAC: payingSig,
          },
          body: payingBody,
        })
      );
      expect(payingRes.status).toBe(200);
      expect(await payingRes.text()).toBe("ok");
      expect(fetchMock).not.toHaveBeenCalled();

      // 2. Final `status: "Paid"` -> mints KASA-PRO-* key, emails via Resend, returns 200 plain-text "ok"
      const paidBody = JSON.stringify({
        track_id: 1849201,
        status: "Paid",
        amount: 199,
        currency: "USD",
        payCurrency: "USDT",
        network: "TRON",
        order_id: "kasa|PRO|crypto@oxabuyer.io|Oxa Studio|1735500500",
      });
      const paidSig = createHmac("sha512", oxaKey)
        .update(paidBody, "utf8")
        .digest("hex");

      const paidRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            HMAC: paidSig,
          },
          body: paidBody,
        })
      );
      expect(paidRes.status).toBe(200);
      expect(paidRes.headers.get("content-type")).toContain("text/plain");
      expect(await paidRes.text()).toBe("ok");
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const resendCallBody = JSON.parse(
        String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body)
      ) as { to: string[]; subject: string; text: string };
      expect(resendCallBody.to).toEqual(["crypto@oxabuyer.io"]);
      expect(resendCallBody.subject).toContain("Oxa Studio");
      const keyMatch = /AUREX-PRO-[A-Za-z0-9_-]+-[0-9a-f]{16}/.exec(
        resendCallBody.text
      );
      expect(keyMatch).not.toBeNull();
      expect(verifyLicenseKey(keyMatch![0]).valid).toBe(true);

      // 3. Invalid OxaPay HMAC rejected with 401
      const badRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            HMAC: "00".repeat(64),
          },
          body: paidBody,
        })
      );
      expect(badRes.status).toBe(401);
    });

    it("handles NOWPayments sorted-JSON HMAC-SHA512 IPNs: ignores 'waiting' and mints key from delimited order_id on 'finished'", async () => {
      const ipnSecret = "nowpayments_ipn_secret_xyz";
      process.env.NOWPAYMENTS_IPN_SECRET = ipnSecret;

      const signSorted = (obj: Record<string, unknown>) => {
        const sorted: Record<string, unknown> = {};
        for (const k of Object.keys(obj).sort()) {
          sorted[k] = obj[k];
        }
        return createHmac("sha512", ipnSecret)
          .update(JSON.stringify(sorted), "utf8")
          .digest("hex");
      };

      // Deliberately unsorted key order in raw HTTP JSON body to prove deepSortKeys verification
      const waitingPayload = {
        price_currency: "usd",
        payment_status: "waiting",
        order_id: "kasa|AGENCY|ops@nowagency.io|Now Agency|1735500999",
        price_amount: 599,
      };
      const waitingRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-nowpayments-sig": signSorted(waitingPayload),
          },
          body: JSON.stringify(waitingPayload),
        })
      );
      expect(waitingRes.status).toBe(200);
      expect(await waitingRes.json()).toEqual({
        ok: true,
        ignored: true,
        status: "waiting",
      });

      const finishedPayload = {
        price_currency: "usd",
        payment_status: "finished",
        order_id: "kasa|AGENCY|ops@nowagency.io|Now Agency|1735500999",
        price_amount: 599,
        payment_id: 9012345,
      };
      const finishedRes = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-nowpayments-sig": signSorted(finishedPayload),
          },
          body: JSON.stringify(finishedPayload),
        })
      );
      expect(finishedRes.status).toBe(200);
      const finishedJson = await finishedRes.json();
      expect(finishedJson.ok).toBe(true);
      expect(finishedJson.tier).toBe("AGENCY");
      expect(finishedJson.email).toBe("ops@nowagency.io");
      expect(finishedJson.orgName).toBe("Now Agency");
      expect(verifyLicenseKey(finishedJson.licenseKey).valid).toBe(true);
    });
  });

  describe("Runtime Checkout Config & Automated Crypto Invoice Endpoints", () => {
    it("resolves runtime /api/checkout/config rails, strips placeholder Polar tokens, and hides secret keys", async () => {
      process.env.KASA_DEMO_MODE = "true";
      process.env.NEXT_PUBLIC_CHECKOUT_PRO_URL =
        "https://buy.polar.sh/polar_cl_kasaos_pro";
      process.env.KASA_CHECKOUT_AGENCY_URL =
        "https://checkout.creem.io/prod_kasa_agency_599";
      process.env.NEXT_PUBLIC_CHECKOUT_CLOUD_URL =
        "https://example.com/placeholder";
      process.env.OXAPAY_MERCHANT_API_KEY = "super_secret_oxa_key";
      process.env.KASA_CRYPTO_CHECKOUT_CLOUD_URL =
        "https://pay.oxapay.com/123456";
      process.env.KASA_DIRECT_USDT_ADDRESS =
        "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb";
      process.env.KASA_DIRECT_USDT_NETWORK = "USDT (TRC20 / Arbitrum)";
      process.env.KASA_SALES_TELEGRAM_URL = "https://t.me/kasaos_sales";
      process.env.KASA_SALES_EMAIL = "sales@kasaos.dev";

      const res = await getCheckoutConfig();
      expect(res.status).toBe(200);
      const rawText = await res.text();
      expect(rawText).not.toContain("super_secret_oxa_key");

      const cfg = JSON.parse(rawText);
      expect(cfg).toEqual({
        demoMode: true,
        cardUrls: {
          PRO: "",
          AGENCY: "https://checkout.creem.io/prod_kasa_agency_599",
          CLOUD: "",
        },
        crypto: {
          automatedProvider: "oxapay",
          hostedUrls: {
            PRO: "",
            AGENCY: "",
            CLOUD: "https://pay.oxapay.com/123456",
          },
        },
        direct: {
          usdtAddress: "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb",
          evmAddress: "",
          usdtNetwork: "USDT (TRC20 / Arbitrum)",
          onChainVerifierEnabled: true,
          telegramUrl: "https://t.me/kasaos_sales",
          salesEmail: "sales@kasaos.dev",
        },
      });
    });

    it("creates dynamic OxaPay and NOWPayments USDT invoices via POST /api/checkout/crypto and returns 503 when unconfigured", async () => {
      // 1. Unconfigured -> 503
      const unconfiguredRes = await postCryptoCheckout(
        new Request("http://localhost:3100/api/checkout/crypto", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            tier: "PRO",
            email: "buyer@studio.io",
            orgName: "Studio",
          }),
        })
      );
      expect(unconfiguredRes.status).toBe(503);

      // 2. Validation error on bad email/tier -> 400
      const badEmailRes = await postCryptoCheckout(
        new Request("http://localhost:3100/api/checkout/crypto", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            tier: "PRO",
            email: "not-an-email",
          }),
        })
      );
      expect(badEmailRes.status).toBe(400);

      // 3. OxaPay dynamic invoice ($199 PRO)
      process.env.OXAPAY_MERCHANT_API_KEY = "oxa_api_key_live";
      process.env.KASA_PUBLIC_APP_URL = "https://demo.kasaos.dev/";

      const oxaFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: 200,
            data: {
              track_id: "trk_01",
              payment_url: "https://pay.oxapay.com/invoice/trk_01",
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );
      globalThis.fetch = oxaFetch as unknown as typeof fetch;

      const oxaRes = await postCryptoCheckout(
        new Request("http://localhost:3100/api/checkout/crypto", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            tier: "PRO",
            email: "Buyer@PipeOrg.io",
            orgName: "Pipe | Studio",
          }),
        })
      );
      expect(oxaRes.status).toBe(200);
      expect(await oxaRes.json()).toEqual({
        ok: true,
        provider: "oxapay",
        paymentUrl: "https://pay.oxapay.com/invoice/trk_01",
      });

      const [oxaUrl, oxaInit] = oxaFetch.mock.calls[0] as [string, RequestInit];
      expect(oxaUrl).toBe("https://api.oxapay.com/v1/payment/invoice");
      const oxaBody = JSON.parse(String(oxaInit.body)) as Record<
        string,
        unknown
      >;
      expect(oxaBody.amount).toBe(199);
      expect(oxaBody.currency).toBe("USD");
      expect(oxaBody.to_currency).toBe("USDT");
      expect(oxaBody.callback_url).toBe(
        "https://demo.kasaos.dev/api/webhooks/license"
      );
      expect(oxaBody.return_url).toBe(
        "https://demo.kasaos.dev/settings#license"
      );
      expect(String(oxaBody.order_id)).toMatch(
        /^kasa\|PRO\|buyer@pipeorg\.io\|Pipe - Studio\|\d+$/
      );

      // 4. NOWPayments dynamic invoice ($24 CLOUD)
      delete process.env.OXAPAY_MERCHANT_API_KEY;
      process.env.NOWPAYMENTS_API_KEY = "np_api_key_live";

      const npFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            id: "np_inv_99",
            invoice_url: "https://nowpayments.io/payment/?iid=np_inv_99",
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );
      globalThis.fetch = npFetch as unknown as typeof fetch;

      const npRes = await postCryptoCheckout(
        new Request("http://localhost:3100/api/checkout/crypto", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            tier: "CLOUD",
            email: "cloud@tenant.io",
            orgName: "Cloud Tenant",
          }),
        })
      );
      expect(npRes.status).toBe(200);
      expect(await npRes.json()).toEqual({
        ok: true,
        provider: "nowpayments",
        paymentUrl: "https://nowpayments.io/payment/?iid=np_inv_99",
      });

      const [npUrl, npInit] = npFetch.mock.calls[0] as [string, RequestInit];
      expect(npUrl).toBe("https://api.nowpayments.io/v1/invoice");
      const npBody = JSON.parse(String(npInit.body)) as Record<string, unknown>;
      expect(npBody.price_amount).toBe(24);
      expect(npBody.price_currency).toBe("usd");
      expect(String(npBody.order_id)).toMatch(
        /^kasa\|CLOUD\|cloud@tenant\.io\|Cloud Tenant\|\d+$/
      );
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
      expect(webhookJson.licenseKey).toMatch(/^AUREX-AGENCY-/);
      expect(webhookJson.delivery).toEqual({
        attempted: true,
        sent: false,
        provider: "resend",
        error: "ECONNRESET: socket hang up",
      });
    });
  });
});
