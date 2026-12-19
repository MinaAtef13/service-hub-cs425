import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Readable } from 'node:stream';
import { ServiceEntry, serviceBaseUrl } from './services.registry';

const HOP_BY_HOP = new Set([
  'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'host',
  'content-length', 'content-encoding', 'proxy-connection', 'te', 'trailer',
]);

/**
 * Streaming reverse proxy. The response body is piped, not buffered, so
 * Server-Sent Events and long-polling requests work through the gateway.
 * (WebSocket clients connect to their service directly.)
 */
@Injectable()
export class GatewayService {
  private readonly logger = new Logger(GatewayService.name);

  async forward(entry: ServiceEntry, req: Request, res: Response) {
    const suffix = req.originalUrl.replace(/^\/api/, ''); // "/<name>/rest?query"
    const target = `${serviceBaseUrl(entry)}${suffix}`;

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined || HOP_BY_HOP.has(key.toLowerCase())) continue;
      headers.set(key, Array.isArray(value) ? value.join(', ') : value);
    }

    let body: string | undefined;
    if (!['GET', 'HEAD'].includes(req.method) && req.body !== undefined && Object.keys(req.body ?? {}).length) {
      body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
      headers.set('content-type', headers.get('content-type') ?? 'application/json');
    }

    const abort = new AbortController();
    res.on('close', () => abort.abort());

    let upstream: globalThis.Response;
    try {
      upstream = await fetch(target, { method: req.method, headers, body, signal: abort.signal, redirect: 'manual' });
    } catch (error) {
      this.logger.warn(`${entry.name} unreachable at ${target}: ${(error as Error).message}`);
      throw new BadGatewayException(`Service "${entry.name}" is unreachable`);
    }

    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      if (!HOP_BY_HOP.has(key.toLowerCase())) res.setHeader(key, value);
    });

    if (!upstream.body) return res.end();
    if ((upstream.headers.get('content-type') ?? '').includes('text/event-stream')) res.flushHeaders();
    Readable.fromWeb(upstream.body as import('node:stream/web').ReadableStream).on('error', () => res.end()).pipe(res);
  }
}
