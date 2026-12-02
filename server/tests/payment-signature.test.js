import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { paystack, verifyWebhook } from "../services/paystack.js";
import { parseConfig } from "../config.js";
describe("provider signing and payment configuration", () => {
  it("uses a sandbox-compatible alias only for the seeded email domain", async () => {
    const emails = [];
    const gateway = paystack(
      {
        fetch: async (_url, options) => {
          const input = JSON.parse(options.body);
          emails.push(input.email);
          return Response.json({
            status: true,
            data: {
              reference: input.reference,
              authorization_url: "https://checkout.paystack.com/fixture",
            },
          });
        },
      },
      parseConfig({
        PAYSTACK_ENABLED: "true",
        PAYSTACK_SECRET_KEY: "sk_test_fixture",
      }),
    );
    const checkout = { reference: "test-payment", total: "7200.00" };
    await gateway.initialize(checkout, "student.two@rsu.example.test");
    await gateway.initialize(checkout, "buyer@example.org");
    expect(emails).toEqual([
      "rsu-test.student.two@example.com",
      "buyer@example.org",
    ]);
  });
  it("supports current timestamped signing, rotation and rejects stale/downgraded signatures", () => {
    const body = Buffer.from('{"event":"charge.success"}'),
      time = 1700000000,
      secret = "whsec_test_current",
      previous = "whsec_test_previous";
    const signature = createHmac("sha512", secret)
      .update(`${time}.`)
      .update(body)
      .digest("hex");
    const headers = {
      "paystack-signature": `t=${time},v1=whk_test:${signature}`,
    };
    const config = {
      PAYSTACK_WEBHOOK_SECRET: secret,
      PAYSTACK_WEBHOOK_PREVIOUS_SECRET: previous,
      PAYSTACK_SECRET_KEY: "sk_test_fixture",
    };
    expect(verifyWebhook(body, headers, config, time)).toBe(true);
    expect(verifyWebhook(body, headers, config, time + 301)).toBe(false);
    expect(verifyWebhook(Buffer.from("{}"), headers, config, time)).toBe(false);
    expect(
      verifyWebhook(
        body,
        {
          "x-paystack-signature": createHmac(
            "sha512",
            config.PAYSTACK_SECRET_KEY,
          )
            .update(body)
            .digest("hex"),
        },
        config,
        time,
      ),
    ).toBe(false);
    const old = createHmac("sha512", previous)
      .update(`${time}.`)
      .update(body)
      .digest("hex");
    expect(
      verifyWebhook(
        body,
        { "paystack-signature": `t=${time},v1=whk_previous:${old}` },
        config,
        time,
      ),
    ).toBe(true);
  });
  it("rejects live-mode keys and incomplete enabled integrations", () => {
    expect(() =>
      parseConfig({ PAYSTACK_SECRET_KEY: "sk_live_not_allowed" }),
    ).toThrow(/test/);
    expect(() => parseConfig({ PAYSTACK_ENABLED: "true" })).toThrow(/test/);
    expect(() => parseConfig({ EMAIL_ENABLED: "true" })).toThrow(/Resend/);
  });
});
