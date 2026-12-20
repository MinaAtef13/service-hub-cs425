import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { CreatePollDto } from './dto';

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

/**
 * Custom pipe for POST /polls, run after the global ValidationPipe:
 *  - trims the question and every option and collapses repeated spaces
 *  - rejects options that are empty after trimming
 *  - rejects duplicate options (case-insensitive), so every answer is distinct
 */
@Injectable()
export class NormalizePollPipe implements PipeTransform<CreatePollDto, CreatePollDto> {
  transform(dto: CreatePollDto): CreatePollDto {
    const question = tidy(dto.question);
    if (!question) throw new BadRequestException('question must not be blank');

    const options = dto.options.map(tidy);
    if (options.some((o) => !o)) throw new BadRequestException('options must not be blank');
    const seen = new Set<string>();
    for (const option of options) {
      const key = option.toLowerCase();
      if (seen.has(key)) throw new BadRequestException(`duplicate option "${option}"`);
      seen.add(key);
    }

    const projectId = dto.projectId?.trim() || undefined;
    return Object.assign(new CreatePollDto(), { question, options, projectId });
  }
}
