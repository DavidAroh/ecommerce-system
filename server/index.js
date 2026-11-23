import { createApp } from './app.js';
import { parseConfig } from './config.js';

const config = parseConfig();
const server = createApp(config).listen(config.PORT, config.HOST, () => {
  console.log(`API: http://${config.HOST}:${config.PORT}/api/health`);
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) console.log('Supabase is not configured. Only milestone 1 health is available.');
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
