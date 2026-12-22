import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Trophy } from 'lucide-react';

interface YodhaNavLinkProps {
  active?: boolean;
  className?: string;
}

export const YodhaNavLink: React.FC<YodhaNavLinkProps> = ({ active = false, className = '' }) => {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      onClick={() => navigate('/yodha')}
      className={`group relative inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full font-extrabold text-xs sm:text-sm tracking-[0.12em] uppercase transition-all duration-300 shrink-0 cursor-pointer overflow-hidden border ${
        active
          ? 'bg-primary text-primary-foreground border-primary shadow-[0_0_24px_rgba(249,115,22,0.55)]'
          : 'bg-primary/15 text-primary border-primary/50 hover:bg-primary/25 shadow-[0_0_18px_rgba(249,115,22,0.28)]'
      } yodha-nav-pulse ${className}`}
      title="Open YODHA Social Habit Tracker & Live Leaderboard"
    >
      {/* Subtle shimmer sweep */}
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.22) 50%, transparent 65%)',
          backgroundSize: '220% 100%',
          animation: 'yodha-nav-shimmer 2.6s ease-in-out infinite',
        }}
      />

      {/* Live blinking dot */}
      <span className="relative flex h-2 w-2 shrink-0 z-10">
        <span
          className={`absolute inline-flex h-full w-full rounded-full opacity-80 animate-ping ${
            active ? 'bg-primary-foreground' : 'bg-orange-400'
          }`}
        />
        <span
          className={`relative inline-flex rounded-full h-2 w-2 ${
            active ? 'bg-primary-foreground' : 'bg-orange-500'
          }`}
        />
      </span>

      <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 relative z-10 shrink-0 group-hover:scale-110 transition-transform" />
      <span className="relative z-10 yodha-nav-text-blink">YODHA</span>
    </button>
  );
};

