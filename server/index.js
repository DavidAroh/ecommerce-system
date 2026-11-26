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
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () =>
    server.close(() =>
      app.locals.catalog.close().then(
        () => process.exit(0),
        () => process.exit(1),
      ),
    ),
  );
}
