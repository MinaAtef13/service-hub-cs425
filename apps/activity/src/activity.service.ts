import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateActivityDto } from './dto';
import { ActivityEvent, ActivityRecord } from './activity.schema';

type TaskPayload = {
  _id: string;
  title: string;
  status: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
};

function isTaskPayload(value: unknown): value is TaskPayload {
  if (!value || typeof value !== 'object') return false;
  const task = value as Record<string, unknown>;
  return ['_id', 'title', 'status', 'ownerId', 'createdAt', 'updatedAt']
    .every((key) => typeof task[key] === 'string');
}

@Injectable()
export class ActivityService {
  private lastAutomaticSync = 0;

  constructor(@InjectModel(ActivityEvent.name) private readonly events: Model<ActivityRecord>) {}

  async list(since?: Date, authorization?: string) {
    this.scheduleTasksSync(authorization);
    const filter = since ? { createdAt: { $gt: since } } : {};
    return this.events.find(filter).sort({ createdAt: -1 }).limit(50).exec();
  }

  create(dto: CreateActivityDto) {
    return this.events.create({ ...dto, link: dto.link ?? null });
  }

  async stats() {
    const grouped = await this.events.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]);
    const byType = Object.fromEntries(grouped.map(({ _id, count }) => [_id, count]));
    const total = grouped.reduce((sum, item) => sum + item.count, 0);
    return { total, byType, generatedAt: new Date().toISOString() };
  }

  async syncTasks(authorization?: string) {
    const baseUrl = (process.env.TASKS_URL || 'http://localhost:3002').replace(/\/+$/, '');
    try {
      const response = await fetch(`${baseUrl}/tasks`, {
        headers: {
          'X-Caller-Service': 'activity',
          ...(authorization ? { Authorization: authorization } : {}),
        },
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) {
        console.error(`Tasks Service sync failed: HTTP ${response.status}`);
        return { imported: 0, unavailable: true };
      }

      const payload: unknown = await response.json();
      if (!Array.isArray(payload)) {
        console.error('Tasks Service sync returned a non-array response');
        return { imported: 0, unavailable: true };
      }

      const tasks = payload.filter(isTaskPayload);
      if (tasks.length !== payload.length) console.error('Tasks Service sync skipped invalid task records');
      let imported = 0;
      for (const task of tasks) {
        const externalId = `task:${task._id}:${task.updatedAt}`;
        const event = {
          type: `task.${task.createdAt === task.updatedAt ? 'created' : 'updated'}`,
          actorId: task.ownerId,
          summary: `${task.title} is now ${task.status}`,
          link: '/tasks/live',
          externalId,
          createdAt: new Date(task.updatedAt),
        };
        const result = await this.events.updateOne(
          { externalId },
          { $setOnInsert: event },
          { upsert: true, timestamps: false },
        ).exec();
        imported += result.upsertedCount;
      }
      return { imported, unavailable: false };
    } catch (error) {
      console.error('Could not sync tasks from Tasks Service', error);
      return { imported: 0, unavailable: true };
    }
  }

  private scheduleTasksSync(authorization?: string) {
    const now = Date.now();
    if (now - this.lastAutomaticSync < 30_000) return;
    this.lastAutomaticSync = now;
    void this.syncTasks(authorization);
  }
}
