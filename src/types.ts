export type ProjectCategory = 'Web Apps' | 'Design' | 'Projects';

export type PaletteId = 'sage' | 'ocean' | 'sand' | 'plum';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface ProfileData {
  name: string;
  tagline: string;
  location: string;
  bio: string;
  aboutHeading: string;
  aboutBody: string;
  availability: string;
  avatarUrl: string;
  email: string;
  defaultPalette: PaletteId;
}

export interface SocialLink {
  id: string;
  label: string;
  platform: 'github' | 'linkedin' | 'x' | 'dribbble' | 'instagram' | 'mail' | 'globe';
  url: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  summary: string;
  description: string;
  category: ProjectCategory;
  tags: string[];
  year: string;
  liveUrl: string;
  githubUrl: string;
  imageUrl: string;
  accentTone: 'primary' | 'secondary' | 'tertiary';
  featured: boolean;
  sortOrder: number;
}

export interface ShowcaseData {
  profile: ProfileData;
  socialLinks: SocialLink[];
  projects: ProjectItem[];
  updatedAt: string;
}

export interface AuthSession {
  authenticated: boolean;
  username: string | null;
  setupRequired: boolean;
  envManaged: boolean;
}
