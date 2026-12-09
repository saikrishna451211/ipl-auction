import React, { useState } from 'react';
import { Shield, Sparkles } from 'lucide-react';

interface PlayerAvatarProps {
  name: string;
  photoUrl?: string | null;
  role: string;
  nationality: string;
  previousFranchise?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  name,
  photoUrl,
  role,
  nationality,
  previousFranchise,
  size = 'lg',
}) => {
  const [imgError, setImgError] = useState(false);

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  const dim =
    size === 'sm' ? 'w-10 h-10 text-xs' : size === 'md' ? 'w-16 h-16 text-lg' : 'w-28 h-28 sm:w-32 sm:h-32 text-3xl';

  if (photoUrl && !imgError) {
    return (
      <div className={`${dim} rounded-2xl overflow-hidden border-2 border-[#D4AF37]/60 bg-[#0A142B] shrink-0 shadow-lg`}>
        <img
          src={photoUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dim} relative rounded-2xl border-2 border-[#D4AF37]/60 bg-gradient-to-br from-[#162B5A] via-[#0B1733] to-[#060D1E] flex flex-col items-center justify-center shrink-0 shadow-xl overflow-hidden`}
    >
      <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_top,#D4AF37,transparent_65%)]" />
      <span className="font-display font-bold text-[#F6E27A] tracking-wider z-10">{initials}</span>
      {size === 'lg' && (
        <div className="mt-1.5 flex items-center gap-1 text-[10px] uppercase tracking-widest text-slate-300/80 z-10">
          {previousFranchise ? (
            <>
              <Shield className="w-3 h-3 text-[#D4AF37]" />
              <span>{previousFranchise}</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3 h-3 text-[#D4AF37]" />
              <span>{nationality === 'India' ? 'IND' : 'OS'}</span>
            </>
          )}
        </div>
      )}
      {size === 'lg' && (
        <span className="mt-0.5 text-[9px] text-[#D4AF37]/80 font-semibold uppercase tracking-wider z-10">
          {role.replace('_', ' ')}
        </span>
      )}
    </div>
  );
};
