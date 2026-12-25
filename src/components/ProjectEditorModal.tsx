import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { ProjectCategory, ProjectItem } from '../types';
import type { ProjectInput } from '../lib/api';
import { RippleButton } from './RippleButton';

interface ProjectEditorModalProps {
  open: boolean;
  editingProject: ProjectItem | null;
  onClose: () => void;
  onSave: (data: ProjectInput, existingId: string | null) => Promise<void>;
}

const CATEGORIES: ProjectCategory[] = ['Web Apps', 'Design', 'Projects'];
const TONES: Array<{ id: ProjectItem['accentTone']; label: string }> = [
  { id: 'primary', label: 'Primary' },
  { id: 'secondary', label: 'Secondary' },
  { id: 'tertiary', label: 'Tertiary' },
];

const ARTWORK_PRESETS = [
  { label: 'Geometric', url: '' },
  { label: 'Notes', url: '/src/assets/images/project_pulse_notes_1798171740677.jpg' },
  { label: 'Swatches', url: '/src/assets/images/project_chroma_tokens_1798171741608.jpg' },
  { label: 'Transit', url: '/src/assets/images/project_transit_flow_1798171739873.jpg' },
  { label: 'Audio', url: '/src/assets/images/project_sound_deck_1798171740888.jpg' },
  { label: 'Gallery', url: '/src/assets/images/project_field_atlas_1798171743417.jpg' },
];

