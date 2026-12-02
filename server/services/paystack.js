import { createHmac, timingSafeEqual } from "node:crypto";
import { HttpError } from "../utils/http-error.js";
import { toKobo } from "../utils/database.js";

export function verifyWebhook(
  raw,
  headers,
  config,
  now = Math.floor(Date.now() / 1000),
) {
  if (!Buffer.isBuffer(raw)) return false;
  const safe = (expected, hex) =>
    typeof hex === "string" &&
    /^[a-f0-9]{128}$/.test(hex) &&
    timingSafeEqual(expected, Buffer.from(hex, "hex"));
  if (config.PAYSTACK_WEBHOOK_SECRET) {
    const header = headers["paystack-signature"];
    if (typeof header !== "string" || header.length > 2000) return false;
    let timestamp;
    const signatures = [];
    for (const entry of header.split(",")) {
      const index = entry.indexOf("=");
      if (index < 0) continue;
      const key = entry.slice(0, index).trim(),
        value = entry.slice(index + 1).trim();
      if (key === "t") {
        if (timestamp !== undefined || !/^\d+$/.test(value)) return false;
        timestamp = Number(value);
      }
      if (key === "v1") {
        const split = value.indexOf(":");
        if (split > 0 && value.slice(0, split).startsWith("whk_"))
          signatures.push(value.slice(split + 1));
      }
    }
    if (!Number.isSafeInteger(timestamp) || Math.abs(now - timestamp) > 300)
      return false;
    return [
      config.PAYSTACK_WEBHOOK_SECRET,
      config.PAYSTACK_WEBHOOK_PREVIOUS_SECRET,
    ]
      .filter(Boolean)
      .some((secret) => {
        const expected = createHmac("sha512", secret)
          .update(`${timestamp}.`)
          .update(raw)
          .digest();
        return signatures.some((hex) => safe(expected, hex));
      });
  }
  if (!config.PAYSTACK_SECRET_KEY?.startsWith("sk_test_")) return false;
  return safe(
    createHmac("sha512", config.PAYSTACK_SECRET_KEY).update(raw).digest(),
    headers["x-paystack-signature"],
  );
}
export function validatePayment(data, checkout) {
  if (
    data?.reference !== checkout.reference ||
    data?.domain !== "test" ||
    data?.currency !== "NGN" ||
    !Number.isSafeInteger(data?.amount) ||
    BigInt(data.amount) !== toKobo(checkout.total)
  )
    throw new HttpError(
      409,
      "PAYMENT_MISMATCH",
      "The provider response does not match this checkout.",
    );
  if (
    data.status === "success" &&
    (!/^\d{1,30}$/.test(String(data.id)) ||
      !Number.isFinite(Date.parse(data.paid_at)) ||
      Date.parse(data.paid_at) > Date.now() + 300000)
  )
    throw new HttpError(
      502,
      "INVALID_PROVIDER_RESPONSE",
      "Payment verification returned incomplete data.",
    );
  return data.status === "success";
}
export function paystack(services, config) {
  function enabled() {
    if (
      config.PAYSTACK_ENABLED !== "true" ||
      !config.PAYSTACK_SECRET_KEY?.startsWith("sk_test_")
    )
      throw new HttpError(
        503,
        "PAYMENTS_DISABLED",
        "Paystack test payments are not configured.",
      );
  }
  async function call(path, body) {
    enabled();
    let response, result;
    try {
      response = await services.fetch(`https://api.paystack.co${path}`, {
        method: body ? "POST" : "GET",
        redirect: "error",
        headers: {
          Authorization: `Bearer ${config.PAYSTACK_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(10000),
      });
      result = await response.json();
    } catch {
      throw new HttpError(
        503,
        "PAYMENT_PROVIDER_UNAVAILABLE",
        "The payment provider is temporarily unavailable.",
      );
    }
    if (!response.ok || result?.status !== true)
      throw new HttpError(
        503,
        "PAYMENT_PROVIDER_ERROR",
        "The payment provider could not complete this request.",
      );
    return result.data;
  }
  return {
    enabled,
    async initialize(checkout, email) {
      const data = await call("/transaction/initialize", {
        // Paystack rejects .test addresses. Only the seeded test domain uses an alias.
        email: email.replace(
          /^([^@]+)@rsu\.example\.test$/i,
          "rsu-test.$1@example.com",
        ),
        amount: toKobo(checkout.total).toString(),
        currency: "NGN",
        reference: checkout.reference,
        callback_url: new URL(
          "/order-confirmation.html",
          config.FRONTEND_ORIGIN,
        ).href,
      });
      let url;
      try {
        url = new URL(data.authorization_url);
      } catch {}
      if (
        data?.reference !== checkout.reference ||
        !url ||
        url.protocol !== "https:" ||
        url.hostname !== "checkout.paystack.com" ||
        url.username ||
        url.password
      )
        throw new HttpError(
          502,
          "INVALID_PROVIDER_RESPONSE",
          "The provider returned an invalid checkout URL.",
        );
      return { authorization_url: url.href };
    },
    verify: (reference) =>
      call(`/transaction/verify/${encodeURIComponent(reference)}`),
    refund: (row) =>
      call("/refund", {
        transaction: row.transaction_reference,
        reference: row.reference,
        amount: toKobo(row.amount).toString(),
        currency: "NGN",
        merchant_note: row.reason,
      }),
    refundStatus: (id) => call(`/refund/${encodeURIComponent(id)}`),
    findRefund: (row) =>
      call(
        `/refund?transaction=${encodeURIComponent(row.gateway_transaction_id)}&reference=${encodeURIComponent(row.reference)}&perPage=50`,
      ),
  };
}
