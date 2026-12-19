import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateTaskDto, TASK_STATUSES, UpdateTaskDto } from './dto';
import { ProjectsClient } from './projects.client';
import { Task, TaskDocument } from './task.schema';

@Injectable()
export class TasksService {
  constructor(
    @InjectModel(Task.name) private readonly tasks: Model<TaskDocument>,
    private readonly projects: ProjectsClient,
  ) {}

  list(filter: { projectId?: string; ownerId?: string } = {}) {
    const query: Record<string, string> = {};
    if (filter.projectId) query.projectId = filter.projectId;
    if (filter.ownerId) query.ownerId = filter.ownerId;
    return this.tasks.find(query).sort({ createdAt: -1 }).exec();
  }

  async get(id: string) {
    const task = await this.tasks.findById(id).exec();
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  async create(dto: CreateTaskDto, authorization?: string) {
    const projectName = dto.projectId ? await this.projects.resolveProjectName(dto.projectId, authorization) : null;
    return this.tasks.create({ ...dto, projectName });
  }

  async update(id: string, dto: UpdateTaskDto) {
    const task = await this.tasks.findByIdAndUpdate(id, dto, { new: true }).exec();
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  async stats() {
    const counts = await this.tasks.aggregate<{ _id: string; count: number }>([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
    const byStatus = Object.fromEntries(TASK_STATUSES.map((s) => [s, counts.find((c) => c._id === s)?.count ?? 0]));
    const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
    return { total, byStatus, generatedAt: new Date().toISOString() };
  }
}
