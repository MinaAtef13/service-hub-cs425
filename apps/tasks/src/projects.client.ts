import { BadRequestException, Injectable, Logger } from '@nestjs/common';

/**
 * Integration with a teammate's service: the Projects Service (owner: houssenii).
 * Contract used:  GET {PROJECTS_URL}/projects/:id  ->  200 { _id, name, ... } | 404
 *
 * When a task is created with a projectId, the project must exist. If the
 * Projects Service is unreachable, the task is still saved with projectName null,
 * so one service being down does not take this one down too.
 */
@Injectable()
export class ProjectsClient {
  private readonly logger = new Logger(ProjectsClient.name);
  private readonly base = (process.env.PROJECTS_URL || 'http://localhost:3011').replace(/\/$/, '');

  async resolveProjectName(projectId: string, authorization?: string): Promise<string | null> {
    let response: Response;
    try {
      response = await fetch(`${this.base}/projects/${encodeURIComponent(projectId)}`, {
        headers: authorization ? { authorization } : {},
        signal: AbortSignal.timeout(3000),
      });
    } catch (error) {
      this.logger.warn(`Projects Service unreachable: ${(error as Error).message}`);
      return null;
    }
    if (response.status === 404 || response.status === 400) {
      throw new BadRequestException(`Project ${projectId} does not exist`);
    }
    if (!response.ok) return null;
    const project = (await response.json()) as { name?: string };
    return project.name ?? null;
  }
}
