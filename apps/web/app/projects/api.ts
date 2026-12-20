'use client';

export type Project = {
  _id: string;
  name: string;
  description?: string;
  ownerId: string;
  members: string[];
  status: 'active' | 'archived';
  createdAt?: string;
};

export type Comment = {
  _id: string;
  projectId: string;
  projectName: string;
  authorId: string;
  body: string;
  createdAt?: string;
};

export function getToken(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem('accessToken') || '';
}

export function apiFetch(path: string, options: RequestInit = {}) {
  const base = process.env.NEXT_PUBLIC_GATEWAY_URL || '/api';
  const token = getToken();
  return fetch(`${base}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

export function sseUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_GATEWAY_URL || '/api';
  const token = getToken();
  const separator = path.includes('?') ? '&' : '?';
  return `${base}/comments${path.replace('/comments', '')}${token ? `${separator}access_token=${encodeURIComponent(token)}` : ''}`;
}
