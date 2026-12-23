import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

/** Adds the sample data of the notifications service and stops. Started by scripts/seed-demo.mjs. */
async function seed() {
  process.env.SEED_DEMO = 'true';
  process.env.SEED_FORCE = 'true';
  await (await NestFactory.createApplicationContext(AppModule, { logger: ['log', 'warn', 'error'] })).close();
}
seed().catch((error) => { console.error(error); process.exit(1); });
