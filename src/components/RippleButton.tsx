import { useRef, useState } from 'react';
import type { ReactNode, MouseEvent, ButtonHTMLAttributes, AnchorHTMLAttributes } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

function useRipple() {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const nextId = useRef(0);

  const spawn = (event: MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.1;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const id = nextId.current++;
    setRipples((prev) => [...prev.slice(-2), { id, x, y, size }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((item) => item.id !== id));
    }, 520);
  };

  return { ripples, spawn };
}

function RippleOverlay({ ripples, colorClass }: { ripples: Ripple[]; colorClass?: string }) {
  return (
    <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      <AnimatePresence>
        {ripples.map((r) => (
          <motion.span
            key={r.id}
            initial={{ opacity: 0.28, scale: 0 }}
            animate={{ opacity: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            style={{
              position: 'absolute',
              left: r.x - r.size / 2,
              top: r.y - r.size / 2,
              width: r.size,
              height: r.size,
              borderRadius: '9999px',
            }}
            className={colorClass || 'bg-current'}
          />
        ))}
      </AnimatePresence>
    </span>
  );
}

interface RippleButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  rippleClassName?: string;
}

export function RippleButton({
  children,
  className = '',
  onClick,
  rippleClassName,
  type = 'button',
  ...rest
}: RippleButtonProps) {
  const { ripples, spawn } = useRipple();

  return (
    <button
      type={type}
      className={`relative overflow-hidden select-none active:scale-[0.97] transition-transform duration-150 ${className}`}
      onClick={(e) => {
        spawn(e);
        onClick?.(e);
      }}
      {...rest}
    >
      <RippleOverlay ripples={ripples} colorClass={rippleClassName} />
      <span className="relative z-10 inline-flex items-center justify-center gap-2 whitespace-nowrap">
        {children}
      </span>
    </button>
  );
}

interface RippleLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  children: ReactNode;
  rippleClassName?: string;
}

export function RippleLink({
  children,
  className = '',
  onClick,
  rippleClassName,
  ...rest
}: RippleLinkProps) {
  const { ripples, spawn } = useRipple();

  return (
    <a
      className={`relative overflow-hidden select-none active:scale-[0.97] transition-transform duration-150 ${className}`}
      onClick={(e) => {
        spawn(e);
        onClick?.(e);
      }}
      {...rest}
    >
      <RippleOverlay ripples={ripples} colorClass={rippleClassName} />
      <span className="relative z-10 inline-flex items-center justify-center gap-2 whitespace-nowrap">
        {children}
      </span>
    </a>
  );
}
