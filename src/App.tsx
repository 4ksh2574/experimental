import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  ArrowUpRight,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Pencil,
  Plus,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type {
  AuthSession,
  PaletteId,
  ProfileData,
  ProjectCategory,
  ProjectItem,
  ShowcaseData,
  SocialLink,
  ThemeMode,
} from './types';
import {
  createProject,
  deleteProject,
  fetchAuthSession,
  fetchShowcase,
  logoutAdmin,
  reorderProjects,
  saveProfile,
  saveSocialLinks,
  updateProject,
} from './lib/api';
import type { ProjectInput } from './lib/api';
import { sanitizeHref } from './lib/url';
import { RippleButton, RippleLink } from './components/RippleButton';
import { SocialPlatformIcon } from './components/SocialIcon';
import { ProjectCard } from './components/ProjectCard';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { AdminAuthModal } from './components/AdminAuthModal';
import { ProjectEditorModal } from './components/ProjectEditorModal';
import { SocialLinksModal } from './components/SocialLinksModal';
import { AdminFloatingBar } from './components/AdminFloatingBar';
import { InlineText } from './components/InlineText';

type FilterCategory = 'All' | ProjectCategory;

const FILTER_OPTIONS: FilterCategory[] = ['All', 'Web Apps', 'Design', 'Projects'];

const PALETTE_SWATCHES: Array<{ id: PaletteId; label: string; colorLight: string; colorDark: string }> = [
  { id: 'sage', label: 'Sage', colorLight: '#256444', colorDark: '#99d6b4' },
  { id: 'ocean', label: 'Ocean', colorLight: '#1a5c7e', colorDark: '#94cdf0' },
  { id: 'sand', label: 'Sand', colorLight: '#7c5222', colorDark: '#e8be8c' },
  { id: 'plum', label: 'Plum', colorLight: '#6b4363', colorDark: '#e0b7d6' },
];

const THEME_STORAGE_KEY = 'aksh_theme_mode';
const PALETTE_STORAGE_KEY = 'aksh_palette_id';

function readStoredThemeMode(): ThemeMode {
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore storage errors
  }
  return 'system';
}

function readStoredPalette(): PaletteId | null {
  try {
    const val = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    if (val === 'sage' || val === 'ocean' || val === 'sand' || val === 'plum') return val;
  } catch {
    // ignore storage errors
  }
  return null;
}

