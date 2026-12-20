import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Report, ReportDocument } from './report.schema';

type TimelogEntry = { userId: string; taskId: string; taskTitle: string; startedAt: string; durationSeconds: number | null };

@Injectable()
export class ReportsService {
  constructor(@InjectModel(Report.name) private readonly reports: Model<ReportDocument>) {}

  async generate(from: string, to: string, generatedBy: string, authorization?: string) {
    const start = new Date(from);
    const end = new Date(to);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      throw new BadRequestException('Invalid report date range');
    }
    const timelogsUrl = process.env.TIMELOGS_URL || 'http://localhost:3021';
    let entries: TimelogEntry[];
    try {
      const response = await fetch(`${timelogsUrl}/timelogs?all=true&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {
        headers: {
          ...(authorization ? { Authorization: authorization } : {}),
          'X-Caller-Service': 'reports',
        },
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) throw new ServiceUnavailableException('Timelogs Service unavailable');
      entries = await response.json();
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException('Timelogs Service unavailable');
    }

    const byUser = new Map<string, number>();
    const byTask = new Map<string, { taskTitle: string; seconds: number }>();
    let totalSeconds = 0;
    for (const entry of entries) {
      const seconds = entry.durationSeconds ?? 0;
      totalSeconds += seconds;
      byUser.set(entry.userId, (byUser.get(entry.userId) || 0) + seconds);
      const task = byTask.get(entry.taskId) || { taskTitle: entry.taskTitle, seconds: 0 };
      task.seconds += seconds;
      byTask.set(entry.taskId, task);
    }
    const report = await this.reports.create({
      from: start,
      to: end,
      generatedBy,
      totalHours: Number((totalSeconds / 3600).toFixed(2)),
      byUser: [...byUser.entries()].map(([userId, seconds]) => ({ userId, hours: Number((seconds / 3600).toFixed(2)) })),
      byTask: [...byTask.entries()].map(([taskId, value]) => ({ taskId, taskTitle: value.taskTitle, hours: Number((value.seconds / 3600).toFixed(2)) })),
      createdAt: new Date(),
    });
    return report;
  }

  list() {
    return this.reports.find().sort({ createdAt: -1 }).exec();
  }

  async get(id: string) {
    const report = await this.reports.findById(id).exec();
    if (!report) throw new NotFoundException('Report not found');
    return report;
  }

  latest() {
    return this.reports.findOne().sort({ createdAt: -1 }).exec();
  }
}
