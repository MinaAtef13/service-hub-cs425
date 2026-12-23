import { BadRequestException } from '@nestjs/common';

export const MAX_IMAGE_BYTES = 1_000_000;
const SIGNATURES: Record<string, string> = { png: '89504e47', jpeg: 'ffd8ff', gif: '47494638' };

/** Checks an uploaded picture: allowed type, first bytes that match that type, and size. */
export function checkImage(dataUrl: string) {
  const match = /^data:image\/(png|jpeg|gif);base64,([A-Za-z0-9+/]+=*)$/.exec(dataUrl);
  if (!match) throw new BadRequestException('Only PNG, JPEG or GIF pictures are allowed');
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.toString('hex', 0, 4).startsWith(SIGNATURES[match[1]])) throw new BadRequestException('The file content is not a valid picture');
  if (bytes.length > MAX_IMAGE_BYTES) throw new BadRequestException('The picture must be smaller than 1 MB');
}
