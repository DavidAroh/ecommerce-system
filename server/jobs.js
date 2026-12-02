import { createApp } from "./app.js";
import { parseConfig } from "./config.js";

const app = createApp(parseConfig());
try {
  console.log(JSON.stringify(await app.locals.jobs.run()));
} catch {
  console.error(
    "Marketplace jobs failed. Check service configuration and retry.",
  );
  process.exitCode = 1;
} finally {
  await app.locals.close();
}
