/**
 * Registry of every backend microservice the API Gateway can route to.
 *
 * A request to   /api/<name>/<rest>
 * is forwarded to ${process.env[urlEnv] || localUrl}/<name>/<rest>
 *
 * Every service sets `app.setGlobalPrefix('<name>')` in its own main.ts, so the
 * gateway path and the service path always match.
 *
 * All 14 services of the team are pre-registered here, so nobody needs to edit
 * this file to make their service reachable. Do not change a port or name that
 * belongs to someone else.
 */
export interface ServiceEntry {
  name: string;
  urlEnv: string;
  localUrl: string;
  owner: string;
  public?: boolean;
}

export const SERVICES: ServiceEntry[] = [
  // Shared (team) component
  { name: 'auth', urlEnv: 'AUTH_URL', localUrl: 'http://localhost:3001', owner: 'team', public: true },

  // MinaAtef13 (team lead)
  { name: 'tasks', urlEnv: 'TASKS_URL', localUrl: 'http://localhost:3002', owner: 'MinaAtef13' },
  { name: 'notifications', urlEnv: 'NOTIFICATIONS_URL', localUrl: 'http://localhost:3003', owner: 'MinaAtef13' },

  // houssenii
  { name: 'projects', urlEnv: 'PROJECTS_URL', localUrl: 'http://localhost:3011', owner: 'houssenii' },
  { name: 'comments', urlEnv: 'COMMENTS_URL', localUrl: 'http://localhost:3012', owner: 'houssenii' },

  // thelinkedlist111
  { name: 'chat', urlEnv: 'CHAT_URL', localUrl: 'http://localhost:3013', owner: 'thelinkedlist111' },
  { name: 'presence', urlEnv: 'PRESENCE_URL', localUrl: 'http://localhost:3014', owner: 'thelinkedlist111' },

  // AlhussienA
  { name: 'documents', urlEnv: 'DOCUMENTS_URL', localUrl: 'http://localhost:3015', owner: 'AlhussienA' },
  { name: 'activity', urlEnv: 'ACTIVITY_URL', localUrl: 'http://localhost:3016', owner: 'AlhussienA' },

  // AhmedTH250105
  { name: 'meetings', urlEnv: 'MEETINGS_URL', localUrl: 'http://localhost:3017', owner: 'AhmedTH250105' },
  { name: 'webhooks', urlEnv: 'WEBHOOKS_URL', localUrl: 'http://localhost:3018', owner: 'AhmedTH250105' },

  // Youssefff25
  { name: 'polls', urlEnv: 'POLLS_URL', localUrl: 'http://localhost:3019', owner: 'Youssefff25' },
  { name: 'votes', urlEnv: 'VOTES_URL', localUrl: 'http://localhost:3020', owner: 'Youssefff25' },

  // Osama-khalil-240985
  { name: 'timelogs', urlEnv: 'TIMELOGS_URL', localUrl: 'http://localhost:3021', owner: 'Osama-khalil-240985' },
  { name: 'reports', urlEnv: 'REPORTS_URL', localUrl: 'http://localhost:3022', owner: 'Osama-khalil-240985' },

  // Added on the qa/missing-features branch
  { name: 'shop', urlEnv: 'SHOP_URL', localUrl: 'http://localhost:3023', owner: 'team' },
  { name: 'social', urlEnv: 'SOCIAL_URL', localUrl: 'http://localhost:3024', owner: 'team' },
];

export function findService(name: string): ServiceEntry | undefined {
  return SERVICES.find((s) => s.name === name);
}

export function serviceBaseUrl(entry: ServiceEntry): string {
  const configured = process.env[entry.urlEnv];
  const base = (configured && configured.trim()) || entry.localUrl;
  // Accept values with or without the trailing "/<name>" prefix.
  return base.replace(/\/$/, '').replace(new RegExp(`/${entry.name}$`), '');
}
