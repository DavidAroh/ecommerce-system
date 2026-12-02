const target = new URL("../products.html", import.meta.url);
target.search = location.search;
target.hash = location.hash;
location.replace(target.href);
