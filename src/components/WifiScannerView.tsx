import React, { useState } from 'react';
import { Check, Lock, RefreshCw, ShieldAlert, Wifi } from 'lucide-react';
import { AccessPoint } from '../types/security';

interface WifiScannerViewProps {
  accessPoints: AccessPoint[];
  scanning: boolean;
  onRescan: () => void;
  onPinTrusted: (bssid: string) => void;
  onQuarantineRogue: (bssid: string) => void;
}

export const WifiScannerView: React.FC<WifiScannerViewProps> = ({
  accessPoints,
  scanning,
  onRescan,
  onPinTrusted,
  onQuarantineRogue,
}) => {
  const [filter, setFilter] = useState<'all' | 'rogue' | 'open' | 'trusted'>('all');

  const filtered = accessPoints.filter((ap) => {
    if (filter === 'rogue') return ap.status === 'rogue' || ap.status === 'quarantined';
    if (filter === 'open') return ap.security === 'OPEN' || ap.security === 'WEP';
    if (filter === 'trusted') return ap.status === 'trusted';
    return true;
  });

  const rogueCount = accessPoints.filter((a) => a.status === 'rogue').length;
  const openCount = accessPoints.filter(
    (a) => a.security === 'OPEN' || a.security === 'WEP'
  ).length;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            802.11 Access Point & Evil Twin Scanner
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            {accessPoints.length} beacons detected
            <span className="mx-1.5 text-zinc-600" aria-hidden="true">·</span>
            {rogueCount} unauthorized rogue APs
            <span className="mx-1.5 text-zinc-600" aria-hidden="true">·</span>
            {openCount} unencrypted hotspots
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#080B0A] border border-zinc-800 rounded-md p-0.5">
            {(
              [
                ['all', 'All Beacons'],
                ['rogue', 'Rogue / Flagged'],
                ['open', 'Unencrypted'],
                ['trusted', 'Pinned'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === key
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRescan}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/25 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Scanning Spectrum...' : 'Rescan RF Spectrum'}
          </button>
        </div>
      </div>

      {/* AP Table */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-800 bg-[#090D0C] text-zinc-400 font-medium">
                <th className="py-3 px-4">SSID / Vendor</th>
                <th className="py-3 px-4">BSSID (MAC)</th>
                <th className="py-3 px-4">Band / Ch</th>
                <th className="py-3 px-4 text-right">Signal</th>
                <th className="py-3 px-4">Cipher</th>
                <th className="py-3 px-4">Assessment</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    No access points match the active filter.
                  </td>
                </tr>
              ) : (
                filtered.map((ap) => {
                  const isRogue = ap.status === 'rogue';
                  const isQuarantined = ap.status === 'quarantined';
                  const isTrusted = ap.status === 'trusted';
                  return (
                    <tr
                      key={ap.bssid}
                      className="hover:bg-zinc-900/50 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <Wifi
                            className={`w-4 h-4 shrink-0 ${
                              isRogue
                                ? 'text-rose-400'
                                : isTrusted
                                ? 'text-emerald-400'
                                : 'text-zinc-400'
                            }`}
                          />
                          <div>
                            <div className="font-medium text-zinc-100">{ap.ssid}</div>
                            <div className="text-zinc-500">{ap.vendor}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-zinc-300">
                        {ap.bssid}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-zinc-400">
                        {ap.band} · Ch {ap.channel}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <span
                          className={
                            ap.rssi > -45
                              ? 'text-emerald-400'
                              : ap.rssi > -65
                              ? 'text-zinc-200'
                              : 'text-amber-400'
                          }
                        >
                          {ap.rssi} dBm
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <span
                          className={
                            ap.security === 'OPEN' || ap.security === 'WEP'
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }
                        >
                          {ap.security}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        {isRogue ? (
                          <div className="text-rose-400 font-medium">
                            Rogue Evil Twin · {ap.threatNote}
                          </div>
                        ) : isQuarantined ? (
                          <div className="text-zinc-400">
                            Quarantined · BSSID blocked from auto-association
                          </div>
                        ) : isTrusted ? (
                          <div className="text-emerald-400">
                            Pinned BSSID · Verified hardware fingerprint
                          </div>
                        ) : (
                          <div className="text-zinc-400">
                            {ap.threatNote || 'Unpinned public hotspot'}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {!isTrusted && !isQuarantined && (
                            <button
                              type="button"
                              onClick={() => onPinTrusted(ap.bssid)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-zinc-700 hover:border-emerald-500/50 text-zinc-200 rounded transition-colors cursor-pointer"
                            >
                              <Lock className="w-3 h-3" />
                              Pin BSSID
                            </button>
                          )}
                          {isTrusted && (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium px-2 py-1">
                              <Check className="w-3.5 h-3.5" />
                              Trusted
                            </span>
                          )}
                          {!isQuarantined && !isTrusted && (
                            <button
                              type="button"
                              onClick={() => onQuarantineRogue(ap.bssid)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 rounded transition-colors cursor-pointer"
                            >
                              <ShieldAlert className="w-3 h-3" />
                              Block AP
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
