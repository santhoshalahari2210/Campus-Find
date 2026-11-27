import { assertEnv, env } from './config/env.js';
import { connectDB } from './config/db.js';
import app from './app.js';

async function start() {
  assertEnv();
  await connectDB();
  app.listen(env.port, () => console.log(`API listening on port ${env.port}`));
}

start().catch((err) => {
  console.error('Startup failed:', err.message);
  process.exit(1);
});
