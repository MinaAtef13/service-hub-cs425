import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { isEmail } from 'class-validator';

/**
 * Pipe: normalises the :email route parameter (URL-decoded, trimmed, lower-case)
 * and rejects anything that is not an email address with a 400.
 */
@Injectable()
export class ParseEmailPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    const email = decodeURIComponent(String(value ?? '')).trim().toLowerCase();
    if (!isEmail(email)) throw new BadRequestException(`"${value}" is not a valid email address`);
    return email;
  }
}
