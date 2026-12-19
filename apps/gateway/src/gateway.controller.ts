import { All, Controller, Get, NotFoundException, Param, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { BearerTokenGuard } from './auth.guard';
import { GatewayService } from './gateway.service';
import { findService, SERVICES } from './services.registry';

@Controller()
export class GatewayController {
  constructor(private readonly gateway: GatewayService) {}

  /** Lists every registered service and where the gateway sends its traffic. */
  @Get()
  index() {
    return {
      gateway: 'ServiceHub API Gateway',
      usage: '/api/<service>/<path>  (send Authorization: Bearer <token>; /api/<service>/public/* and /api/auth/* are open)',
      services: SERVICES.map(({ name, owner, urlEnv }) => ({ name, owner, urlEnv })),
    };
  }

  @Get('health')
  health() {
    return { status: 'ok', service: 'gateway' };
  }

  @UseGuards(BearerTokenGuard)
  @All([':service', ':service/*path'])
  proxy(@Param('service') service: string, @Req() req: Request, @Res() res: Response) {
    const entry = findService(service);
    if (!entry) throw new NotFoundException(`Unknown service "${service}"`);
    return this.gateway.forward(entry, req, res);
  }
}