export default function App() {
  const [showcase, setShowcase] = useState<ShowcaseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [session, setSession] = useState<AuthSession>({
    authenticated: false,
    username: null,
    setupRequired: false,
    envManaged: false,
  });

  const [themeMode, setThemeMode] = useState<ThemeMode>(readStoredThemeMode);
  const [isDark, setIsDark] = useState(false);
  const [palette, setPalette] = useState<PaletteId>(readStoredPalette() ?? 'sage');

  const [activeCategory, setActiveCategory] = useState<FilterCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [linksModalOpen, setLinksModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectItem | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [toast, setToast] = useState<{ text: string; tone: 'default' | 'error' } | null>(null);

  const showToast = useCallback((text: string, tone: 'default' | 'error' = 'default') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  // Load initial showcase + session from server
  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [data, authState] = await Promise.all([fetchShowcase(), fetchAuthSession()]);
      setShowcase(data);
      setSession(authState);
      if (!readStoredPalette()) {
        setPalette(data.profile.defaultPalette || 'sage');
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load showcase.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  // Apply light/dark theme respecting system preference
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = themeMode === 'dark' || (themeMode === 'system' && media.matches);
      setIsDark(dark);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // ignore
    }
    const listener = () => {
      if (themeMode === 'system') apply();
    };
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [themeMode]);

  // Apply Material You dynamic seed palette & sync native Android status bar
  useEffect(() => {
    document.documentElement.setAttribute('data-palette', palette);
    try {
      window.localStorage.setItem(PALETTE_STORAGE_KEY, palette);
    } catch {
      // ignore
    }
    if (Capacitor.isNativePlatform()) {
      const surfaceByPalette: Record<PaletteId, { light: string; dark: string }> = {
        sage: { light: '#f7f9f5', dark: '#101411' },
        ocean: { light: '#f5f8fa', dark: '#0f1417' },
        sand: { light: '#faf7f2', dark: '#15120f' },
        plum: { light: '#f9f6f8', dark: '#141013' },
      };
      const bg = isDark ? surfaceByPalette[palette].dark : surfaceByPalette[palette].light;
      void StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
      void StatusBar.setBackgroundColor({ color: bg }).catch(() => {});
    }
  }, [palette, isDark]);

  // Dismiss native splash screen once initial data is ready
  useEffect(() => {
    if (!loading && Capacitor.isNativePlatform()) {
      void SplashScreen.hide({ fadeOutDuration: 220 }).catch(() => {});
    }
  }, [loading]);

  // Sensors for 2D grid drag-and-drop sorting (pointer, touch, and keyboard)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const isAdmin = session.authenticated;
  const isUnfiltered = activeCategory === 'All' && searchQuery.trim() === '';
  const canDragReorder = isAdmin && isUnfiltered;

  const filteredProjects = useMemo(() => {
    const list = showcase?.projects ?? [];
    const query = searchQuery.trim().toLowerCase();
    return list.filter((project) => {
      const matchesCategory = activeCategory === 'All' || project.category === activeCategory;
      if (!matchesCategory) return false;
      if (!query) return true;
      return (
        project.title.toLowerCase().includes(query) ||
        project.summary.toLowerCase().includes(query) ||
        project.description.toLowerCase().includes(query) ||
        project.category.toLowerCase().includes(query) ||
        project.tags.some((t) => t.toLowerCase().includes(query))
      );
    });
  }, [showcase?.projects, activeCategory, searchQuery]);

  const handleProfilePatch = async (patch: Partial<ProfileData>) => {
    if (!showcase) return;
    const updatedProfile: ProfileData = { ...showcase.profile, ...patch };
    try {
      const next = await saveProfile(updatedProfile);
      setShowcase(next);
      showToast('Profile saved');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile', 'error');
      throw err;
    }
  };

  const handlePaletteSelect = (nextPalette: PaletteId) => {
    setPalette(nextPalette);
    if (isAdmin && showcase) {
      void saveProfile({ ...showcase.profile, defaultPalette: nextPalette })
        .then((next) => {
          setShowcase(next);
          showToast('Default palette updated');
        })
        .catch(() => {
          // keep local visual change even if save fails
        });
    }
  };

  const handleSaveSocialLinks = async (links: SocialLink[]) => {
    const next = await saveSocialLinks(links);
    setShowcase(next);
    showToast('Social links updated');
  };

  const handleSaveProject = async (data: ProjectInput, existingId: string | null) => {
    const next = existingId
      ? await updateProject(existingId, data)
      : await createProject(data);
    setShowcase(next);
    showToast(existingId ? 'Project updated' : 'Project added');
  };

  const handleInlineProjectSave = async (
    project: ProjectItem,
    patch: { title: string; summary: string },
  ) => {
    try {
      const next = await updateProject(project.id, {
        title: patch.title,
        summary: patch.summary,
        description: project.description,
        category: project.category,
        tags: project.tags,
        year: project.year,
        liveUrl: project.liveUrl,
        githubUrl: project.githubUrl,
        imageUrl: project.imageUrl,
        accentTone: project.accentTone,
        featured: project.featured,
      });
      setShowcase(next);
      showToast('Card updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update card', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const next = await deleteProject(deleteTarget.id);
      setShowcase(next);
      setDeleteTarget(null);
      if (selectedProject?.id === deleteTarget.id) setSelectedProject(null);
      showToast('Project removed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete project', 'error');
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    if (!showcase || !canDragReorder) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = showcase.projects.findIndex((p) => p.id === active.id);
    const newIndex = showcase.projects.findIndex((p) => p.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(showcase.projects, oldIndex, newIndex).map((p, idx) => ({
      ...p,
      sortOrder: idx,
    }));
    const previous = showcase.projects;

    // Optimistic reorder for silky feedback
    setShowcase({ ...showcase, projects: reordered });
    try {
      const saved = await reorderProjects(reordered.map((p) => p.id));
      setShowcase(saved);
      showToast('Order saved');
    } catch (err) {
      setShowcase({ ...showcase, projects: previous });
      showToast(err instanceof Error ? err.message : 'Could not save order', 'error');
    }
  };

  const handleLogout = async () => {
    try {
      const next = await logoutAdmin();
      setSession(next);
      showToast('Signed out of admin');
    } catch {
      showToast('Could not sign out cleanly', 'error');
    }
  };

  const profile = showcase?.profile;
  const socialLinks = showcase?.socialLinks ?? [];
  const totalProjects = showcase?.projects.length ?? 0;
  const uniqueCategories = useMemo(
    () => new Set((showcase?.projects ?? []).map((p) => p.category)).size,
    [showcase?.projects],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="min-h-screen transition-colors duration-200"
        style={{ backgroundColor: 'var(--md-surface)', color: 'var(--md-on-surface)' }}
      >
        {/* Top Bar Contract: exactly 3 clean zones separated by gap-8 */}
        <header
          className="sticky top-0 z-30 border-b backdrop-blur-xl transition-colors"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--md-surface) 84%, transparent)',
            borderColor: 'var(--md-outline-variant)',
          }}
        >
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
            {/* Zone 1: Single-line brand wordmark */}
            <a
              href="#top"
              className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0"
              style={{ color: 'var(--md-on-surface)' }}
            >
              {profile?.name || 'Aksh'}
            </a>

            {/* Zone 2: Concise single-line navigation links */}
            <nav
              className="hidden md:flex items-center gap-7 text-sm font-medium"
              style={{ color: 'var(--md-on-surface-variant)' }}
              aria-label="Primary"
            >
              <a
                href="#showcase"
                className="transition-colors hover:text-[var(--md-on-surface)] whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
              >
                Showcase
              </a>
              <a
                href="#about"
                className="transition-colors hover:text-[var(--md-on-surface)] whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
              >
                About
              </a>
              <a
                href="#connect"
                className="transition-colors hover:text-[var(--md-on-surface)] whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
              >
                Connect
              </a>
            </nav>

            {/* Zone 3: Single primary action pill */}
            <div className="flex items-center shrink-0">
              {isAdmin ? (
                <RippleButton
                  onClick={() => void handleLogout()}
                  className="h-10 rounded-full px-4 text-xs sm:text-sm font-semibold"
                  style={{
                    backgroundColor: 'var(--md-secondary-container)',
                    color: 'var(--md-on-secondary-container)',
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </RippleButton>
              ) : (
                <RippleButton
                  onClick={() => setAuthModalOpen(true)}
                  className="h-10 rounded-full px-4 text-xs sm:text-sm font-semibold"
                  style={{
                    backgroundColor: 'var(--md-primary-container)',
                    color: 'var(--md-on-primary-container)',
                  }}
                >
                  <Lock className="h-3.5 w-3.5" />
                  Admin Login
                </RippleButton>
              )}
            </div>
          </div>
        </header>

        <main id="top" className={`mx-auto max-w-6xl px-5 sm:px-8 ${isAdmin ? 'pb-28' : 'pb-16'}`}>
          {loading ? (
            <div className="py-16 space-y-12" aria-busy="true">
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
                <div className="lg:col-span-7 space-y-5">
                  <div
                    className="h-16 w-2/3 rounded-3xl animate-pulse"
                    style={{ backgroundColor: 'var(--md-surface-container)' }}
                  />
                  <div
                    className="h-7 w-full max-w-lg rounded-2xl animate-pulse"
                    style={{ backgroundColor: 'var(--md-surface-container)' }}
                  />
                  <div
                    className="h-12 w-3/4 rounded-full animate-pulse"
                    style={{ backgroundColor: 'var(--md-surface-container)' }}
                  />
                </div>
                <div
                  className="lg:col-span-5 aspect-square w-full max-w-sm lg:ml-auto rounded-[40px] animate-pulse"
                  style={{ backgroundColor: 'var(--md-surface-container)' }}
                />
              </div>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((key) => (
                  <div
                    key={key}
                    className="aspect-[4/4.3] rounded-[28px] animate-pulse"
                    style={{ backgroundColor: 'var(--md-surface-container)' }}
                  />
                ))}
              </div>
            </div>
          ) : loadError || !profile ? (
            <div
              className="my-20 rounded-[32px] p-10 text-center"
              style={{ backgroundColor: 'var(--md-surface-container-low)' }}
            >
              <h1 className="font-display text-2xl font-bold tracking-tight">
                Could not load showcase
              </h1>
              <p className="mt-2 text-sm" style={{ color: 'var(--md-on-surface-variant)' }}>
                {loadError || 'Something went wrong while fetching your projects.'}
              </p>
              <RippleButton
                onClick={() => void loadInitialData()}
                className="mt-6 h-11 rounded-full px-6 text-sm font-semibold"
                style={{
                  backgroundColor: 'var(--md-primary)',
                  color: 'var(--md-on-primary)',
                }}
              >
                Retry
              </RippleButton>
            </div>
          ) : (
            <>
              {/* Hero Split Section */}
              <section className="pt-12 pb-12 sm:pt-16 sm:pb-16">
                <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12 items-center">
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="lg:col-span-7"
                  >
                    <p
                      className="mb-3 text-sm font-medium"
                      style={{ color: 'var(--md-primary)' }}
                    >
                      {profile.location}
                      {profile.availability ? (
                        <>
                          <span className="mx-2 opacity-60" aria-hidden="true">
                            ·
                          </span>
                          <span>{profile.availability}</span>
                        </>
                      ) : null}
                    </p>

                    <InlineText
                      as="h1"
                      value={profile.name}
                      isAdmin={isAdmin}
                      ariaLabel="profile name"
                      maxLength={60}
                      onSave={(name) => handleProfilePatch({ name })}
                      className="font-display text-[clamp(2.75rem,6vw,4.5rem)] font-extrabold leading-[1.03] tracking-[-0.03em] balance"
                      inputClassName="font-display text-4xl font-bold"
                    />

                    <div className="mt-4">
                      <InlineText
                        as="p"
                        value={profile.tagline}
                        isAdmin={isAdmin}
                        ariaLabel="tagline"
                        maxLength={160}
                        onSave={(tagline) => handleProfilePatch({ tagline })}
                        className="font-display text-xl sm:text-2xl font-medium leading-snug tracking-tight balance max-w-2xl"
                        inputClassName="text-lg font-medium"
                      />
                    </div>

                    <div className="mt-4 max-w-xl">
                      <InlineText
                        as="p"
                        value={profile.bio}
                        isAdmin={isAdmin}
                        multiline
                        ariaLabel="bio"
                        maxLength={500}
                        onSave={(bio) => handleProfilePatch({ bio })}
                        className="text-[15px] sm:text-base leading-[1.68]"
                        inputClassName="text-sm leading-relaxed"
                      />
                    </div>

                    {/* Social Media Link Pills */}
                    <div className="mt-7 flex flex-wrap items-center gap-2.5">
                      {socialLinks.map((link) => {
                        const safeUrl = sanitizeHref(link.url);
                        if (!safeUrl) return null;
                        const isMail = safeUrl.startsWith('mailto:');
                        return (
                          <RippleLink
                            key={link.id}
                            href={safeUrl}
                            target={isMail ? undefined : '_blank'}
                            rel={isMail ? undefined : 'noopener noreferrer'}
                            className="inline-flex h-10 items-center rounded-full px-4 text-sm font-medium transition-transform hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                            style={{
                              backgroundColor: 'var(--md-surface-container)',
                              color: 'var(--md-on-surface)',
                            }}
                          >
                            <SocialPlatformIcon platform={link.platform} className="h-4 w-4" />
                            <span>{link.label}</span>
                          </RippleLink>
                        );
                      })}
                      {isAdmin && (
                        <RippleButton
                          onClick={() => setLinksModalOpen(true)}
                          className="h-10 rounded-full px-4 text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--md-secondary-container)',
                            color: 'var(--md-on-secondary-container)',
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit links
                        </RippleButton>
                      )}
                    </div>

                    {/* Compact Material You Dynamic Theme Bar */}
                    <div className="mt-8 flex flex-wrap items-center gap-3">
                      <div
                        className="inline-flex items-center gap-1.5 rounded-full p-1.5"
                        style={{ backgroundColor: 'var(--md-surface-container-low)' }}
                        role="group"
                        aria-label="Color palette"
                      >
                        {PALETTE_SWATCHES.map((swatch) => {
                          const active = palette === swatch.id;
                          return (
                            <button
                              key={swatch.id}
                              type="button"
                              onClick={() => handlePaletteSelect(swatch.id)}
                              title={`${swatch.label} palette`}
                              aria-label={`Switch to ${swatch.label} palette`}
                              aria-pressed={active}
                              className={`flex h-7 w-7 items-center justify-center rounded-full transition-transform ${
                                active ? 'scale-110 ring-2 ring-offset-2' : 'hover:scale-105'
                              }`}
                              style={{
                                backgroundColor: isDark ? swatch.colorDark : swatch.colorLight,
                                outlineColor: 'var(--md-on-surface)',
                                boxShadow: active ? '0 0 0 2px var(--md-surface)' : undefined,
                              }}
                            />
                          );
                        })}
                      </div>

                      <div
                        className="inline-flex items-center gap-0.5 rounded-full p-1"
                        style={{ backgroundColor: 'var(--md-surface-container-low)' }}
                        role="group"
                        aria-label="Theme brightness"
                      >
                        {(
                          [
                            { id: 'light', icon: Sun, label: 'Light theme' },
                            { id: 'system', icon: Monitor, label: 'Automatic theme' },
                            { id: 'dark', icon: Moon, label: 'Dark theme' },
                          ] as const
                        ).map((opt) => {
                          const Icon = opt.icon;
                          const active = themeMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setThemeMode(opt.id)}
                              aria-label={opt.label}
                              title={opt.label}
                              aria-pressed={active}
                              className="inline-flex h-8 w-9 items-center justify-center rounded-full transition-colors"
                              style={{
                                backgroundColor: active
                                  ? 'var(--md-primary-container)'
                                  : 'transparent',
                                color: active
                                  ? 'var(--md-on-primary-container)'
                                  : 'var(--md-on-surface-variant)',
                              }}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>

                  {/* Portrait Visual Anchor */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className="lg:col-span-5 flex lg:justify-end"
                  >
                    <div
                      className="w-full max-w-[360px] rounded-[40px] p-4"
                      style={{
                        backgroundColor: 'var(--md-surface-container-low)',
                        boxShadow: 'var(--md-shadow-soft)',
                      }}
                    >
                      <div
                        className="aspect-square overflow-hidden rounded-[28px]"
                        style={{ backgroundColor: 'var(--md-primary-container)' }}
                      >
                        {!avatarFailed && profile.avatarUrl ? (
                          <img
                            src={profile.avatarUrl}
                            alt={`Portrait of ${profile.name}`}
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarFailed(true)}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div
                            className="flex h-full w-full items-center justify-center font-display text-6xl font-bold"
                            style={{ color: 'var(--md-on-primary-container)' }}
                          >
                            {profile.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                </div>
              </section>

              {/* Showcase Section */}
              <section id="showcase" className="scroll-mt-24 pt-4">
                <div
                  className="mb-8 flex flex-col gap-5 border-t pt-12 lg:flex-row lg:items-end lg:justify-between"
                  style={{ borderColor: 'var(--md-outline-variant)' }}
                >
                  <div>
                    <h2
                      className="font-display text-3xl sm:text-4xl font-bold tracking-tight"
                      style={{ color: 'var(--md-on-surface)' }}
                    >
                      Selected Showcase
                    </h2>
                    <p
                      className="mt-1.5 text-sm"
                      style={{ color: 'var(--md-on-surface-variant)' }}
                    >
                      {isAdmin
                        ? isUnfiltered
                          ? 'Click any title or summary to edit inline, or drag cards to reorder.'
                          : 'Show all projects to drag and reorder.'
                        : `${filteredProjects.length} ${
                            filteredProjects.length === 1 ? 'creation' : 'creations'
                          } across web apps, design systems, and experiments.`}
                    </p>
                  </div>

                  {isAdmin && (
                    <RippleButton
                      onClick={() => {
                        setEditingProject(null);
                        setEditorOpen(true);
                      }}
                      className="h-11 self-start rounded-full px-5 text-sm font-semibold lg:self-auto"
                      style={{
                        backgroundColor: 'var(--md-primary)',
                        color: 'var(--md-on-primary)',
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      New project
                    </RippleButton>
                  )}
                </div>

                {/* Category Filter Pills + Search Bar */}
                <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="tablist"
                    aria-label="Filter projects by category"
                  >
                    {FILTER_OPTIONS.map((category) => {
                      const active = activeCategory === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setActiveCategory(category)}
                          className="relative h-10 rounded-full px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                          style={{
                            color: active
                              ? 'var(--md-on-primary-container)'
                              : 'var(--md-on-surface-variant)',
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="active-category-pill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-full"
                              style={{ backgroundColor: 'var(--md-primary-container)' }}
                            />
                          )}
                          <span className="relative z-10">{category}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative w-full md:max-w-xs">
                    <Search
                      className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2"
                      style={{ color: 'var(--md-on-surface-variant)' }}
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search projects..."
                      aria-label="Search projects"
                      className="h-11 w-full rounded-full pl-11 pr-10 text-sm transition-shadow"
                      style={{
                        backgroundColor: 'var(--md-surface-container)',
                        color: 'var(--md-on-surface)',
                      }}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full"
                        style={{ color: 'var(--md-on-surface-variant)' }}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Dynamic Project Grid */}
                {filteredProjects.length === 0 ? (
                  <div
                    className="rounded-[28px] px-6 py-16 text-center"
                    style={{ backgroundColor: 'var(--md-surface-container-low)' }}
                  >
                    <p className="font-display text-lg font-semibold">No matching projects</p>
                    <p
                      className="mt-1.5 text-sm"
                      style={{ color: 'var(--md-on-surface-variant)' }}
                    >
                      Try another search term or switch back to All projects.
                    </p>
                    <RippleButton
                      onClick={() => {
                        setActiveCategory('All');
                        setSearchQuery('');
                      }}
                      className="mt-5 h-10 rounded-full px-5 text-sm font-medium"
                      style={{
                        backgroundColor: 'var(--md-secondary-container)',
                        color: 'var(--md-on-secondary-container)',
                      }}
                    >
                      Reset filters
                    </RippleButton>
                  </div>
                ) : (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(e) => void handleDragEnd(e)}
                  >
                    <SortableContext
                      items={filteredProjects.map((p) => p.id)}
                      strategy={rectSortingStrategy}
                    >
                      <motion.div
                        layout
                        className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
                      >
                        <AnimatePresence mode="popLayout">
                          {filteredProjects.map((project, index) => (
                            <ProjectCard
                              key={project.id}
                              project={project}
                              index={index}
                              isAdmin={isAdmin}
                              canDrag={canDragReorder}
                              onOpen={setSelectedProject}
                              onEdit={(item) => {
                                setEditingProject(item);
                                setEditorOpen(true);
                              }}
                              onDelete={setDeleteTarget}
                              onInlineSave={handleInlineProjectSave}
                            />
                          ))}
                        </AnimatePresence>
                      </motion.div>
                    </SortableContext>
                  </DndContext>
                )}
              </section>

              {/* About Section */}
              <section id="about" className="scroll-mt-24 pt-20">
                <div
                  className="rounded-[36px] p-7 sm:p-11"
                  style={{
                    backgroundColor: 'var(--md-surface-container-low)',
                    boxShadow: 'var(--md-shadow-soft)',
                  }}
                >
                  <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                      <InlineText
                        as="h2"
                        value={profile.aboutHeading}
                        isAdmin={isAdmin}
                        ariaLabel="about heading"
                        maxLength={160}
                        onSave={(aboutHeading) => handleProfilePatch({ aboutHeading })}
                        className="font-display text-2xl sm:text-3xl font-bold leading-tight tracking-tight balance"
                        inputClassName="font-display text-xl font-bold"
                      />
                      <div className="mt-4 max-w-2xl">
                        <InlineText
                          as="p"
                          value={profile.aboutBody}
                          isAdmin={isAdmin}
                          multiline
                          ariaLabel="about description"
                          maxLength={1000}
                          onSave={(aboutBody) => handleProfilePatch({ aboutBody })}
                          className="text-[15px] sm:text-base leading-[1.72]"
                          inputClassName="text-sm leading-relaxed"
                        />
                      </div>
                    </div>

                    <div
                      className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-6 lg:border-l lg:pl-10"
                      style={{ borderColor: 'var(--md-outline-variant)' }}
                    >
                      <div>
                        <div className="font-display text-3xl font-bold tabular-nums">
                          {totalProjects}
                        </div>
                        <div
                          className="mt-1 text-xs font-medium"
                          style={{ color: 'var(--md-on-surface-variant)' }}
                        >
                          Published works
                        </div>
                      </div>
                      <div>
                        <div className="font-display text-3xl font-bold tabular-nums">
                          {uniqueCategories}
                        </div>
                        <div
                          className="mt-1 text-xs font-medium"
                          style={{ color: 'var(--md-on-surface-variant)' }}
                        >
                          Disciplines
                        </div>
                      </div>
                      <div className="col-span-2 sm:col-span-1 lg:col-span-2">
                        <div className="font-display text-lg font-bold">
                          <InlineText
                            as="span"
                            value={profile.location}
                            isAdmin={isAdmin}
                            ariaLabel="location"
                            maxLength={80}
                            onSave={(location) => handleProfilePatch({ location })}
                            className="font-display text-lg font-bold"
                            inputClassName="text-base"
                          />
                        </div>
                        <div
                          className="mt-1 text-xs font-medium"
                          style={{ color: 'var(--md-on-surface-variant)' }}
                        >
                          Based in
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Connect / Quiet Footer */}
              <footer
                id="connect"
                className="scroll-mt-24 mt-16 border-t pt-10 pb-6"
                style={{ borderColor: 'var(--md-outline-variant)' }}
              >
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-display text-lg font-bold tracking-tight">
                      Let’s build something thoughtful.
                    </p>
                    <p
                      className="mt-1 text-sm"
                      style={{ color: 'var(--md-on-surface-variant)' }}
                    >
                      © {new Date().getFullYear()} {profile.name}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {profile.email && sanitizeHref(`mailto:${profile.email}`) && (
                      <RippleLink
                        href={sanitizeHref(`mailto:${profile.email}`)}
                        className="inline-flex h-10 items-center rounded-full px-5 text-sm font-semibold"
                        style={{
                          backgroundColor: 'var(--md-primary-container)',
                          color: 'var(--md-on-primary-container)',
                        }}
                      >
                        {profile.email}
                        <ArrowUpRight className="h-4 w-4" />
                      </RippleLink>
                    )}
                    {socialLinks.slice(0, 3).map((link) => {
                      const safe = sanitizeHref(link.url);
                      if (!safe || safe.startsWith('mailto:')) return null;
                      return (
                        <RippleLink
                          key={link.id}
                          href={safe}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-10 items-center rounded-full px-4 text-sm font-medium"
                          style={{
                            backgroundColor: 'var(--md-surface-container)',
                            color: 'var(--md-on-surface)',
                          }}
                        >
                          {link.label}
                        </RippleLink>
                      );
                    })}
                  </div>
                </div>
              </footer>
            </>
          )}
        </main>

        {/* Floating Admin Portal Bar */}
        <AdminFloatingBar
          visible={isAdmin}
          username={session.username}
          onAddProject={() => {
            setEditingProject(null);
            setEditorOpen(true);
          }}
          onEditLinks={() => setLinksModalOpen(true)}
          onLogout={() => void handleLogout()}
        />

        {/* Project Detail Modal */}
        <ProjectDetailModal
          project={selectedProject}
          isAdmin={isAdmin}
          onClose={() => setSelectedProject(null)}
          onEdit={(project) => {
            setEditingProject(project);
            setEditorOpen(true);
          }}
        />

        {/* Admin Auth / First-Run Setup Modal */}
        <AdminAuthModal
          open={authModalOpen}
          setupRequired={session.setupRequired}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={(nextSession) => {
            setSession(nextSession);
            showToast('Admin mode unlocked');
          }}
        />

        {/* Project Editor Modal */}
        <ProjectEditorModal
          open={editorOpen}
          editingProject={editingProject}
          onClose={() => setEditorOpen(false)}
          onSave={handleSaveProject}
        />

        {/* Social Links Modal */}
        <SocialLinksModal
          open={linksModalOpen}
          links={socialLinks}
          onClose={() => setLinksModalOpen(false)}
          onSave={handleSaveSocialLinks}
        />

        {/* Delete Confirmation Modal */}
        <AnimatePresence>
          {deleteTarget && (
            <motion.div
              key="delete-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteTarget(null)}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              style={{ backgroundColor: 'var(--md-scrim)', backdropFilter: 'blur(8px)' }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-heading"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-[32px] p-7"
                style={{
                  backgroundColor: 'var(--md-surface-container-low)',
                  boxShadow: 'var(--md-shadow-float)',
                }}
              >
                <h2
                  id="delete-heading"
                  className="font-display text-xl font-bold tracking-tight"
                >
                  Delete project?
                </h2>
                <p
                  className="mt-2 text-sm leading-relaxed"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  Remove “{deleteTarget.title}” from the showcase? This cannot be undone.
                </p>
                <div className="mt-6 flex items-center justify-end gap-2.5">
                  <RippleButton
                    onClick={() => setDeleteTarget(null)}
                    className="h-10 rounded-full px-5 text-sm font-medium"
                    style={{
                      backgroundColor: 'var(--md-surface-container-high)',
                      color: 'var(--md-on-surface)',
                    }}
                  >
                    Cancel
                  </RippleButton>
                  <RippleButton
                    onClick={() => void handleConfirmDelete()}
                    className="h-10 rounded-full px-5 text-sm font-semibold"
                    style={{
                      backgroundColor: 'var(--md-error)',
                      color: 'var(--md-on-error)',
                    }}
                  >
                    Delete
                  </RippleButton>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle Floating Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key="toast"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className={`fixed left-1/2 z-50 -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-medium whitespace-nowrap ${
                isAdmin ? 'bottom-20' : 'bottom-6'
              }`}
              style={{
                backgroundColor:
                  toast.tone === 'error'
                    ? 'var(--md-error-container)'
                    : 'var(--md-on-surface)',
                color:
                  toast.tone === 'error'
                    ? 'var(--md-on-error-container)'
                    : 'var(--md-surface)',
                boxShadow: 'var(--md-shadow-float)',
              }}
              role="status"
            >
              {toast.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
