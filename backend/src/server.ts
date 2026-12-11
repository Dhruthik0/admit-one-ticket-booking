import { createApp } from './app.js';
import { config } from './config.js';
import { migrate } from './db/migrate.js';
import { pool } from './db/pool.js';
import { pruneRateLimits } from './rate-limit.js';

await migrate();
const server = createApp().listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});

const prune = setInterval(() => pruneRateLimits().catch((err) => console.error('Rate-limit prune failed', err)), 10 * 60_000);
prune.unref();

/**
 * Graceful shutdown for rolling restarts behind the load balancer: stop taking
 * new connections, let in-flight requests finish, then close the pool.
 */
function shutdown(signal: string) {
  console.log(`${signal} received, finishing in-flight requests…`);
  clearInterval(prune);
  server.close(() => pool.end().then(() => process.exit(0)));
  // Don't hang forever on keep-alive connections.
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
