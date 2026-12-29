'use client';

import { useEffect, useRef, useState } from 'react';

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number;
  loading?: boolean;
  loadingLabel?: string;
}

/**
 * Button with subtle pointer-following magnetic pull and optional button-to-progress morph.
 */
export function MagneticButton({
  children,
  strength = 0.25,
  loading = false,
  loadingLabel,
  className = '',
  disabled,
  onMouseMove,
  onMouseLeave,
  ...props
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  function handleMove(e: React.MouseEvent<HTMLButtonElement>) {
    onMouseMove?.(e);
    if (disabled || loading || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    setOffset({ x: dx, y: dy });
  }

  function handleLeave(e: React.MouseEvent<HTMLButtonElement>) {
    onMouseLeave?.(e);
    setOffset({ x: 0, y: 0 });
  }

  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition:
          offset.x === 0 && offset.y === 0
            ? 'transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)'
            : 'transform 0.08s ease-out',
      }}
      className={`relative overflow-hidden ${className}`}
      {...props}
    >
      {loading && (
        <span
          className="absolute inset-0 bg-white/20 progress-shimmer pointer-events-none"
          aria-hidden="true"
        />
      )}
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {loading && (
          <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
        )}
        {loading && loadingLabel ? loadingLabel : children}
      </span>
    </button>
  );
}

interface TiltCardProps extends React.HTMLAttributes<HTMLDivElement> {
  maxTilt?: number;
}

/**
 * 3D perspective tilt card reacting to pointer velocity/position.
 */
export function TiltCard({
  children,
  maxTilt = 6,
  className = '',
  onMouseMove,
  onMouseLeave,
  ...props
}: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, active: false });

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    onMouseMove?.(e);
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -py * maxTilt * 2,
      ry: px * maxTilt * 2,
      active: true,
    });
  }

  function handleLeave(e: React.MouseEvent<HTMLDivElement>) {
    onMouseLeave?.(e);
    setTilt({ rx: 0, ry: 0, active: false });
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${
          tilt.active ? 1.012 : 1
        })`,
        transition: tilt.active
          ? 'transform 0.1s ease-out'
          : 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={className}
      {...props}
    >
      {children}
    </div>
  );
}

interface HoldToConfirmButtonProps {
  onConfirm: () => void | Promise<void>;
  holdMs?: number;
  label: string;
  holdingLabel?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Press-and-hold confirmation button with smooth progress fill.
 */
export function HoldToConfirmButton({
  onConfirm,
  holdMs = 1100,
  label,
  holdingLabel = 'Hold to confirm…',
  disabled = false,
  className = '',
}: HoldToConfirmButtonProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  function stopHold() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  }

  function startHold() {
    if (disabled || confirmed) return;
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now: number) => {
      const pct = Math.min(100, ((now - startRef.current) / holdMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        rafRef.current = null;
        setHolding(false);
        setConfirmed(true);
        void onConfirm();
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <button
      type="button"
      disabled={disabled || confirmed}
      onMouseDown={startHold}
      onMouseUp={stopHold}
      onMouseLeave={stopHold}
      onTouchStart={startHold}
      onTouchEnd={stopHold}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !holding && !confirmed) {
          void onConfirm();
        }
      }}
      className={`relative overflow-hidden select-none ${
        holding ? 'scale-[0.97]' : ''
      } transition-transform duration-150 ${className}`}
    >
      <span
        className="absolute inset-y-0 left-0 bg-white/30 transition-none pointer-events-none"
        style={{ width: `${progress}%` }}
        aria-hidden="true"
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {confirmed ? 'Launching…' : holding ? holdingLabel : label}
      </span>
    </button>
  );
}

/**
 * Skeleton handoff screen while workspace data hydrates.
 */
export function SkeletonWorkspace() {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f4f6fc] dark:dark-aurora-bg animate-fade-in">
      <aside className="lg:w-72 bg-white dark:bg-[#090e1c]/95 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10 p-4 space-y-4">
        <div className="h-10 rounded-xl bg-slate-200/80 dark:bg-white/10 progress-shimmer" />
        <div className="h-9 rounded-lg bg-slate-200/80 dark:bg-white/10 progress-shimmer" />
        <div className="space-y-2 pt-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 rounded-xl bg-slate-200/70 dark:bg-white/5 progress-shimmer"
            />
          ))}
        </div>
      </aside>
      <main className="flex-1 p-6 lg:p-8 space-y-5">
        <div className="h-16 rounded-2xl bg-white/80 dark:bg-white/5 progress-shimmer" />
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-12 w-32 rounded-xl bg-white/80 dark:bg-white/5 progress-shimmer"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-44 rounded-2xl bg-white/80 dark:bg-white/5 progress-shimmer" />
          <div className="h-44 rounded-2xl bg-white/80 dark:bg-white/5 progress-shimmer" />
        </div>
      </main>
    </div>
  );
}
