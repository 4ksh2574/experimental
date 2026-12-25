import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_SHOWCASE } from './src/data/defaultShowcase.ts';
import type {
  AuthSession,
  PaletteId,
  ProfileData,
  ProjectCategory,
  ProjectItem,
  ShowcaseData,
  SocialLink,
} from './src/types.ts';

interface StoredAdminAuth {
  username: string;
  salt: string;
  hash: string;
  claimedAt: string;
}

interface PersistedStore extends ShowcaseData {
  adminAuth: StoredAdminAuth | null;
}

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const SESSION_COOKIE = 'aksh_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const CSRF_HEADER_VALUE = 'aksh-studio';

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const DEFAULT_STORE: PersistedStore = {
  ...DEFAULT_SHOWCASE,
  updatedAt: new Date().toISOString(),
  adminAuth: null,
};

function ensureStoreFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    writeStore(DEFAULT_STORE);
  }
}

function readStore(): PersistedStore {
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedStore>;
    const projects = Array.isArray(parsed.projects) ? parsed.projects : DEFAULT_STORE.projects;
    const sortedProjects = [...projects]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item, index) => ({ ...item, sortOrder: index }));

    return {
      profile: { ...DEFAULT_STORE.profile, ...(parsed.profile ?? {}) },
      socialLinks: Array.isArray(parsed.socialLinks) ? parsed.socialLinks : DEFAULT_STORE.socialLinks,
      projects: sortedProjects,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : DEFAULT_STORE.updatedAt,
      adminAuth: parsed.adminAuth ?? null,
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

function writeStore(next: PersistedStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, `store.${crypto.randomBytes(6).toString('hex')}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function toPublicShowcase(store: PersistedStore): ShowcaseData {
  return {
    profile: store.profile,
    socialLinks: store.socialLinks,
    projects: [...store.projects].sort((a, b) => a.sortOrder - b.sortOrder),
    updatedAt: store.updatedAt,
  };
}

function isValidHref(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

function isValidImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/images/')) return !trimmed.includes('..');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyScrypt(password: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const password = process.env.ADMIN_PASSWORD?.trim();
  if (!password) return null;
  const username = process.env.ADMIN_USERNAME?.trim() || 'aksh';
  return { username, password };
}

function signSession(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      exp: Date.now() + SESSION_TTL_MS,
      nonce: crypto.randomBytes(8).toString('hex'),
    }),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): { username: string } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (!timingSafeEqualString(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: unknown;
      exp?: unknown;
    };
    if (typeof decoded.sub !== 'string' || typeof decoded.exp !== 'number') return null;
    if (Date.now() > decoded.exp) return null;
    return { username: decoded.sub };
  } catch {
    return null;
  }
}

function setSessionCookie(res: Response, token: string): void {
  const maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=None; Partitioned`,
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`,
  );
}

// Simple in-memory rate limiter for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();
function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 15) return false;
  entry.count += 1;
  return true;
}

function verifyCsrfOrigin(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const customHeader = req.get('x-requested-with');
  if (customHeader === CSRF_HEADER_VALUE) {
    next();
    return;
  }
  const origin = req.get('origin');
  const host = req.get('x-forwarded-host') || req.get('host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through to reject
    }
  }
  res.status(403).json({ error: 'Cross-origin request rejected.' });
}

interface AuthedRequest extends Request {
  adminUser?: string;
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const cookieToken = req.cookies?.[SESSION_COOKIE] as string | undefined;
  const session = verifySessionToken(cookieToken);
  if (!session) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  req.adminUser = session.username;
  next();
}

const paletteEnum: z.ZodType<PaletteId> = z.enum(['sage', 'ocean', 'sand', 'plum']);
const categoryEnum: z.ZodType<ProjectCategory> = z.enum(['Web Apps', 'Design', 'Projects']);
const accentToneEnum = z.enum(['primary', 'secondary', 'tertiary']);
const platformEnum = z.enum(['github', 'linkedin', 'x', 'dribbble', 'instagram', 'mail', 'globe']);

const credentialsSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

const profileSchema = z.object({
  name: z.string().trim().min(1).max(60),
  tagline: z.string().trim().min(1).max(160),
  location: z.string().trim().max(80),
  bio: z.string().trim().min(1).max(500),
  aboutHeading: z.string().trim().min(1).max(160),
  aboutBody: z.string().trim().min(1).max(1000),
  availability: z.string().trim().max(80),
  avatarUrl: z.string().trim().max(400).refine(isValidImageUrl, 'Invalid image URL.'),
  email: z.string().trim().max(120),
  defaultPalette: paletteEnum,
});

const socialLinkSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(40),
  platform: platformEnum,
  url: z.string().trim().min(1).max(400).refine(isValidHref, 'Use a valid https, http, or mailto link.'),
});

const socialLinksSchema = z.object({
  links: z.array(socialLinkSchema).max(12),
});

const projectPayloadSchema = z.object({
  title: z.string().trim().min(1).max(90),
  summary: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(2000),
  category: categoryEnum,
  tags: z.array(z.string().trim().min(1).max(32)).max(8),
  year: z.string().trim().min(2).max(12),
  liveUrl: z.string().trim().max(400).refine(isValidHref, 'Invalid live URL.'),
  githubUrl: z.string().trim().max(400).refine(isValidHref, 'Invalid GitHub URL.'),
  imageUrl: z.string().trim().max(400).refine(isValidImageUrl, 'Invalid image URL.'),
  accentTone: accentToneEnum.optional(),
  featured: z.boolean().optional(),
});

const reorderSchema = z.object({
  orderedIds: z.array(z.string().trim().min(1).max(80)).min(1).max(200),
});

async function createApp() {
  ensureStoreFile();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));
  app.use(cookieParser());

  // Basic security headers (avoid X-Frame-Options so AI Studio preview iframe works)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api', verifyCsrfOrigin);

  // Public showcase endpoint
  app.get('/api/showcase', (_req: Request, res: Response) => {
    const store = readStore();
    res.json(toPublicShowcase(store));
  });

  // Session inspection endpoint
  app.get('/api/auth/session', (req: Request, res: Response) => {
    const store = readStore();
    const envCreds = getEnvAdminCredentials();
    const cookieToken = req.cookies?.[SESSION_COOKIE] as string | undefined;
    const session = verifySessionToken(cookieToken);

    const payload: AuthSession = {
      authenticated: Boolean(session),
      username: session?.username ?? null,
      setupRequired: !envCreds && !store.adminAuth,
      envManaged: Boolean(envCreds),
    };
    res.json(payload);
  });

  // One-time admin claim setup when ADMIN_PASSWORD env var is not configured
  app.post('/api/auth/setup', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a minute.' });
      return;
    }

    const envCreds = getEnvAdminCredentials();
    const store = readStore();
    if (envCreds || store.adminAuth) {
      res.status(409).json({ error: 'Admin account is already configured.' });
      return;
    }

    const parsed = credentialsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid username and password.' });
      return;
    }

    const { username, password } = parsed.data;
    if (password.length < 4) {
      res.status(400).json({ error: 'Password must be at least 4 characters.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    store.adminAuth = {
      username,
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    };
    store.updatedAt = new Date().toISOString();
    writeStore(store);

    const token = signSession(username);
    setSessionCookie(res, token);
    res.status(201).json({
      authenticated: true,
      username,
      setupRequired: false,
      envManaged: false,
    } satisfies AuthSession);
  });

  // Admin sign-in
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a minute.' });
      return;
    }

    const parsed = credentialsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter both username and password.' });
      return;
    }

    const { username, password } = parsed.data;
    const envCreds = getEnvAdminCredentials();
    const store = readStore();

    if (envCreds) {
      const userOk = timingSafeEqualString(username, envCreds.username);
      const passOk = timingSafeEqualString(password, envCreds.password);
      if (!userOk || !passOk) {
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }
      const token = signSession(envCreds.username);
      setSessionCookie(res, token);
      res.json({
        authenticated: true,
        username: envCreds.username,
        setupRequired: false,
        envManaged: true,
      } satisfies AuthSession);
      return;
    }

    if (!store.adminAuth) {
      res.status(409).json({ error: 'Admin setup is required before signing in.' });
      return;
    }

    const userOk = timingSafeEqualString(username, store.adminAuth.username);
    const passOk = verifyScrypt(password, store.adminAuth.salt, store.adminAuth.hash);
    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const token = signSession(store.adminAuth.username);
    setSessionCookie(res, token);
    res.json({
      authenticated: true,
      username: store.adminAuth.username,
      setupRequired: false,
      envManaged: false,
    } satisfies AuthSession);
  });

  // Admin logout
  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    clearSessionCookie(res);
    const envCreds = getEnvAdminCredentials();
    const store = readStore();
    res.json({
      authenticated: false,
      username: null,
      setupRequired: !envCreds && !store.adminAuth,
      envManaged: Boolean(envCreds),
    } satisfies AuthSession);
  });

  // Update profile
  app.put('/api/profile', requireAdmin, (req: Request, res: Response) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please check your profile fields.' });
      return;
    }
    const store = readStore();
    store.profile = parsed.data as ProfileData;
    store.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json(toPublicShowcase(store));
  });

  // Update social links
  app.put('/api/social-links', requireAdmin, (req: Request, res: Response) => {
    const parsed = socialLinksSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter valid social link URLs.' });
      return;
    }
    const store = readStore();
    store.socialLinks = parsed.data.links as SocialLink[];
    store.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json(toPublicShowcase(store));
  });

  // Reorder projects (registered before /api/projects/:id)
  app.put('/api/projects/reorder', requireAdmin, (req: Request, res: Response) => {
    const parsed = reorderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reorder payload.' });
      return;
    }
    const store = readStore();
    const byId = new Map(store.projects.map((p) => [p.id, p]));
    const nextList: ProjectItem[] = [];
    const seen = new Set<string>();

    for (const id of parsed.data.orderedIds) {
      const found = byId.get(id);
      if (found && !seen.has(id)) {
        nextList.push(found);
        seen.add(id);
      }
    }
    // Preserve any projects missing from partial reorder request at the end
    for (const item of store.projects) {
      if (!seen.has(item.id)) {
        nextList.push(item);
      }
    }

    store.projects = nextList.map((item, idx) => ({ ...item, sortOrder: idx }));
    store.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json(toPublicShowcase(store));
  });

  // Create project
  app.post('/api/projects', requireAdmin, (req: Request, res: Response) => {
    const parsed = projectPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please check your project details and URLs.' });
      return;
    }
    const store = readStore();
    const newProject: ProjectItem = {
      id: `proj-${crypto.randomBytes(6).toString('hex')}`,
      title: parsed.data.title,
      summary: parsed.data.summary,
      description: parsed.data.description,
      category: parsed.data.category,
      tags: parsed.data.tags,
      year: parsed.data.year,
      liveUrl: parsed.data.liveUrl,
      githubUrl: parsed.data.githubUrl,
      imageUrl: parsed.data.imageUrl,
      accentTone: parsed.data.accentTone ?? 'primary',
      featured: Boolean(parsed.data.featured),
      sortOrder: 0,
    };
    store.projects = [
      newProject,
      ...store.projects.map((p, i) => ({ ...p, sortOrder: i + 1 })),
    ];
    store.updatedAt = new Date().toISOString();
    writeStore(store);
    res.status(201).json(toPublicShowcase(store));
  });

  // Update project
  app.put('/api/projects/:id', requireAdmin, (req: Request, res: Response) => {
    const projectId = String(req.params.id || '').trim();
    const parsed = projectPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please check your project details and URLs.' });
      return;
    }
    const store = readStore();
    const idx = store.projects.findIndex((p) => p.id === projectId);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const current = store.projects[idx];
    store.projects[idx] = {
      ...current,
      title: parsed.data.title,
      summary: parsed.data.summary,
      description: parsed.data.description,
      category: parsed.data.category,
      tags: parsed.data.tags,
      year: parsed.data.year,
      liveUrl: parsed.data.liveUrl,
      githubUrl: parsed.data.githubUrl,
      imageUrl: parsed.data.imageUrl,
      accentTone: parsed.data.accentTone ?? current.accentTone,
      featured: parsed.data.featured ?? current.featured,
    };
    store.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json(toPublicShowcase(store));
  });

  // Delete project
  app.delete('/api/projects/:id', requireAdmin, (req: Request, res: Response) => {
    const projectId = String(req.params.id || '').trim();
    const store = readStore();
    const nextProjects = store.projects.filter((p) => p.id !== projectId);
    if (nextProjects.length === store.projects.length) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    store.projects = nextProjects.map((p, idx) => ({ ...p, sortOrder: idx }));
    store.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json(toPublicShowcase(store));
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
