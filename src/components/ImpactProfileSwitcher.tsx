import { Laptop, User } from 'lucide-react';

export type ImpactProfileMode = 'user' | 'developer';

interface ImpactProfileSwitcherProps {
  value: ImpactProfileMode;
  onChange: (mode: ImpactProfileMode) => void;
  className?: string;
  compact?: boolean;
  testIdPrefix?: string;
}

export function ImpactProfileSwitcher({
  value,
  onChange,
  className = '',
  compact = false,
  testIdPrefix = 'profile-switcher',
}: ImpactProfileSwitcherProps) {
  const isDev = value === 'developer';

  return (
    <div
      role="group"
      aria-label="Impact dashboard profile"
      data-testid={testIdPrefix}
      className={`relative grid grid-cols-2 items-center p-0.5 rounded-full bg-[#091410]/90 border border-[#244336] backdrop-blur-md shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] shrink-0 ${className}`}
    >
      {/* Smooth sliding highlight pill */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-gradient-to-b from-[#1f4f3c] to-[#123326] border border-[#52c790]/55 shadow-[0_2px_10px_rgba(16,185,129,0.24),inset_0_1px_0_rgba(167,243,208,0.28)] transition-transform duration-250 ease-out motion-reduce:transition-none ${
          isDev ? 'translate-x-full' : 'translate-x-0'
        }`}
      />

      <button
        type="button"
        aria-pressed={!isDev}
        data-testid={`${testIdPrefix}-user`}
        onClick={() => onChange('user')}
        className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full font-semibold whitespace-nowrap transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#52c790]/70 ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        } ${!isDev ? 'text-[#ecfdf5]' : 'text-[#9cb5a9] hover:text-white'}`}
      >
        <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>User</span>
      </button>

      <button
        type="button"
        aria-pressed={isDev}
        data-testid={`${testIdPrefix}-developer`}
        onClick={() => onChange('developer')}
        className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full font-semibold whitespace-nowrap transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#52c790]/70 ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        } ${isDev ? 'text-[#ecfdf5]' : 'text-[#9cb5a9] hover:text-white'}`}
      >
        <Laptop className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Developer</span>
      </button>
    </div>
  );
}
