import { loadEnv } from './config/env.js';
import { connectDatabase } from './database/connection.js';
import { app } from './app.js';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  await connectDatabase(env.MONGODB_URI);

  app.listen(env.PORT, () => {
    console.log(JSON.stringify({ level: 'info', msg: 'API server started', port: env.PORT }));
  });
}

bootstrap().catch((err) => {
  console.error(JSON.stringify({ level: 'error', msg: 'Failed to start server', error: String(err) }));
  process.exit(1);
});
