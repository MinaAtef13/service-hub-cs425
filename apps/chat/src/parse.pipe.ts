import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { isValidObjectId } from 'mongoose';

/** Pipe: a channel id in the URL must be a MongoDB ObjectId, otherwise 400 (not a 500 from Mongoose). */
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isValidObjectId(value)) throw new BadRequestException(`"${value}" is not a valid channel id`);
    return value;
  }
}

/** Pipe: ?limit= becomes a whole number between 1 and max (default when missing). */
@Injectable()
export class ParseLimitPipe implements PipeTransform<string | undefined, number> {
  constructor(private readonly fallback = 50, private readonly max = 200) {}

  transform(value: string | undefined): number {
    if (value === undefined || value === '') return this.fallback;
    const limit = Number(value);
    if (!Number.isInteger(limit) || limit < 1 || limit > this.max) {
      throw new BadRequestException(`limit must be a whole number from 1 to ${this.max}`);
    }
    return limit;
  }
}

/**
 * Pipe for the long-poll cursor: ?after=<ISO date> becomes a Date.
 * Missing means "from now on" (only messages sent after the poll started).
 */
@Injectable()
export class ParseAfterDatePipe implements PipeTransform<string | undefined, Date> {
  transform(value: string | undefined): Date {
    if (value === undefined || value === '') return new Date();
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new BadRequestException('after must be an ISO date, e.g. 2026-12-20T10:00:00.000Z');
    return date;
  }
}
