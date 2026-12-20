/**
 * Chat admins, hard-coded: they can mute and kick users in any channel.
 * They log in like everyone else through the Auth Service; only this list gives them the extra rights.
 */
export const CHAT_ADMIN_EMAILS: readonly string[] = ['max@msa.com'];

export function isChatAdmin(email?: string | null): boolean {
  return !!email && CHAT_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}
