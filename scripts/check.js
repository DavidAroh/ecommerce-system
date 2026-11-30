import { readdir, readFile, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
async function files(directory) {
  return (
    await Promise.all(
      (await readdir(directory, { withFileTypes: true }))
        .filter(
          (entry) =>
            !["node_modules", ".git", "reference"].includes(entry.name),
        )
        .map(async (entry) => {
          const filename = path.join(directory, entry.name);
          return entry.isDirectory() ? files(filename) : filename;
        }),
    )
  ).flat();
}
const problems = [];
const all = await files(root);
for (const filename of all.filter((filename) => filename.endsWith(".js"))) {
  const result = spawnSync(process.execPath, ["--check", filename], {
    encoding: "utf8",
  });
  if (result.status !== 0)
    problems.push(`${path.relative(root, filename)}: ${result.stderr}`);
}
const clientRoot = path.join(root, "client");
for (const filename of all.filter(
  (filename) =>
    filename.startsWith(clientRoot) && /\.(html|js|css)$/.test(filename),
)) {
  const content = await readFile(filename, "utf8");
  if (
    /cdn\.tailwindcss|react-dom|SUPABASE_SERVICE_ROLE_KEY|PAYSTACK_SECRET_KEY|RESEND_API_KEY/.test(
      content,
    )
  )
    problems.push(`Forbidden client dependency/secret field in ${filename}`);
  if (filename.endsWith(".html")) {
    if ((content.match(/<h1\b/g) || []).length !== 1)
      problems.push(`Expected one h1 in ${filename}`);
    for (const match of content.matchAll(/(?:href|src)="([^"#?]+)[^"]*"/g)) {
      const value = match[1].split(/[?#]/)[0];
      if (!value || /^[a-z]+:/i.test(value)) continue;
      const target = value.startsWith("/")
        ? path.join(clientRoot, value)
        : path.resolve(path.dirname(filename), value);
      try {
        await stat(target);
      } catch {
        problems.push(`Missing ${value} in ${filename}`);
      }
    }
  }
  const references = filename.endsWith(".css")
    ? [...content.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/g)]
    : filename.endsWith(".js")
      ? [...content.matchAll(/(?:from\s+|import\s*)["'](\.[^"']+)["']/g)]
      : [];
  for (const match of references) {
    const value = match[1];
    if (/^(?:[a-z]+:|#)/i.test(value)) continue;
    const target = value.startsWith("/")
      ? path.join(clientRoot, value)
      : path.resolve(path.dirname(filename), value);
    try {
      await stat(target.split(/[?#]/)[0]);
    } catch {
      problems.push(`Missing ${value} in ${filename}`);
    }
  }
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
} else
  console.log(
    "Source syntax, local page assets, page headings, and frontend dependency/secret-field checks passed.",
  );
