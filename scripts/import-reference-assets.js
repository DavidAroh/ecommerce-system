import { readFile, mkdir, writeFile } from "node:fs/promises";

// Asset import only: preserves the user's original Stitch media, never rewrites app source.
const root = new URL("../", import.meta.url);
const html = await readFile(
  new URL(
    "docs/reference/stitch_artisan_boutique_ui_design_system/store_name_home_index.html/code.html",
    root,
  ),
  "utf8",
);
const images = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/g)].map(
  (match) => match[1],
);
await mkdir(new URL("client/assets/images/", root), { recursive: true });
await mkdir(new URL("client/assets/fonts/", root), { recursive: true });
const records = [];
for (let offset = 0; offset < 11; offset += 3) {
  await Promise.all(
    images.slice(offset, Math.min(offset + 3, 11)).map(async (url, index) => {
      const name = `home-${String(offset + index + 1).padStart(2, "0")}.jpg`;
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (
        !response.ok ||
        !response.headers.get("content-type")?.startsWith("image/")
      )
        throw new Error(`Image import failed: ${name}`);
      await writeFile(
        new URL(`client/assets/images/${name}`, root),
        new Uint8Array(await response.arrayBuffer()),
      );
      records.push({
        file: name,
        source: url,
        credit:
          "User-supplied Stitch project; generated reference image; not an actual product photograph.",
      });
    }),
  );
}
await writeFile(
  new URL("client/assets/images/sources.json", root),
  `${JSON.stringify(
    records.sort((a, b) => a.file.localeCompare(b.file)),
    null,
    2,
  )}\n`,
);
for (const [name, query] of [
  ["fraunces", "family=Fraunces:opsz,wght@9..144,600;9..144,700"],
  ["inter", "family=Inter:wght@400;500;600"],
]) {
  const response = await fetch(
    `https://fonts.googleapis.com/css2?${query}&display=swap`,
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
      },
      signal: AbortSignal.timeout(30000),
    },
  );
  if (!response.ok) throw new Error("Font CSS download failed.");
  const css = await response.text();
  const latin = css.match(/\/\* latin \*\/[\s\S]*?src: url\(([^)]+)\)/)?.[1];
  if (!latin) throw new Error(`Latin ${name} font not found.`);
  const font = await fetch(latin, { signal: AbortSignal.timeout(30000) });
  if (!font.ok) throw new Error(`Font download failed: ${name}`);
  await writeFile(
    new URL(`client/assets/fonts/${name}.woff2`, root),
    new Uint8Array(await font.arrayBuffer()),
  );
  const license = await fetch(
    `https://raw.githubusercontent.com/google/fonts/main/ofl/${name}/OFL.txt`,
    { signal: AbortSignal.timeout(30000) },
  );
  if (!license.ok) throw new Error(`Font license download failed: ${name}`);
  await writeFile(
    new URL(`client/assets/fonts/OFL-${name}.txt`, root),
    await license.text(),
  );
}
console.log("Imported 11 original Stitch images and 2 local font files.");
