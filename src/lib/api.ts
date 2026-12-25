import type {
  AuthSession,
  ProfileData,
  ProjectItem,
  ShowcaseData,
  SocialLink,
} from '../types';

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'aksh-studio',
};

async function handleJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(payload.error || 'Request failed. Please try again.');
  }
  return payload;
}

export async function fetchShowcase(): Promise<ShowcaseData> {
  const res = await fetch('/api/showcase', { credentials: 'include' });
  return handleJson<ShowcaseData>(res);
}

export async function fetchAuthSession(): Promise<AuthSession> {
  const res = await fetch('/api/auth/session', { credentials: 'include' });
  return handleJson<AuthSession>(res);
}

export async function setupAdminAccount(
  username: string,
  password: string,
): Promise<AuthSession> {
  const res = await fetch('/api/auth/setup', {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify({ username, password }),
  });
  return handleJson<AuthSession>(res);
}

export async function loginAdmin(username: string, password: string): Promise<AuthSession> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify({ username, password }),
  });
  return handleJson<AuthSession>(res);
}

export async function logoutAdmin(): Promise<AuthSession> {
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
  });
  return handleJson<AuthSession>(res);
}

export async function saveProfile(profile: ProfileData): Promise<ShowcaseData> {
  const res = await fetch('/api/profile', {
    method: 'PUT',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify(profile),
  });
  return handleJson<ShowcaseData>(res);
}

export async function saveSocialLinks(links: SocialLink[]): Promise<ShowcaseData> {
  const res = await fetch('/api/social-links', {
    method: 'PUT',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify({ links }),
  });
  return handleJson<ShowcaseData>(res);
}

export type ProjectInput = Omit<ProjectItem, 'id' | 'sortOrder'>;

export async function createProject(project: ProjectInput): Promise<ShowcaseData> {
  const res = await fetch('/api/projects', {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify(project),
  });
  return handleJson<ShowcaseData>(res);
}

export async function updateProject(
  id: string,
  project: ProjectInput,
): Promise<ShowcaseData> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify(project),
  });
  return handleJson<ShowcaseData>(res);
}

export async function deleteProject(id: string): Promise<ShowcaseData> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: JSON_HEADERS,
  });
  return handleJson<ShowcaseData>(res);
}

export async function reorderProjects(orderedIds: string[]): Promise<ShowcaseData> {
  const res = await fetch('/api/projects/reorder', {
    method: 'PUT',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify({ orderedIds }),
  });
  return handleJson<ShowcaseData>(res);
}
