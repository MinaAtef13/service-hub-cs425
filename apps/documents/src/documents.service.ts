import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateDocumentDto, UpdateDocumentDto } from './dto';
import { DocumentEntity, DocumentRecord } from './document.schema';

@Injectable()
export class DocumentsService {
  constructor(@InjectModel(DocumentEntity.name) private readonly documents: Model<DocumentRecord>) {}

  list(projectId?: string) {
    const filter = projectId ? { projectId } : {};
    return this.documents.find(filter).select('-content').sort({ updatedAt: -1 }).exec();
  }

  async get(id: string) {
    const document = await this.documents.findById(id).exec();
    if (!document) throw new NotFoundException('Document not found');
    return document;
  }

  async create(dto: CreateDocumentDto, authorId: string, authorization?: string) {
    const document = await this.documents.create({ ...dto, projectName: null, authorId, version: 1 });
    await this.recordActivity('document.created', authorId, `${document.title} was created`, authorization);
    return document;
  }

  async update(id: string, dto: UpdateDocumentDto, actorId: string, authorization?: string) {
    if (dto.title === undefined && dto.content === undefined) {
      throw new BadRequestException('Provide a title or content to update');
    }
    const { version, ...changes } = dto;
    // The version is part of the query, so two people who save at the same moment cannot both succeed.
    const document = await this.documents
      .findOneAndUpdate({ _id: id, version }, { $set: changes, $inc: { version: 1 } }, { new: true, runValidators: true })
      .exec();
    if (!document) {
      await this.get(id);
      throw new ConflictException('Somebody changed this document. Open it again before you save.');
    }
    await this.recordActivity('document.updated', actorId, `${document.title} was updated to version ${document.version}`, authorization);
    return document;
  }

  async remove(id: string, requesterId: string, authorization?: string) {
    const document = await this.documents.findById(id).exec();
    if (!document) throw new NotFoundException('Document not found');
    if (document.authorId !== requesterId) throw new ForbiddenException('Only the author can delete this document');
    await document.deleteOne();
    await this.recordActivity('document.deleted', requesterId, `${document.title} was deleted`, authorization);
    return { deleted: true, id };
  }

  async stats() {
    const total = await this.documents.countDocuments().exec();
    return { total, generatedAt: new Date().toISOString() };
  }

  private async recordActivity(type: string, actorId: string, summary: string, authorization?: string) {
    const baseUrl = (process.env.ACTIVITY_URL || 'http://localhost:3016').replace(/\/+$/, '');
    try {
      const response = await fetch(`${baseUrl}/activity`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Caller-Service': 'documents',
          ...(authorization ? { Authorization: authorization } : {}),
        },
        body: JSON.stringify({ type, actorId, summary, link: '/documents/board' }),
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) console.error(`Activity Service rejected ${type}: HTTP ${response.status}`);
    } catch (error) {
      console.error(`Could not record ${type} in Activity Service`, error);
    }
  }
}
