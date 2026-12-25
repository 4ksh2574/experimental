import { Capacitor } from '@capacitor/core';
import type {
  AuthSession,
  ProfileData,
  ProjectItem,
  ShowcaseData,
  SocialLink,
} from '../types';
import { localApi } from './localFallback';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '';

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'aksh-studio',
};

let useLocalMode = Capacitor.isNativePlatform() && !API_BASE;

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function handleJson<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('__NON_JSON_RESPONSE__');
  }
  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(payload.error || 'Request failed. Please try again.');
  }
  return payload;
}

async function withServerOrLocal<T>(
  remoteCall: () => Promise<T>,
  fallbackCall: () => Promise<T>,
): Promise<T> {
  if (useLocalMode) {
    return fallbackCall();
  }
  try {
    return await remoteCall();
  } catch (err) {
    const isNetworkOrStaticError =
      err instanceof TypeError ||
      (err instanceof Error && err.message === '__NON_JSON_RESPONSE__');
    if (isNetworkOrStaticError && !API_BASE) {
      useLocalMode = true;
      return fallbackCall();
    }
    throw err;
  }
}

export async function fetchShowcase(): Promise<ShowcaseData> {
  return withServerOrLocal(async () => {
    const res = await fetch(apiUrl('/api/showcase'), { credentials: 'include' });
    return handleJson<ShowcaseData>(res);
  }, () => localApi.fetchShowcase());
}

export async function fetchAuthSession(): Promise<AuthSession> {
  return withServerOrLocal(async () => {
    const res = await fetch(apiUrl('/api/auth/session'), { credentials: 'include' });
    return handleJson<AuthSession>(res);
  }, () => localApi.fetchAuthSession());
}

export async function setupAdminAccount(
  username: string,
  password: string,
): Promise<AuthSession> {
  return withServerOrLocal(async () => {
    const res = await fetch(apiUrl('/api/auth/setup'), {
      method: 'POST',
      credentials: 'include',
      headers: JSON_HEADERS,
      body: JSON.stringify({ username, password }),
    });
    return handleJson<AuthSession>(res);
  }, () => localApi.setupAdminAccount(username, password));
}

export async function loginAdmin(username: string, password: string): Promise<AuthSession> {
  return withServerOrLocal(async () => {
    const res = await fetch(apiUrl('/api/auth/login'), {
      method: 'POST',
      credentials: 'include',
      headers: JSON_HEADERS,
      body: JSON.stringify({ username, password }),
    });
    return handleJson<AuthSession>(res);
  }, () => localApi.loginAdmin(username, password));
}

export async function logoutAdmin(): Promise<AuthSession> {
  return withServerOrLocal(async () => {
    const res = await fetch(apiUrl('/api/auth/logout'), {
      method: 'POST',
      credentials: 'include',
      headers: JSON_HEADERS,
    });
    return handleJson<AuthSession>(res);
  }, () => localApi.logoutAdmin());
}

export async function saveProfile(profile: ProfileData): Promise<ShowcaseData> {
  return withServerOrLocal(async () => {
    const res = await fetch(apiUrl('/api/profile'), {
      method: 'PUT',
      credentials: 'include',
      headers: JSON_HEADERS,
      body: JSON.stringify(profile),
    });
    return handleJson<ShowcaseData>(res);
  }, () => localApi.saveProfile(profile));
}

export async function saveSocialLinks(links: SocialLink[]): Promise<ShowcaseData> {
  return withServerOrLocal(async () => {
    const res = await fetch(apiUrl('/api/social-links'), {
      method: 'PUT',
      credentials: 'include',
      headers: JSON_HEADERS,
      body: JSON.stringify({ links }),
    });
    return handleJson<ShowcaseData>(res);
  }, () => localApi.saveSocialLinks(links));
}

export type ProjectInput = Omit<ProjectItem, 'id' | 'sortOrder'>;

export async function createProject(project: ProjectInput): Promise<ShowcaseData> {
  return withServerOrLocal(async () => {
    const res = await fetch(apiUrl('/api/projects'), {
      method: 'POST',
      credentials: 'include',
      headers: JSON_HEADERS,
      body: JSON.stringify(project),
    });
    return handleJson<ShowcaseData>(res);
  }, () => localApi.createProject(project));
}

export async function updateProject(
  id: string,
  project: ProjectInput,
): Promise<ShowcaseData> {
  return withServerOrLocal(async () => {
    const res = await fetch(apiUrl(`/api/projects/${encodeURIComponent(id)}`), {
      method: 'PUT',
      credentials: 'include',
      headers: JSON_HEADERS,
      body: JSON.stringify(project),
    });
    return handleJson<ShowcaseData>(res);
  }, () => localApi.updateProject(id, project));
}

export async function deleteProject(id: string): Promise<ShowcaseData> {
  return withServerOrLocal(async () => {
    const res = await fetch(apiUrl(`/api/projects/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      credentials: 'include',
      headers: JSON_HEADERS,
    });
    return handleJson<ShowcaseData>(res);
  }, () => localApi.deleteProject(id));
}

export async function reorderProjects(orderedIds: string[]): Promise<ShowcaseData> {
  return withServerOrLocal(async () => {
    const res = await fetch(apiUrl('/api/projects/reorder'), {
      method: 'PUT',
      credentials: 'include',
      headers: JSON_HEADERS,
      body: JSON.stringify({ orderedIds }),
    });
    return handleJson<ShowcaseData>(res);
  }, () => localApi.reorderProjects(orderedIds));
}
