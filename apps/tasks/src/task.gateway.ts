import { WebSocketGateway,WebSocketServer } from '@nestjs/websockets'; import { Server } from 'socket.io';
@WebSocketGateway({cors:{origin:'*'}}) export class TaskGateway { @WebSocketServer() server!:Server; publish(event:string,payload:unknown){this.server.emit(event,payload);} }
