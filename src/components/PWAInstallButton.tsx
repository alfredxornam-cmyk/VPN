import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 transition-colors whitespace-nowrap cursor-pointer ${
          compact ? 'w-full px-3 py-2 text-xs font-medium' : 'px-4 py-2 text-xs font-semibold'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        Install Mobile App
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-md border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 transition-colors whitespace-nowrap cursor-pointer ${
          compact ? 'w-full px-3 py-2 text-xs font-medium' : 'px-4 py-2 text-xs font-semibold'
        }`}
      >
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
        Install on Phone
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-lg border border-zinc-800 bg-[#0D1211] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-zinc-100">
              {isIOS ? 'Install on iPhone / iPad' : 'Install on Tecno Camon 20 (Android)'}
            </h3>
            {isIOS ? (
              <p className="text-xs text-zinc-300 leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
            ) : (
              <p className="text-xs text-zinc-300 leading-relaxed">
                1. Open this page in <strong>Chrome</strong> on your Tecno Camon 20.<br />
                2. Tap the three-dot menu in the top-right corner.<br />
                3. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong> to launch Alfred&apos;s Security full-screen.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 text-xs font-medium rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-100 transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
