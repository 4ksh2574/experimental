import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Lock, ShieldCheck, X } from 'lucide-react';
import type { AuthSession } from '../types';
import { loginAdmin, setupAdminAccount } from '../lib/api';
import { RippleButton } from './RippleButton';

interface AdminAuthModalProps {
  open: boolean;
  setupRequired: boolean;
  onClose: () => void;
  onAuthenticated: (session: AuthSession) => void;
}

export function AdminAuthModal({
  open,
  setupRequired,
  onClose,
  onAuthenticated,
}: AdminAuthModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPassword('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError('Enter both username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const session = setupRequired
        ? await setupAdminAccount(cleanUser, password)
        : await loginAdmin(cleanUser, password);
      onAuthenticated(session);
      setUsername('');
      setPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="auth-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--md-scrim)', backdropFilter: 'blur(8px)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-auth-heading"
        >
          <motion.div
            key="auth-card"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[32px] p-7"
            style={{
              backgroundColor: 'var(--md-surface-container-low)',
              boxShadow: 'var(--md-shadow-float)',
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{
                  backgroundColor: 'var(--md-primary-container)',
                  color: 'var(--md-on-primary-container)',
                }}
              >
                {setupRequired ? (
                  <ShieldCheck className="h-5 w-5" />
                ) : (
                  <Lock className="h-5 w-5" />
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close login modal"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--md-surface-container-high)',
                  color: 'var(--md-on-surface)',
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h2
              id="admin-auth-heading"
              className="mt-5 font-display text-2xl font-bold tracking-tight"
              style={{ color: 'var(--md-on-surface)' }}
            >
              {setupRequired ? 'Set up admin access' : 'Admin sign in'}
            </h2>
            <p
              className="mt-1.5 text-sm leading-relaxed"
              style={{ color: 'var(--md-on-surface-variant)' }}
            >
              {setupRequired
                ? 'Choose your admin username and password once to unlock live editing, project management, and card reordering. This locks immediately after saving.'
                : 'Sign in to edit your profile bio, manage social links, add projects, and reorder the showcase.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-username"
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  Username
                </label>
                <input
                  id="admin-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  className="h-12 w-full rounded-2xl px-4 text-sm transition-shadow"
                  style={{
                    backgroundColor: 'var(--md-surface-container-high)',
                    color: 'var(--md-on-surface)',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: 'var(--md-on-surface-variant)' }}
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={setupRequired ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={setupRequired ? 'Choose a password (min 4 chars)' : 'Enter password'}
                    className="h-12 w-full rounded-2xl pl-4 pr-12 text-sm"
                    style={{
                      backgroundColor: 'var(--md-surface-container-high)',
                      color: 'var(--md-on-surface)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-full"
                    style={{ color: 'var(--md-on-surface-variant)' }}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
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

              <div className="flex items-center justify-end gap-2.5 pt-2">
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
                  disabled={submitting}
                  className="h-11 rounded-full px-6 text-sm font-semibold disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--md-primary)',
                    color: 'var(--md-on-primary)',
                  }}
                >
                  {submitting
                    ? setupRequired
                      ? 'Saving...'
                      : 'Signing in...'
                    : setupRequired
                      ? 'Save & enter admin'
                      : 'Sign in'}
                </RippleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
