'use client';

import { useEffect, useState } from 'react';

interface Piece {
  id: number;
  left: number;
  color: string;
  size: number;
  delay: number;
  duration: number;
  rotation: number;
}

const COLORS = ['#4f46e5', '#10b981', '#0ea5e9', '#f59e0b', '#ec4899', '#8b5cf6'];

export function ConfettiBurst({ trigger }: { trigger: string | number }) {
  const [pieces, setPieces] = useState<Piece[]>([]);

  useEffect(() => {
    const generated: Piece[] = Array.from({ length: 42 }, (_, idx) => ({
      id: idx,
      left: 5 + Math.random() * 90,
      color: COLORS[idx % COLORS.length],
      size: 6 + Math.random() * 6,
      delay: Math.random() * 0.45,
      duration: 1.8 + Math.random() * 1.4,
      rotation: Math.random() * 360,
    }));
    setPieces(generated);
    const timer = window.setTimeout(() => setPieces([]), 3800);
    return () => window.clearTimeout(timer);
  }, [trigger]);

  if (pieces.length === 0) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="absolute top-0 rounded-sm animate-confetti-fall"
          style={{
            left: `${p.left}%`,
            width: `${p.size}px`,
            height: `${p.size * 0.55}px`,
            backgroundColor: p.color,
            transform: `rotate(${p.rotation}deg)`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        />
      ))}
    </div>
  );
}
