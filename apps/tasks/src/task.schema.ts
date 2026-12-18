import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'; import { HydratedDocument } from 'mongoose';
export type TaskDocument=HydratedDocument<Task>;
@Schema({timestamps:true}) export class Task { @Prop({required:true,trim:true}) title!:string; @Prop({default:'todo',enum:['todo','doing','done']}) status!:string; @Prop({required:true}) ownerId!:string; }
export const TaskSchema=SchemaFactory.createForClass(Task);
