import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Trash2, X } from 'lucide-react';
import type { SocialLink } from '../types';
import { RippleButton } from './RippleButton';

interface SocialLinksModalProps {
  open: boolean;
  links: SocialLink[];
  onClose: () => void;
  onSave: (links: SocialLink[]) => Promise<void>;
}

const PLATFORMS: Array<{ value: SocialLink['platform']; label: string }> = [
  { value: 'github', label: 'GitHub' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'x', label: 'X' },
  { value: 'dribbble', label: 'Dribbble' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'mail', label: 'Email' },
  { value: 'globe', label: 'Website' },
];

export function SocialLinksModal({
  open,
  links,
  onClose,
  onSave,
}: SocialLinksModalProps) {
  const [draft, setDraft] = useState<SocialLink[]>(links);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(links.map((item) => ({ ...item })));
    setError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, links, onClose]);

  const updateRow = (index: number, patch: Partial<SocialLink>) => {
    setDraft((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  };

  const addRow = () => {
    setDraft((prev) => [
      ...prev,
      {
        id: `social-${Date.now()}`,
        label: 'Website',
        platform: 'globe',
        url: 'https://',
      },
    ]);
  };

  const removeRow = (index: number) => {
    setDraft((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = draft
      .map((item) => ({
        ...item,
        label: item.label.trim(),
        url: item.url.trim(),
      }))
      .filter((item) => item.label && item.url);

    setSaving(true);
    try {
      await onSave(cleaned);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save social links.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="links-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--md-scrim)', backdropFilter: 'blur(8px)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="social-links-heading"
        >
          <motion.div
            key="links-card"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-[32px]"
            style={{
              backgroundColor: 'var(--md-surface-container-low)',
              boxShadow: 'var(--md-shadow-float)',
            }}
          >
            <div className="flex items-center justify-between gap-4 px-7 pt-6 pb-4">
              <h2
                id="social-links-heading"
                className="font-display text-2xl font-bold tracking-tight"
                style={{ color: 'var(--md-on-surface)' }}
              >
                Manage social links
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close social links editor"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--md-surface-container-high)',
                  color: 'var(--md-on-surface)',
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto px-7 pb-7 space-y-3">
              {draft.map((link, index) => (
                <div
                  key={link.id}
                  className="grid grid-cols-1 gap-2 rounded-2xl p-3 sm:grid-cols-[120px_120px_1fr_40px]"
                  style={{ backgroundColor: 'var(--md-surface-container)' }}
                >
                  <select
                    value={link.platform}
                    aria-label="Platform"
                    onChange={(e) =>
                      updateRow(index, { platform: e.target.value as SocialLink['platform'] })
                    }
                    className="h-10 rounded-xl px-3 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--md-surface-container-highest)',
                      color: 'var(--md-on-surface)',
                    }}
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <input
                    value={link.label}
                    aria-label="Link label"
                    onChange={(e) => updateRow(index, { label: e.target.value })}
                    placeholder="Label"
                    maxLength={40}
                    className="h-10 rounded-xl px-3 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--md-surface-container-highest)',
                      color: 'var(--md-on-surface)',
                    }}
                  />
                  <input
                    value={link.url}
                    aria-label="Link URL"
                    onChange={(e) => updateRow(index, { url: e.target.value })}
                    placeholder="https://... or mailto:..."
                    maxLength={400}
                    className="h-10 rounded-xl px-3 text-xs"
                    style={{
                      backgroundColor: 'var(--md-surface-container-highest)',
                      color: 'var(--md-on-surface)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => removeRow(index)}
                    aria-label={`Remove ${link.label}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: 'var(--md-error-container)',
                      color: 'var(--md-on-error-container)',
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              <RippleButton
                type="button"
                onClick={addRow}
                className="h-10 rounded-full px-4 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--md-secondary-container)',
                  color: 'var(--md-on-secondary-container)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add link
              </RippleButton>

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
                  {saving ? 'Saving...' : 'Save links'}
                </RippleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
