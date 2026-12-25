import { useEffect, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';

interface InlineTextProps {
  value: string;
  isAdmin: boolean;
  onSave: (nextValue: string) => Promise<void>;
  className?: string;
  inputClassName?: string;
  multiline?: boolean;
  as?: 'h1' | 'h2' | 'p' | 'span';
  ariaLabel: string;
  maxLength?: number;
}

export function InlineText({
  value,
  isAdmin,
  onSave,
  className = '',
  inputClassName = '',
  multiline = false,
  as = 'p',
  ariaLabel,
  maxLength = 500,
}: InlineTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = async () => {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === value) {
      setDraft(value);
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await onSave(trimmed);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  if (editing && isAdmin) {
    return (
      <div className="space-y-2">
        {multiline ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={maxLength}
            rows={4}
            autoFocus
            aria-label={ariaLabel}
            className={`w-full rounded-2xl px-4 py-3 outline-none ring-2 ring-[var(--md-primary)] ${inputClassName}`}
            style={{
              backgroundColor: 'var(--md-surface-container-high)',
              color: 'var(--md-on-surface)',
            }}
          />
        ) : (
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={maxLength}
            autoFocus
            aria-label={ariaLabel}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void commit();
              } else if (e.key === 'Escape') {
                setDraft(value);
                setEditing(false);
              }
            }}
            className={`w-full rounded-2xl px-4 py-2 outline-none ring-2 ring-[var(--md-primary)] ${inputClassName}`}
            style={{
              backgroundColor: 'var(--md-surface-container-high)',
              color: 'var(--md-on-surface)',
            }}
          />
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void commit()}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--md-primary)',
              color: 'var(--md-on-primary)',
            }}
          >
            <Check className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(value);
              setEditing(false);
            }}
            className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--md-surface-container-high)',
              color: 'var(--md-on-surface)',
            }}
          >
            <X className="h-3.5 w-3.5" />
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const Tag = as;
  if (!isAdmin) {
    return <Tag className={className}>{value}</Tag>;
  }

  return (
    <div className="group/inline inline-flex max-w-full items-start gap-2">
      <Tag
        onClick={() => setEditing(true)}
        title={`Click to edit ${ariaLabel}`}
        className={`${className} cursor-text rounded-xl px-1 -mx-1 transition-colors hover:bg-[var(--md-surface-container-high)]`}
      >
        {value}
      </Tag>
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={`Edit ${ariaLabel}`}
        className="mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100"
        style={{
          backgroundColor: 'var(--md-secondary-container)',
          color: 'var(--md-on-secondary-container)',
        }}
      >
        <Pencil className="h-3 w-3" />
      </button>
    </div>
  );
}
