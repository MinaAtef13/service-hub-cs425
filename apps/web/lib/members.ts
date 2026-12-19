/**
 * Team members and the frontend area each one owns.
 * Every member owns the folder apps/web/app/<area>/ and builds four pages there:
 *   /<area>          SSG
 *   /<area>/live     CSR (+ the member's real-time feature)
 *   /<area>/board    SSR
 *   /<area>/stats    ISR
 * This list is pre-filled for the whole team; nobody needs to edit it.
 */
export interface Member {
  github: string;
  area: string;
  title: string;
  services: string[];
  realtime: string;
}

export const MEMBERS: Member[] = [
  { github: 'MinaAtef13', area: 'tasks', title: 'Tasks & Notifications', services: ['tasks', 'notifications'], realtime: 'WebSockets: live task board' },
  { github: 'houssenii', area: 'projects', title: 'Projects & Comments', services: ['projects', 'comments'], realtime: 'SSE: live comment stream' },
  { github: 'thelinkedlist111', area: 'chat', title: 'Chat & Presence', services: ['chat', 'presence'], realtime: 'Long polling: chat messages' },
  { github: 'AlhussienA', area: 'documents', title: 'Documents & Activity', services: ['documents', 'activity'], realtime: 'Short polling: activity feed' },
  { github: 'AhmedTH250105', area: 'meetings', title: 'Meetings & Webhooks', services: ['meetings', 'webhooks'], realtime: 'Webhooks: meeting events' },
  { github: 'Youssefff25', area: 'polls', title: 'Polls & Votes', services: ['polls', 'votes'], realtime: 'SSE: live poll results' },
  { github: 'Osama-khalil-240985', area: 'timelogs', title: 'Time Tracking & Reports', services: ['timelogs', 'reports'], realtime: 'Short polling: who is working now' },
];
