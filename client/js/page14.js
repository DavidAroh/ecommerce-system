const target = new URL("order-detail.html", location.href);
if (location.search) target.search = location.search;
if (
  target.pathname.endsWith("order-detail.html") &&
  !target.searchParams.get("id")
) {
  target.pathname = target.pathname.replace(
    "order-detail.html",
    "account.html",
  );
  target.hash = "orders";
}
location.replace(target.href);
