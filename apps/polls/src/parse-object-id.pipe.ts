import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

const OBJECT_ID = /^[a-f0-9]{24}$/i;

/** Custom pipe: a route id must be a 24-character hex MongoDB ObjectId, otherwise 400 (never a 500). */
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    const id = String(value ?? '').trim();
    if (!OBJECT_ID.test(id)) throw new BadRequestException(`"${value}" is not a valid poll id`);
    return id.toLowerCase();
  }
}
