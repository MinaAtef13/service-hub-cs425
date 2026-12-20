import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** Custom pipe: :pollId route params must be 24-character hex MongoDB ids, else 400. */
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    const id = String(value ?? '').trim().toLowerCase();
    if (!/^[a-f0-9]{24}$/.test(id)) throw new BadRequestException(`"${value}" is not a valid poll id`);
    return id;
  }
}
