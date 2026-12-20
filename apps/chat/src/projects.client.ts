import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

/**
 * Teammate integration: chat -> Projects Service (owner: houssenii).
 *
 * Contract:  GET {PROJECTS_URL}/projects/:projectId  ->  200 { _id, name, ... } | 404 | 400
 *  - 200          -> the channel is named after the project
 *  - 404 / 400    -> 400 "Project does not exist"
 *  - unreachable  -> 503 "Projects Service unavailable" (channels without a projectId keep working)
 */
@Injectable()
export class ProjectsClient {
  private readonly logger = new Logger(ProjectsClient.name);
  private readonly base = (process.env.PROJECTS_URL || 'http://localhost:3011').replace(/\/$/, '').replace(/\/projects$/, '');

  async getProjectName(projectId: string, authorization?: string): Promise<string> {
    let response: Response;
    try {
      response = await fetch(`${this.base}/projects/${encodeURIComponent(projectId)}`, {
        headers: { ...(authorization ? { authorization } : {}), 'X-Caller-Service': 'chat' },
        signal: AbortSignal.timeout(3000),
      });
    } catch (error) {
      this.logger.warn(`Projects Service unreachable: ${(error as Error).message}`);
      throw new ServiceUnavailableException('Projects Service unavailable');
    }

    if (response.status === 404 || response.status === 400) throw new BadRequestException('Project does not exist');
    if (!response.ok) {
      this.logger.warn(`Projects Service answered ${response.status}`);
      throw new ServiceUnavailableException('Projects Service unavailable');
    }
    const project = (await response.json().catch(() => ({}))) as { name?: string };
    if (!project.name) throw new ServiceUnavailableException('Projects Service returned a project without a name');
    return project.name;
  }
}
