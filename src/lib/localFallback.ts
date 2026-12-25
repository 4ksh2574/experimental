import { DEFAULT_SHOWCASE } from '../data/defaultShowcase';
import type {
  AuthSession,
  ProfileData,
  ProjectItem,
  ShowcaseData,
  SocialLink,
} from '../types';

const STORAGE_KEY = 'aksh_apk_showcase_v1';
const AUTH_RECORD_KEY = 'aksh_apk_admin_record_v1';
const AUTH_SESSION_KEY = 'aksh_apk_admin_session_v1';

interface LocalAdminRecord {
  username: string;
  salt: string;
  hash: string;
}

function cloneDefault(): ShowcaseData {
  return JSON.parse(JSON.stringify(DEFAULT_SHOWCASE)) as ShowcaseData;
}

function readShowcase(): ShowcaseData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = cloneDefault();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<ShowcaseData>;
    const projects = Array.isArray(parsed.projects)
      ? [...parsed.projects]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((item, idx) => ({ ...item, sortOrder: idx }))
      : cloneDefault().projects;
    return {
      profile: { ...DEFAULT_SHOWCASE.profile, ...(parsed.profile ?? {}) },
      socialLinks: Array.isArray(parsed.socialLinks)
        ? parsed.socialLinks
        : DEFAULT_SHOWCASE.socialLinks,
      projects,
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return cloneDefault();
  }
}

function writeShowcase(next: ShowcaseData): ShowcaseData {
  const updated: ShowcaseData = {
    ...next,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore quota errors
  }
  return updated;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function pbkdf2Hex(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const saltBytes = new Uint8Array(
    saltHex.match(/.{1,2}/g)?.map((byte) => parseInt(byte, 16)) ?? [],
  );
  const bits = await window.crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

function readAdminRecord(): LocalAdminRecord | null {
  try {
    const raw = window.localStorage.getItem(AUTH_RECORD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalAdminRecord>;
    if (
      typeof parsed.username === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string'
    ) {
      return parsed as LocalAdminRecord;
    }
    return null;
  } catch {
    return null;
  }
}

function getActiveUsername(): string | null {
  try {
    const val = window.localStorage.getItem(AUTH_SESSION_KEY);
    return val && val.trim() ? val : null;
  } catch {
    return null;
  }
}

export const localApi = {
  async fetchShowcase(): Promise<ShowcaseData> {
    return readShowcase();
  },

  async fetchAuthSession(): Promise<AuthSession> {
    const record = readAdminRecord();
    const active = record ? getActiveUsername() : null;
    return {
      authenticated: Boolean(active && record && active === record.username),
      username: active && record && active === record.username ? active : null,
      setupRequired: !record,
      envManaged: false,
    };
  },

  async setupAdminAccount(username: string, password: string): Promise<AuthSession> {
    if (readAdminRecord()) {
      throw new Error('Admin account is already configured.');
    }
    const cleanUser = username.trim();
    if (!cleanUser || password.length < 4) {
      throw new Error('Enter a username and a password of at least 4 characters.');
    }
    const salt = bytesToHex(window.crypto.getRandomValues(new Uint8Array(16)));
    const hash = await pbkdf2Hex(password, salt);
    window.localStorage.setItem(
      AUTH_RECORD_KEY,
      JSON.stringify({ username: cleanUser, salt, hash } satisfies LocalAdminRecord),
    );
    window.localStorage.setItem(AUTH_SESSION_KEY, cleanUser);
    return {
      authenticated: true,
      username: cleanUser,
      setupRequired: false,
      envManaged: false,
    };
  },

  async loginAdmin(username: string, password: string): Promise<AuthSession> {
    const record = readAdminRecord();
    if (!record) {
      throw new Error('Admin setup is required before signing in.');
    }
    const cleanUser = username.trim();
    const candidateHash = await pbkdf2Hex(password, record.salt);
    if (cleanUser !== record.username || candidateHash !== record.hash) {
      throw new Error('Invalid username or password.');
    }
    window.localStorage.setItem(AUTH_SESSION_KEY, record.username);
    return {
      authenticated: true,
      username: record.username,
      setupRequired: false,
      envManaged: false,
    };
  },

  async logoutAdmin(): Promise<AuthSession> {
    try {
      window.localStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // ignore
    }
    return {
      authenticated: false,
      username: null,
      setupRequired: !readAdminRecord(),
      envManaged: false,
    };
  },

  async saveProfile(profile: ProfileData): Promise<ShowcaseData> {
    const current = readShowcase();
    return writeShowcase({ ...current, profile });
  },

  async saveSocialLinks(links: SocialLink[]): Promise<ShowcaseData> {
    const current = readShowcase();
    return writeShowcase({ ...current, socialLinks: links });
  },

  async createProject(project: Omit<ProjectItem, 'id' | 'sortOrder'>): Promise<ShowcaseData> {
    const current = readShowcase();
    const created: ProjectItem = {
      ...project,
      id: `proj-${Date.now().toString(36)}`,
      sortOrder: 0,
    };
    const nextProjects = [
      created,
      ...current.projects.map((p, idx) => ({ ...p, sortOrder: idx + 1 })),
    ];
    return writeShowcase({ ...current, projects: nextProjects });
  },

  async updateProject(
    id: string,
    project: Omit<ProjectItem, 'id' | 'sortOrder'>,
  ): Promise<ShowcaseData> {
    const current = readShowcase();
    const nextProjects = current.projects.map((item) =>
      item.id === id ? { ...item, ...project } : item,
    );
    return writeShowcase({ ...current, projects: nextProjects });
  },

  async deleteProject(id: string): Promise<ShowcaseData> {
    const current = readShowcase();
    const nextProjects = current.projects
      .filter((item) => item.id !== id)
      .map((item, idx) => ({ ...item, sortOrder: idx }));
    return writeShowcase({ ...current, projects: nextProjects });
  },

  async reorderProjects(orderedIds: string[]): Promise<ShowcaseData> {
    const current = readShowcase();
    const byId = new Map(current.projects.map((p) => [p.id, p]));
    const next: ProjectItem[] = [];
    const seen = new Set<string>();
    for (const id of orderedIds) {
      const found = byId.get(id);
      if (found && !seen.has(id)) {
        next.push(found);
        seen.add(id);
      }
    }
    for (const item of current.projects) {
      if (!seen.has(item.id)) next.push(item);
    }
    return writeShowcase({
      ...current,
      projects: next.map((item, idx) => ({ ...item, sortOrder: idx })),
    });
  },
};
