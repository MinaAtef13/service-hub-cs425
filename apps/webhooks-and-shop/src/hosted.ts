import { Logger, Type, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, RequestHandler, Response } from 'express';

/** Address of a database on the team's cluster: the one of webhooks with another database name, as in scripts/push-team-env-to-vercel.ps1. */
function databaseUrl(name: string) {
  const url = process.env.WEBHOOKS_DATABASE_URL ?? '';
  const parts = /^(mongodb(?:\+srv)?:\/\/[^/]+\/)[^?]*(\?.*)?$/.exec(url);
  if (!parts) throw new Error(`Set ${name.toUpperCase()}_DATABASE_URL, or WEBHOOKS_DATABASE_URL with a database server`);
  return `${parts[1]}servicehub_${name}${parts[2] ?? ''}`;
}

/** Kind and code of an error. The message stays in the log, because it can contain the address of the database. */
function reasonOf(error: unknown) {
  const { name, code, codeName } = error as { name?: string; code?: number | string; codeName?: string };
  return [name, code, codeName].filter(Boolean).join(' ');
}

/**
 * Runs another service of this repository inside this process. It starts with its first request, so it
 * neither slows down nor breaks the webhooks. A failed start is tried again with the next request.
 */
export function hosted(name: string, loadModule: () => Promise<Type>): RequestHandler {
  const logger = new Logger('Hosted');
  let running: Promise<RequestHandler> | undefined;

  async function start() {
    // The module reads these when it is loaded, so they must be set before.
    process.env[`${name.toUpperCase()}_DATABASE_URL`] ||= databaseUrl(name);
    process.env.SEED_DEMO ||= 'true';
    const app = await NestFactory.create<NestExpressApplication>(await loadModule(), { abortOnError: false });
    // The same settings as in the main.ts of shop and social. Pictures (max 1 MB) arrive base64-encoded inside JSON.
    app.enableCors();
    app.useBodyParser('json', { limit: '3mb' });
    app.setGlobalPrefix(name);
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    return app.getHttpAdapter().getInstance() as RequestHandler;
  }

  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.path !== `/${name}` && !req.path.startsWith(`/${name}/`)) return next();
    let handler: RequestHandler;
    try {
      running ??= start();
      handler = await running;
    } catch (error) {
      running = undefined;
      logger.error(`${name} could not start: ${(error as Error).message}`);
      res.status(503).json({ statusCode: 503, message: `Service "${name}" could not start. Try again in a minute.`, error: 'Service Unavailable', reason: reasonOf(error) });
      return;
    }
    return handler(req, res, next);
  };
}
