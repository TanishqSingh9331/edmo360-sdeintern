import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#3730a3',
          800: '#1e1b4b',
          900: '#0a0e1f',
        },
      },
      boxShadow: {
        soft: '0 6px 22px -4px rgb(15 23 42 / 0.1), 0 14px 36px -10px rgb(99 102 241 / 0.22)',
        card: '0 1px 3px 0 rgb(15 23 42 / 0.06), 0 1px 2px -1px rgb(15 23 42 / 0.04)',
        glow: '0 0 0 2px rgb(99 102 241 / 0.35), 0 0 28px -4px rgb(34 211 238 / 0.45)',
        'glow-emerald': '0 0 0 2px rgb(16 185 129 / 0.35), 0 0 28px -4px rgb(16 185 129 / 0.5)',
        neon: '0 0 18px -2px rgba(99,102,241,0.55), 0 0 36px -6px rgba(34,211,238,0.45)',
      },
      keyframes: {
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(26px) scale(0.97)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideInRight: {
          '0%': { opacity: '0.4', transform: 'translateX(100%)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.88) translateY(14px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '15%': { transform: 'translateX(-10px)' },
          '30%': { transform: 'translateX(10px)' },
          '45%': { transform: 'translateX(-7px)' },
          '60%': { transform: 'translateX(7px)' },
          '75%': { transform: 'translateX(-4px)' },
          '90%': { transform: 'translateX(4px)' },
        },
        flashEmerald: {
          '0%': { boxShadow: '0 0 0 0 rgba(16, 185, 129, 0.75)', transform: 'scale(1.015)' },
          '50%': { boxShadow: '0 0 0 14px rgba(16, 185, 129, 0.2)', transform: 'scale(1.005)' },
          '100%': { boxShadow: '0 0 0 22px rgba(16, 185, 129, 0)', transform: 'scale(1)' },
        },
        flashIndigo: {
          '0%': { boxShadow: '0 0 0 0 rgba(34, 211, 238, 0.75)', transform: 'scale(1.014)' },
          '50%': { boxShadow: '0 0 0 14px rgba(99, 102, 241, 0.22)', transform: 'scale(1.004)' },
          '100%': { boxShadow: '0 0 0 22px rgba(99, 102, 241, 0)', transform: 'scale(1)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        gradientShift: {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' },
        },
        auroraOne: {
          '0%, 100%': { transform: 'translate(0px, 0px) scale(1)' },
          '33%': { transform: 'translate(85px, 60px) scale(1.28)' },
          '66%': { transform: 'translate(-45px, 95px) scale(0.92)' },
        },
        auroraTwo: {
          '0%, 100%': { transform: 'translate(0px, 0px) scale(1.05)' },
          '33%': { transform: 'translate(-95px, -65px) scale(1.3)' },
          '66%': { transform: 'translate(55px, -40px) scale(0.88)' },
        },
        auroraThree: {
          '0%, 100%': { transform: 'translate(0px, 0px) scale(0.95)' },
          '50%': { transform: 'translate(-70px, -85px) scale(1.25)' },
        },
        gridDrift: {
          '0%': { backgroundPosition: '0px 0px' },
          '100%': { backgroundPosition: '48px 48px' },
        },
        particleRise: {
          '0%': { opacity: '0', transform: 'translateY(30px) scale(0.4)' },
          '20%': { opacity: '0.9' },
          '80%': { opacity: '0.8' },
          '100%': { opacity: '0', transform: 'translateY(-160px) scale(1.2)' },
        },
        beamSweep: {
          '0%': { transform: 'translateX(-160%) skewX(-22deg)' },
          '100%': { transform: 'translateX(260%) skewX(-22deg)' },
        },
        spinSlow: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        bob: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-7px)' },
        },
        neonPulse: {
          '0%, 100%': { boxShadow: '0 0 12px rgba(34,211,238,0.45), 0 0 28px rgba(99,102,241,0.35)' },
          '50%': { boxShadow: '0 0 24px rgba(34,211,238,0.85), 0 0 52px rgba(236,72,153,0.45)' },
        },
        toastIn: {
          '0%': { opacity: '0', transform: 'translateY(32px) scale(0.9)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        progressShrink: {
          '0%': { width: '100%' },
          '100%': { width: '0%' },
        },
        confettiFall: {
          '0%': { opacity: '1', transform: 'translateY(-10vh) rotate(0deg)' },
          '85%': { opacity: '1' },
          '100%': { opacity: '0', transform: 'translateY(105vh) rotate(720deg)' },
        },
      },
      animation: {
        'fade-in-up': 'fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) both',
        'fade-in': 'fadeIn 0.35s ease-out both',
        'slide-in-right': 'slideInRight 0.42s cubic-bezier(0.16, 1, 0.3, 1) both',
        'scale-in': 'scaleIn 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both',
        shake: 'shake 0.55s ease-in-out',
        'flash-emerald': 'flashEmerald 1s ease-out',
        'flash-indigo': 'flashIndigo 1s ease-out',
        shimmer: 'shimmer 2s linear infinite',
        'gradient-shift': 'gradientShift 6s ease infinite',
        'aurora-one': 'auroraOne 9s ease-in-out infinite',
        'aurora-two': 'auroraTwo 11s ease-in-out infinite',
        'aurora-three': 'auroraThree 7.5s ease-in-out infinite',
        'grid-drift': 'gridDrift 4s linear infinite',
        'particle-rise': 'particleRise 4.5s ease-in-out infinite',
        'beam-sweep': 'beamSweep 3.2s ease-in-out infinite',
        'spin-slow': 'spinSlow 5s linear infinite',
        bob: 'bob 3s ease-in-out infinite',
        'neon-pulse': 'neonPulse 2.6s ease-in-out infinite',
        'toast-in': 'toastIn 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both',
        'progress-shrink': 'progressShrink 4s linear forwards',
        'confetti-fall': 'confettiFall 2.4s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards',
      },
    },
  },
  plugins: [],
};

export default config;
