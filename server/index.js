import { createApp } from "./app.js";
import { parseConfig } from "./config.js";

const config = parseConfig();
const app = createApp(config);
const server = app.listen(config.PORT, config.HOST, () => {
  console.log(`API: http://${config.HOST}:${config.PORT}/api/health`);
  if (!config.DATABASE_URL)
    console.log(
      "Database is not configured. Catalogue reads return 503 until database setup is complete.",
    );
});
const timer =
  config.JOBS_ENABLED === "true" && config.DATABASE_URL
    ? setInterval(
        () =>
          app.locals.jobs
            .run()
            .catch(() =>
              console.error(
                "Marketplace jobs failed; pending work will be retried.",
              ),
            ),
        15000,
      )
    : null;
timer?.unref();
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    if (timer) clearInterval(timer);
    server.close(async () => {
      try {
        await app.locals.jobs.idle();
        await app.locals.close();
        process.exit(0);
      } catch {
        process.exit(1);
      }
    });
  });
}
