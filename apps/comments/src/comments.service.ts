import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Subject } from 'rxjs';
import { CreateCommentDto } from './dto';
import { Comment, CommentDocument } from './comment.schema';

export type CommentEvent = { data: unknown; type: string };

@Injectable()
export class CommentsService {
  private readonly logger = new Logger(CommentsService.name);
  readonly commentEvents = new Subject<CommentEvent>();

  constructor(@InjectModel(Comment.name) private readonly comments: Model<CommentDocument>) {}

  list(projectId: string) {
    if (!projectId) throw new BadRequestException('projectId is required');
    if (!Types.ObjectId.isValid(projectId)) throw new BadRequestException('Invalid project id');
    return this.comments.find({ projectId }).sort({ createdAt: 1 }).exec();
  }

  async create(dto: CreateCommentDto, authorId: string, authorization: string) {
    if (!Types.ObjectId.isValid(dto.projectId)) throw new BadRequestException('Invalid project id');
    const projectBase = (process.env.PROJECTS_URL || 'http://localhost:3011').replace(/\/$/, '');
    let project: { _id: string; name: string; ownerId: string };
    try {
      const response = await fetch(`${projectBase}/projects/${dto.projectId}`, {
        headers: { authorization, 'X-Caller-Service': 'comments' },
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) {
        if (response.status === 404) throw new NotFoundException('Project not found');
        throw new BadRequestException('Unable to verify project');
      }
      project = await response.json();
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new BadRequestException('Projects service is unavailable');
    }

    const comment = await this.comments.create({ projectId: dto.projectId, projectName: project.name, authorId, body: dto.body });
    this.commentEvents.next({ type: 'comment.created', data: comment });

    if (authorId !== project.ownerId) {
      const notificationsBase = (process.env.NOTIFICATIONS_URL || 'http://localhost:3003').replace(/\/$/, '');
      try {
        const response = await fetch(`${notificationsBase}/notifications`, {
          method: 'POST',
          headers: { authorization, 'X-Caller-Service': 'comments', 'content-type': 'application/json' },
          body: JSON.stringify({
            recipientId: project.ownerId,
            message: `${authorId} commented on ${project.name}`,
            source: 'comments',
            link: `/projects/live?projectId=${dto.projectId}`,
          }),
          signal: AbortSignal.timeout(3000),
        });
        if (!response.ok) this.logger.warn(`Notification failed with HTTP ${response.status}`);
      } catch (error) {
        this.logger.warn(`Notifications service unavailable: ${error instanceof Error ? error.message : 'unknown error'}`);
      }
    }
    return comment;
  }

  async delete(id: string, userId: string) {
    if (!Types.ObjectId.isValid(id)) throw new BadRequestException('Invalid comment id');
    const comment = await this.comments.findById(id).exec();
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.authorId !== userId) throw new ForbiddenException('You can only delete your own comments');
    await this.comments.deleteOne({ _id: id }).exec();
    return { deleted: true };
  }

  async stats() {
    const rows = await this.comments.aggregate([
      { $group: { _id: '$projectId', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    return {
      total: rows.reduce((sum, row) => sum + row.count, 0),
      projects: rows.map((row) => ({ projectId: row._id, count: row.count })),
      generatedAt: new Date().toISOString(),
    };
  }

  async pollSince(projectId: string, since: Date) {
    return this.comments.find({ projectId, createdAt: { $gt: since } }).sort({ createdAt: 1 }).exec();
  }
}
