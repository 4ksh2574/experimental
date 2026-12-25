import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  Github,
  GripVertical,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { ProjectItem } from '../types';
import { sanitizeHref } from '../lib/url';
import { ProjectArtwork } from './ProjectArtwork';
import { RippleButton, RippleLink } from './RippleButton';

interface ProjectCardProps {
  project: ProjectItem;
  index: number;
  isAdmin: boolean;
  canDrag: boolean;
  onOpen: (project: ProjectItem) => void;
  onEdit: (project: ProjectItem) => void;
  onDelete: (project: ProjectItem) => void;
  onInlineSave: (project: ProjectItem, patch: { title: string; summary: string }) => Promise<void>;
}

export function ProjectCard({
  project,
  index,
  isAdmin,
  canDrag,
  onOpen,
  onEdit,
  onDelete,
  onInlineSave,
}: ProjectCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: project.id, disabled: !canDrag });

  const [editingInline, setEditingInline] = useState(false);
  const [draftTitle, setDraftTitle] = useState(project.title);
  const [draftSummary, setDraftSummary] = useState(project.summary);
  const [savingInline, setSavingInline] = useState(false);

  const liveHref = sanitizeHref(project.liveUrl);
  const githubHref = sanitizeHref(project.githubUrl);

  const sortableStyle = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 30 : undefined,
  };

  const commitInline = async () => {
    const cleanTitle = draftTitle.trim();
    const cleanSummary = draftSummary.trim();
    if (!cleanTitle || !cleanSummary) {
      setDraftTitle(project.title);
      setDraftSummary(project.summary);
      setEditingInline(false);
      return;
    }
    if (cleanTitle === project.title && cleanSummary === project.summary) {
      setEditingInline(false);
      return;
    }
    setSavingInline(true);
    try {
      await onInlineSave(project, { title: cleanTitle, summary: cleanSummary });
      setEditingInline(false);
    } finally {
      setSavingInline(false);
    }
  };

  return (
    <div ref={setNodeRef} style={sortableStyle} className="h-full">
      <motion.article
        layout={!isDragging}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: isDragging ? 0.92 : 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{
          duration: 0.34,
          delay: Math.min(index * 0.04, 0.2),
          ease: [0.16, 1, 0.3, 1],
        }}
        className={`group relative flex h-full flex-col rounded-[28px] p-4 transition-[background-color,box-shadow] duration-200 ${
          isDragging ? 'ring-2 ring-[var(--md-primary)]' : ''
        }`}
        style={{
          backgroundColor: isDragging
            ? 'var(--md-surface-container-highest)'
            : 'var(--md-surface-container-low)',
          boxShadow: isDragging ? 'var(--md-shadow-float)' : 'var(--md-shadow-soft)',
        }}
      >
        {/* Artwork Frame: nested radius 28px outer - 16px pad = 12px inner (16px looks softer M3) */}
        <div
          className="relative cursor-pointer overflow-hidden rounded-[18px]"
          onClick={() => {
            if (!editingInline) onOpen(project);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !editingInline) {
              e.preventDefault();
              onOpen(project);
            }
          }}
          aria-label={`Open ${project.title} details`}
        >
          <ProjectArtwork project={project} />

          {isAdmin && (
            <div
              className="absolute left-3 top-3 right-3 flex items-center justify-between gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              {canDrag ? (
                <button
                  type="button"
                  {...attributes}
                  {...listeners}
                  aria-label={`Drag to reorder ${project.title}`}
                  className="inline-flex h-9 w-9 cursor-grab items-center justify-center rounded-full backdrop-blur-md active:cursor-grabbing transition-transform hover:scale-105"
                  style={{
                    backgroundColor: 'var(--md-surface-container-lowest)',
                    color: 'var(--md-on-surface)',
                    boxShadow: 'var(--md-shadow-soft)',
                  }}
                >
                  <GripVertical className="h-4 w-4" />
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onEdit(project)}
                  aria-label={`Edit ${project.title}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md transition-transform hover:scale-105"
                  style={{
                    backgroundColor: 'var(--md-surface-container-lowest)',
                    color: 'var(--md-on-surface)',
                    boxShadow: 'var(--md-shadow-soft)',
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(project)}
                  aria-label={`Delete ${project.title}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md transition-transform hover:scale-105"
                  style={{
                    backgroundColor: 'var(--md-error-container)',
                    color: 'var(--md-on-error-container)',
                    boxShadow: 'var(--md-shadow-soft)',
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="flex flex-1 flex-col px-1.5 pt-4 pb-1">
          {/* Unboxed clean metadata line */}
          <div
            className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium"
            style={{ color: 'var(--md-on-surface-variant)' }}
          >
            <span>{project.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{project.year}</span>
            {project.tags.slice(0, 2).map((tag) => (
              <span key={tag} className="inline-flex items-center gap-2">
                <span aria-hidden="true">·</span>
                <span>{tag}</span>
              </span>
            ))}
          </div>

          {editingInline ? (
            <div className="mt-1 space-y-2.5" onClick={(e) => e.stopPropagation()}>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                maxLength={90}
                aria-label="Project title"
                className="w-full rounded-xl px-3 py-2 font-display text-lg font-bold tracking-tight"
                style={{
                  backgroundColor: 'var(--md-surface-container-highest)',
                  color: 'var(--md-on-surface)',
                }}
              />
              <textarea
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                maxLength={200}
                rows={2}
                aria-label="Project summary"
                className="w-full resize-none rounded-xl px-3 py-2 text-sm leading-relaxed"
                style={{
                  backgroundColor: 'var(--md-surface-container-highest)',
                  color: 'var(--md-on-surface)',
                }}
              />
              <div className="flex items-center gap-2">
                <RippleButton
                  onClick={commitInline}
                  disabled={savingInline}
                  className="rounded-full px-3.5 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--md-primary)',
                    color: 'var(--md-on-primary)',
                  }}
                >
                  <Check className="h-3.5 w-3.5" />
                  {savingInline ? 'Saving...' : 'Save'}
                </RippleButton>
                <RippleButton
                  onClick={() => {
                    setDraftTitle(project.title);
                    setDraftSummary(project.summary);
                    setEditingInline(false);
                  }}
                  className="rounded-full px-3 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--md-surface-container-high)',
                    color: 'var(--md-on-surface)',
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </RippleButton>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <h3
                  onClick={() => {
                    if (isAdmin) {
                      setDraftTitle(project.title);
                      setDraftSummary(project.summary);
                      setEditingInline(true);
                    } else {
                      onOpen(project);
                    }
                  }}
                  title={isAdmin ? 'Click to edit inline' : undefined}
                  className={`font-display text-xl font-bold tracking-tight cursor-pointer transition-colors ${
                    isAdmin ? 'hover:underline decoration-dotted underline-offset-4' : ''
                  }`}
                  style={{ color: 'var(--md-on-surface)' }}
                >
                  {project.title}
                </h3>
              </div>

              <p
                onClick={() => {
                  if (isAdmin) {
                    setDraftTitle(project.title);
                    setDraftSummary(project.summary);
                    setEditingInline(true);
                  } else {
                    onOpen(project);
                  }
                }}
                title={isAdmin ? 'Click to edit inline' : undefined}
                className={`mt-2 text-[15px] leading-relaxed line-clamp-2 ${
                  isAdmin ? 'cursor-text hover:opacity-80' : 'cursor-pointer'
                }`}
                style={{ color: 'var(--md-on-surface-variant)' }}
              >
                {project.summary}
              </p>
            </>
          )}

          {/* Bottom action row */}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5">
            <div className="flex items-center gap-2">
              {liveHref && (
                <RippleLink
                  href={liveHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center rounded-full px-4 text-[13px] font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--md-primary-container)',
                    color: 'var(--md-on-primary-container)',
                  }}
                >
                  View Live
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </RippleLink>
              )}
              {githubHref && (
                <RippleLink
                  href={githubHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center rounded-full px-4 text-[13px] font-medium transition-colors hover:opacity-90 whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--md-surface-container-high)',
                    color: 'var(--md-on-surface)',
                  }}
                >
                  <Github className="h-3.5 w-3.5" />
                  GitHub
                </RippleLink>
              )}
            </div>

            <button
              type="button"
              onClick={() => onOpen(project)}
              className="text-xs font-semibold underline-offset-4 hover:underline whitespace-nowrap shrink-0 px-1 py-2"
              style={{ color: 'var(--md-primary)' }}
            >
              Details
            </button>
          </div>
        </div>
      </motion.article>
    </div>
  );
}
