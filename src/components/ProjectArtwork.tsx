import { useState } from 'react';
import type { ProjectItem } from '../types';

interface ProjectArtworkProps {
  project: ProjectItem;
  className?: string;
  imageClassName?: string;
}

export function ProjectArtwork({
  project,
  className = '',
  imageClassName = '',
}: ProjectArtworkProps) {
  const [failed, setFailed] = useState(false);

  const toneStyle =
    project.accentTone === 'secondary'
      ? {
          bg: 'var(--md-secondary-container)',
          fg: 'var(--md-on-secondary-container)',
          accent: 'var(--md-primary)',
        }
      : project.accentTone === 'tertiary'
        ? {
            bg: 'var(--md-tertiary-container)',
            fg: 'var(--md-on-tertiary-container)',
            accent: 'var(--md-primary)',
          }
        : {
            bg: 'var(--md-primary-container)',
            fg: 'var(--md-on-primary-container)',
            accent: 'var(--md-primary)',
          };

  const showFallback = !project.imageUrl || failed;

  return (
    <div
      className={`relative overflow-hidden aspect-[4/3] ${className}`}
      style={{ backgroundColor: toneStyle.bg }}
    >
      {!showFallback ? (
        <img
          src={project.imageUrl}
          alt={project.title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.035] ${imageClassName}`}
        />
      ) : (
        <div
          className="flex h-full w-full flex-col justify-between p-6 select-none"
          style={{ color: toneStyle.fg }}
        >
          <svg
            viewBox="0 0 320 200"
            className="h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="22"
              y="26"
              width="126"
              height="126"
              rx="42"
              fill={toneStyle.accent}
              fillOpacity="0.16"
            />
            <circle
              cx="214"
              cy="104"
              r="62"
              fill={toneStyle.accent}
              fillOpacity="0.12"
            />
            <path
              d="M66 112 C 110 42, 180 158, 254 88"
              stroke={toneStyle.fg}
              strokeOpacity="0.35"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle cx="66" cy="112" r="7" fill={toneStyle.fg} fillOpacity="0.5" />
            <circle cx="160" cy="100" r="9" fill={toneStyle.accent} fillOpacity="0.7" />
            <circle cx="254" cy="88" r="7" fill={toneStyle.fg} fillOpacity="0.5" />
          </svg>
          <div className="absolute bottom-5 left-6 right-6 flex items-baseline justify-between gap-4">
            <span className="font-display text-xl font-bold tracking-tight truncate">
              {project.title}
            </span>
            <span className="text-xs font-mono tabular-nums opacity-70 shrink-0">
              {project.year}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
