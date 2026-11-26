import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

interface BrandLogoProps {
  sizeClass?: string;
  roundedClass?: string;
}

export const BRAND_LOGO_SRC = '/src/assets/images/alfreds_security_logo_1795708433036.jpg';

export const BrandLogo: React.FC<BrandLogoProps> = ({
  sizeClass = 'w-8 h-8',
  roundedClass = 'rounded-md',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} border border-emerald-500/40 bg-[#0F1C18] flex items-center justify-center shrink-0`}
        aria-label="Alfred's Security logo"
      >
        <ShieldCheck className="w-1/2 h-1/2 text-emerald-400" />
      </div>
    );
  }

  return (
    <img
      src={BRAND_LOGO_SRC}
      alt="Alfred's Security logo"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} ${roundedClass} object-cover border border-zinc-800 shrink-0 bg-[#080B0A]`}
    />
  );
};
