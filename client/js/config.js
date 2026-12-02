export const config = Object.freeze({
  storeName: "RSU Academic Book Marketplace",
  apiBaseURL:
    globalThis.location?.port === "5500"
      ? "http://localhost:3001/api"
      : new URL("/api", globalThis.location?.origin || "http://localhost:3001")
          .href,
  paystackPublicKey: "",
  currency: "NGN",
  locale: "en-NG",
  milestone: 8,
  previewMode: false,
});
