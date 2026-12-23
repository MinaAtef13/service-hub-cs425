import { JwtService } from '@nestjs/jwt';
import { OnGatewayInit, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';

@WebSocketGateway({ cors: { origin: '*' } })
export class TaskGateway implements OnGatewayInit {
  private readonly jwt = new JwtService({ secret: process.env.JWT_SECRET || 'development-only-secret' });

  @WebSocketServer() server!: Server;

  /** Checks the token before the connection is accepted, so a visitor never receives an event. */
  afterInit(server: Server) {
    server.use((socket, next) => {
      this.jwt.verifyAsync(String(socket.handshake.auth?.token ?? '')).then(
        () => next(),
        () => next(new Error('Valid token required')),
      );
    });
  }

  publish(event: string, payload: unknown) {
    this.server.emit(event, payload);
  }
}
