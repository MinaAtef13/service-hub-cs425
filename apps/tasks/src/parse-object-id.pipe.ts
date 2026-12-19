import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { isValidObjectId } from 'mongoose';

/** Pipe: rejects route ids that are not valid MongoDB ObjectIds with a 400 instead of a 500. */
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isValidObjectId(value)) throw new BadRequestException(`"${value}" is not a valid id`);
    return value;
  }
}
