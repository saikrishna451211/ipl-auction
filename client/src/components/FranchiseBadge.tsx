import React from 'react';

interface FranchiseBadgeProps {
  code: string;
  primaryColor?: string;
  secondaryColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const DEFAULT_COLORS: Record<string, [string, string]> = {
  CSK: ['#F9CD05', '#004BA0'],
  MI: ['#004BA0', '#D1AB3E'],
  RCB: ['#EC1C24', '#2B2A29'],
  KKR: ['#3A225D', '#F3D266'],
  SRH: ['#FF822A', '#1C1C1C'],
  RR: ['#EA1A85', '#004BA0'],
  DC: ['#0078BC', '#EF1B23'],
  PBKS: ['#DD1F2D', '#D7D8D9'],
  GT: ['#1B2133', '#B8974A'],
  LSG: ['#0057E2', '#FF7E20'],
};

export const FranchiseBadge: React.FC<FranchiseBadgeProps> = ({
  code,
  primaryColor,
  secondaryColor,
  size = 'md',
}) => {
  const [p, s] = DEFAULT_COLORS[code] || ['#D4AF37', '#0A142B'];
  const primary = primaryColor || p;
  const secondary = secondaryColor || s;

  const sizeClass =
    size === 'xs'
      ? 'w-6 h-6 text-[9px]'
      : size === 'sm'
      ? 'w-8 h-8 text-[10px]'
      : size === 'lg'
      ? 'w-14 h-14 text-sm'
      : 'w-10 h-10 text-xs';

  return (
    <div
      className={`${sizeClass} rounded-xl font-extrabold tracking-wider flex items-center justify-center shrink-0 shadow-md border`}
      style={{
        background: `linear-gradient(135deg, ${primary} 0%, ${secondary} 100%)`,
        borderColor: 'rgba(255,255,255,0.28)',
        color: '#FFFFFF',
        textShadow: '0 1px 3px rgba(0,0,0,0.75)',
      }}
    >
      {code}
    </div>
  );
};
