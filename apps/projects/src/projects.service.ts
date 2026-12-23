import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateProjectDto, UpdateProjectDto } from './dto';
import { Project, ProjectDocument } from './project.schema';

@Injectable()
export class ProjectsService {
  constructor(@InjectModel(Project.name) private readonly projects: Model<ProjectDocument>) {}

  list(memberId?: string) {
    const filter = memberId ? { $or: [{ ownerId: memberId }, { members: memberId }] } : {};
    return this.projects.find(filter).sort({ createdAt: -1 }).exec();
  }

  async getById(id: string) {
    const project = await this.projects.findById(id).exec();
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async create(dto: CreateProjectDto, ownerId: string) {
    const members = Array.from(new Set([...(dto.members || []), ownerId]));
    return this.projects.create({ ...dto, ownerId, members, status: 'active' });
  }

  private async requireMember(id: string, userEmail: string) {
    const project = await this.getById(id);
    if (project.ownerId !== userEmail && !project.members.includes(userEmail)) {
      throw new ForbiddenException('Only the owner and the members can change this project');
    }
    return project;
  }

  async update(id: string, dto: UpdateProjectDto, userEmail: string) {
    await this.requireMember(id, userEmail);
    const project = await this.projects.findByIdAndUpdate(id, dto, { new: true, runValidators: true }).exec();
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async addMember(id: string, email: string, userEmail: string) {
    const project = await this.requireMember(id, userEmail);
    if (!project.members.includes(email)) {
      project.members.push(email);
      await project.save();
    }
    return project;
  }

  async stats() {
    const [total, active, archived] = await Promise.all([
      this.projects.countDocuments().exec(),
      this.projects.countDocuments({ status: 'active' }).exec(),
      this.projects.countDocuments({ status: 'archived' }).exec(),
    ]);
    return { total, active, archived, generatedAt: new Date().toISOString() };
  }
}
