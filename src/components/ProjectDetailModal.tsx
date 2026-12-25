import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Github, Pencil, X } from 'lucide-react';
import type { ProjectItem } from '../types';
import { sanitizeHref } from '../lib/url';
import { ProjectArtwork } from './ProjectArtwork';
import { RippleButton, RippleLink } from './RippleButton';

interface ProjectDetailModalProps {
  project: ProjectItem | null;
  isAdmin: boolean;
  onClose: () => void;
  onEdit: (project: ProjectItem) => void;
}

export function ProjectDetailModal({
  project,
  isAdmin,
  onClose,
  onEdit,
}: ProjectDetailModalProps) {
  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  const liveHref = sanitizeHref(project?.liveUrl);
  const githubHref = sanitizeHref(project?.githubUrl);

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          key="project-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          style={{ backgroundColor: 'var(--md-scrim)', backdropFilter: 'blur(8px)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-detail-title"
        >
          <motion.div
            key={project.id}
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[32px]"
            style={{
              backgroundColor: 'var(--md-surface-container-low)',
              boxShadow: 'var(--md-shadow-float)',
            }}
          >
            <div className="relative overflow-y-auto p-5 sm:p-7">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div
                  className="flex flex-wrap items-center gap-2 text-xs font-medium"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  <span>{project.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{project.year}</span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close project details"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors"
                  style={{
                    backgroundColor: 'var(--md-surface-container-high)',
                    color: 'var(--md-on-surface)',
                  }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="overflow-hidden rounded-[22px]">
                <ProjectArtwork project={project} />
              </div>

              <h2
                id="project-detail-title"
                className="mt-6 font-display text-2xl sm:text-3xl font-bold tracking-tight balance"
                style={{ color: 'var(--md-on-surface)' }}
              >
                {project.title}
              </h2>

              <p
                className="mt-3 text-[15px] leading-[1.68]"
                style={{ color: 'var(--md-on-surface-variant)' }}
              >
                {project.description}
              </p>

              {project.tags.length > 0 && (
                <div
                  className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  {project.tags.map((tag, idx) => (
                    <span key={tag} className="inline-flex items-center gap-2.5">
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span>{tag}</span>
                    </span>
                  ))}
                </div>
              )}

              <div
                className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t pt-5"
                style={{ borderColor: 'var(--md-outline-variant)' }}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  {liveHref && (
                    <RippleLink
                      href={liveHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold"
                      style={{
                        backgroundColor: 'var(--md-primary)',
                        color: 'var(--md-on-primary)',
                      }}
                    >
                      View Live
                      <ArrowUpRight className="h-4 w-4" />
                    </RippleLink>
                  )}
                  {githubHref && (
                    <RippleLink
                      href={githubHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center rounded-full px-5 text-sm font-medium"
                      style={{
                        backgroundColor: 'var(--md-secondary-container)',
                        color: 'var(--md-on-secondary-container)',
                      }}
                    >
                      <Github className="h-4 w-4" />
                      GitHub
                    </RippleLink>
                  )}
                </div>

                {isAdmin && (
                  <RippleButton
                    onClick={() => {
                      const target = project;
                      onClose();
                      onEdit(target);
                    }}
                    className="h-11 rounded-full px-5 text-sm font-medium"
                    style={{
                      backgroundColor: 'var(--md-surface-container-high)',
                      color: 'var(--md-on-surface)',
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                    Edit project
                  </RippleButton>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