export function ProjectEditorModal({
  open,
  editingProject,
  onClose,
  onSave,
}: ProjectEditorModalProps) {
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('Web Apps');
  const [tagsText, setTagsText] = useState('');
  const [year, setYear] = useState('2026');
  const [liveUrl, setLiveUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [accentTone, setAccentTone] = useState<ProjectItem['accentTone']>('primary');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingProject) {
      setTitle(editingProject.title);
      setSummary(editingProject.summary);
      setDescription(editingProject.description);
      setCategory(editingProject.category);
      setTagsText(editingProject.tags.join(', '));
      setYear(editingProject.year);
      setLiveUrl(editingProject.liveUrl);
      setGithubUrl(editingProject.githubUrl);
      setImageUrl(editingProject.imageUrl);
      setAccentTone(editingProject.accentTone);
    } else {
      setTitle('');
      setSummary('');
      setDescription('');
      setCategory('Web Apps');
      setTagsText('React, Design');
      setYear(String(new Date().getFullYear()));
      setLiveUrl('');
      setGithubUrl('');
      setImageUrl('');
      setAccentTone('primary');
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, editingProject, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !summary.trim()) {
      setError('Title and short summary are required.');
      return;
    }

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);

    setSaving(true);
    try {
      await onSave(
        {
          title: title.trim(),
          summary: summary.trim(),
          description: (description.trim() || summary.trim()),
          category,
          tags,
          year: year.trim() || String(new Date().getFullYear()),
          liveUrl: liveUrl.trim(),
          githubUrl: githubUrl.trim(),
          imageUrl: imageUrl.trim(),
          accentTone,
          featured: editingProject?.featured ?? false,
        },
        editingProject?.id ?? null,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="editor-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--md-scrim)', backdropFilter: 'blur(8px)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-editor-heading"
        >
          <motion.div
            key="editor-card"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-[32px]"
            style={{
              backgroundColor: 'var(--md-surface-container-low)',
              boxShadow: 'var(--md-shadow-float)',
            }}
          >
            <div className="flex items-center justify-between gap-4 px-7 pt-6 pb-4">
              <h2
                id="project-editor-heading"
                className="font-display text-2xl font-bold tracking-tight"
                style={{ color: 'var(--md-on-surface)' }}
              >
                {editingProject ? 'Edit project' : 'Add project'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close editor"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--md-surface-container-high)',
                  color: 'var(--md-on-surface)',
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto px-7 pb-7 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="proj-title"
                    className="mb-1.5 block text-xs font-semibold"
                    style={{ color: 'var(--md-on-surface-variant)' }}
                  >
                    Title
                  </label>
                  <input
                    id="proj-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={90}
                    placeholder="Project name"
                    className="h-11 w-full rounded-2xl px-4 text-sm"
                    style={{
                      backgroundColor: 'var(--md-surface-container-high)',
                      color: 'var(--md-on-surface)',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="proj-year"
                    className="mb-1.5 block text-xs font-semibold"
                    style={{ color: 'var(--md-on-surface-variant)' }}
                  >
                    Year
                  </label>
                  <input
                    id="proj-year"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    maxLength={12}
                    placeholder="2026"
                    className="h-11 w-full rounded-2xl px-4 text-sm font-mono tabular-nums"
                    style={{
                      backgroundColor: 'var(--md-surface-container-high)',
                      color: 'var(--md-on-surface)',
                    }}
                  />
                </div>
              </div>

              <div>
                <span
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  Category
                </span>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((item) => {
                    const active = category === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setCategory(item)}
                        className="h-9 rounded-full px-4 text-xs font-semibold transition-colors whitespace-nowrap"
                        style={{
                          backgroundColor: active
                            ? 'var(--md-primary-container)'
                            : 'var(--md-surface-container-high)',
                          color: active
                            ? 'var(--md-on-primary-container)'
                            : 'var(--md-on-surface-variant)',
                        }}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="proj-summary"
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  Short summary
                </label>
                <input
                  id="proj-summary"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  maxLength={200}
                  placeholder="One crisp line shown on the card"
                  className="h-11 w-full rounded-2xl px-4 text-sm"
                  style={{
                    backgroundColor: 'var(--md-surface-container-high)',
                    color: 'var(--md-on-surface)',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="proj-description"
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  Full description
                </label>
                <textarea
                  id="proj-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder="Expanded story shown when visitors open project details"
                  className="w-full rounded-2xl px-4 py-3 text-sm leading-relaxed"
                  style={{
                    backgroundColor: 'var(--md-surface-container-high)',
                    color: 'var(--md-on-surface)',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="proj-tags"
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  Tags (comma-separated)
                </label>
                <input
                  id="proj-tags"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="React, TypeScript, Motion"
                  className="h-11 w-full rounded-2xl px-4 text-sm"
                  style={{
                    backgroundColor: 'var(--md-surface-container-high)',
                    color: 'var(--md-on-surface)',
                  }}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="proj-live"
                    className="mb-1.5 block text-xs font-semibold"
                    style={{ color: 'var(--md-on-surface-variant)' }}
                  >
                    Live URL
                  </label>
                  <input
                    id="proj-live"
                    value={liveUrl}
                    onChange={(e) => setLiveUrl(e.target.value)}
                    placeholder="https://..."
                    className="h-11 w-full rounded-2xl px-4 text-sm"
                    style={{
                      backgroundColor: 'var(--md-surface-container-high)',
                      color: 'var(--md-on-surface)',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="proj-github"
                    className="mb-1.5 block text-xs font-semibold"
                    style={{ color: 'var(--md-on-surface-variant)' }}
                  >
                    GitHub URL
                  </label>
                  <input
                    id="proj-github"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="h-11 w-full rounded-2xl px-4 text-sm"
                    style={{
                      backgroundColor: 'var(--md-surface-container-high)',
                      color: 'var(--md-on-surface)',
                    }}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="proj-image"
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  Cover image URL (optional)
                </label>
                <input
                  id="proj-image"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Leave empty for a generated geometric cover"
                  className="h-11 w-full rounded-2xl px-4 text-sm"
                  style={{
                    backgroundColor: 'var(--md-surface-container-high)',
                    color: 'var(--md-on-surface)',
                  }}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ARTWORK_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      className="rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap"
                      style={{
                        backgroundColor:
                          imageUrl === preset.url
                            ? 'var(--md-secondary-container)'
                            : 'var(--md-surface-container)',
                        color:
                          imageUrl === preset.url
                            ? 'var(--md-on-secondary-container)'
                            : 'var(--md-on-surface-variant)',
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  Tonal accent
                </span>
                <div className="flex flex-wrap gap-2">
                  {TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => setAccentTone(tone.id)}
                      className="h-9 rounded-full px-4 text-xs font-medium whitespace-nowrap"
                      style={{
                        backgroundColor:
                          accentTone === tone.id
                            ? 'var(--md-secondary-container)'
                            : 'var(--md-surface-container-high)',
                        color:
                          accentTone === tone.id
                            ? 'var(--md-on-secondary-container)'
                            : 'var(--md-on-surface-variant)',
                      }}
                    >
                      {tone.label}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div
                  className="rounded-2xl px-4 py-3 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--md-error-container)',
                    color: 'var(--md-on-error-container)',
                  }}
                  role="alert"
                >
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3">
                <RippleButton
                  type="button"
                  onClick={onClose}
                  className="h-11 rounded-full px-5 text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--md-surface-container-high)',
                    color: 'var(--md-on-surface)',
                  }}
                >
                  Cancel
                </RippleButton>
                <RippleButton
                  type="submit"
                  disabled={saving}
                  className="h-11 rounded-full px-6 text-sm font-semibold disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--md-primary)',
                    color: 'var(--md-on-primary)',
                  }}
                >
                  {saving ? 'Saving...' : editingProject ? 'Save changes' : 'Add project'}
                </RippleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
