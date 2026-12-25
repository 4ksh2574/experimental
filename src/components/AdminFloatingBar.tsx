import { AnimatePresence, motion } from 'framer-motion';
import { Link2, LogOut, Plus, ShieldCheck } from 'lucide-react';
import { RippleButton } from './RippleButton';

interface AdminFloatingBarProps {
  visible: boolean;
  username: string | null;
  onAddProject: () => void;
  onEditLinks: () => void;
  onLogout: () => void;
}

export function AdminFloatingBar({
  visible,
  username,
  onAddProject,
  onEditLinks,
  onLogout,
}: AdminFloatingBarProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="admin-floating-bar"
          initial={{ opacity: 0, y: 28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.96 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-fit -translate-x-1/2 rounded-full p-2"
          style={{
            backgroundColor: 'var(--md-surface-container-highest)',
            boxShadow: 'var(--md-shadow-float)',
            border: '1px solid var(--md-outline-variant)',
          }}
          role="region"
          aria-label="Admin controls"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
            <div
              className="hidden sm:flex items-center gap-1.5 pl-3 pr-2 text-xs font-semibold whitespace-nowrap shrink-0"
              style={{ color: 'var(--md-on-surface)' }}
            >
              <ShieldCheck className="h-4 w-4" style={{ color: 'var(--md-primary)' }} />
              <span>{username ? `Admin · ${username}` : 'Admin Mode'}</span>
            </div>

            <RippleButton
              onClick={onAddProject}
              className="h-10 rounded-full px-4 text-xs sm:text-sm font-semibold shrink-0"
              style={{
                backgroundColor: 'var(--md-primary)',
                color: 'var(--md-on-primary)',
              }}
            >
              <Plus className="h-4 w-4" />
              Add project
            </RippleButton>

            <RippleButton
              onClick={onEditLinks}
              className="h-10 rounded-full px-3.5 text-xs sm:text-sm font-medium shrink-0"
              style={{
                backgroundColor: 'var(--md-secondary-container)',
                color: 'var(--md-on-secondary-container)',
              }}
            >
              <Link2 className="h-4 w-4" />
              <span>Links</span>
            </RippleButton>

            <RippleButton
              onClick={onLogout}
              className="h-10 rounded-full px-3.5 text-xs sm:text-sm font-medium shrink-0"
              style={{
                backgroundColor: 'var(--md-surface-container-low)',
                color: 'var(--md-on-surface)',
              }}
            >
              <LogOut className="h-4 w-4" />
              Logout
            </RippleButton>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
