import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Globe, ShieldOff } from 'lucide-react';
import { DnsAuditEntry, LanDevice } from '../types/security';

interface DeviceMitmViewProps {
  devices: LanDevice[];
  dnsAudits: DnsAuditEntry[];
  onIsolateDevice: (id: string) => void;
  onVerifyArp: (id: string) => void;
  onRunDnsAudit: () => void;
}

interface BrowserTelemetry {
  online: boolean;
  effectiveType: string;
  downlinkMbps: string;
  rttMs: string;
  secureContext: boolean;
}

export const DeviceMitmView: React.FC<DeviceMitmViewProps> = ({
  devices,
  dnsAudits,
  onIsolateDevice,
  onVerifyArp,
  onRunDnsAudit,
}) => {
  const [browserNet, setBrowserNet] = useState<BrowserTelemetry>({
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    effectiveType: '4g',
    downlinkMbps: 'N/A',
    rttMs: 'N/A',
    secureContext: typeof window !== 'undefined' ? window.isSecureContext : true,
  });

  useEffect(() => {
    const readTelemetry = () => {
      const nav = navigator as Navigator & {
        connection?: {
          effectiveType?: string;
          downlink?: number;
          rtt?: number;
        };
      };
      setBrowserNet({
        online: navigator.onLine,
        effectiveType: nav.connection?.effectiveType?.toUpperCase() || 'LINKED',
        downlinkMbps:
          typeof nav.connection?.downlink === 'number'
            ? `${nav.connection.downlink} Mbps`
            : 'Restricted by browser',
        rttMs:
          typeof nav.connection?.rtt === 'number'
            ? `${nav.connection.rtt} ms`
            : 'Restricted by browser',
        secureContext: window.isSecureContext,
      });
    };
    readTelemetry();
    window.addEventListener('online', readTelemetry);
    window.addEventListener('offline', readTelemetry);
    return () => {
      window.removeEventListener('online', readTelemetry);
      window.removeEventListener('offline', readTelemetry);
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Live Browser Link Diagnostics */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-zinc-100">
            Active Host Link Telemetry (Browser Runtime)
          </h2>
          <span className="text-xs text-zinc-400">
            Live Navigator NetworkInformation & TLS Context
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-3 border-t border-zinc-800/80 text-xs">
          <div>
            <div className="text-zinc-500">Interface State</div>
            <div className="font-mono font-semibold text-zinc-100 mt-1">
              {browserNet.online ? 'Connected' : 'Offline'}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Transport Profile</div>
            <div className="font-mono font-semibold text-zinc-100 mt-1">
              {browserNet.effectiveType}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Estimated Downlink</div>
            <div className="font-mono tabular-nums font-semibold text-zinc-100 mt-1">
              {browserNet.downlinkMbps}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Round-Trip Time</div>
            <div className="font-mono tabular-nums font-semibold text-zinc-100 mt-1">
              {browserNet.rttMs}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">HTTPS Secure Context</div>
            <div className="font-mono font-semibold text-emerald-400 mt-1">
              {browserNet.secureContext ? 'TLS Verified' : 'Unsecured'}
            </div>
          </div>
        </div>
      </div>

      {/* Real-Time LAN Device & ARP Spoofing Table */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-zinc-800">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Local Subnet Devices & ARP Integrity Monitor
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Detects gratuitous ARP spoofing, rogue gateway impersonation, and unauthorized LAN probes
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-zinc-400">
            {devices.filter((d) => d.riskLevel !== 'Nominal').length} flagged hosts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-800 bg-[#090D0C] text-zinc-400 font-medium">
                <th className="py-3 px-4">Host / Vendor</th>
                <th className="py-3 px-4">IPv4 Address</th>
                <th className="py-3 px-4">MAC Address</th>
                <th className="py-3 px-4 text-right">RTT</th>
                <th className="py-3 px-4">Risk State</th>
                <th className="py-3 px-4">Diagnostic Finding</th>
                <th className="py-3 px-4 text-right">Containment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {devices.map((dev) => (
                <tr key={dev.id} className="hover:bg-zinc-900/50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-medium text-zinc-100">{dev.hostname}</div>
                    <div className="text-zinc-500">
                      {dev.role} · {dev.vendor}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-zinc-200">
                    {dev.ip}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-zinc-400">
                    {dev.mac}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-300">
                    {dev.latencyMs} ms
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`font-medium ${
                        dev.isolated
                          ? 'text-zinc-400'
                          : dev.riskLevel === 'Critical'
                          ? 'text-rose-400'
                          : dev.riskLevel === 'Elevated'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {dev.isolated ? 'Isolated' : dev.riskLevel}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-zinc-400 max-w-xs">{dev.finding}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {!dev.arpVerified && !dev.isolated && (
                        <button
                          type="button"
                          onClick={() => onVerifyArp(dev.id)}
                          className="px-2.5 py-1.5 text-xs border border-zinc-700 hover:border-emerald-500/50 text-zinc-200 rounded transition-colors cursor-pointer"
                        >
                          Verify MAC
                        </button>
                      )}
                      {dev.role !== 'Gateway' && dev.role !== 'Mobile' && (
                        <button
                          type="button"
                          onClick={() => onIsolateDevice(dev.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border rounded transition-colors cursor-pointer ${
                            dev.isolated
                              ? 'border-zinc-700 bg-zinc-900 text-zinc-300'
                              : 'border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          <ShieldOff className="w-3 h-3" />
                          {dev.isolated ? 'Release' : 'Isolate'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* DNS Poisoning & MITM Integrity Table */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-zinc-800">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              DNS Poisoning & TLS MITM Cross-Verification
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Compares local DHCP UDP/53 answers against pinned DNS-over-HTTPS (1.1.1.1 / 9.9.9.9)
            </p>
          </div>
          <button
            type="button"
            onClick={onRunDnsAudit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 rounded-md transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            Run DoH Audit
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-800 bg-[#090D0C] text-zinc-400 font-medium">
                <th className="py-3 px-4">Queried Domain</th>
                <th className="py-3 px-4">Local Hotspot DNS</th>
                <th className="py-3 px-4">Pinned DoH Record</th>
                <th className="py-3 px-4">DNSSEC</th>
                <th className="py-3 px-4">Integrity</th>
                <th className="py-3 px-4 text-right">Checked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {dnsAudits.map((entry, idx) => (
                <tr key={`${entry.domain}-${idx}`} className="hover:bg-zinc-900/50">
                  <td className="py-3 px-4 font-mono text-zinc-100">{entry.domain}</td>
                  <td
                    className={`py-3 px-4 font-mono tabular-nums ${
                      entry.status === 'Poisoned' ? 'text-rose-400' : 'text-zinc-300'
                    }`}
                  >
                    {entry.localResponse}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-emerald-400">
                    {entry.dohResponse}
                  </td>
                  <td className="py-3 px-4 font-mono text-zinc-300">
                    {entry.dnssecValid ? 'RRSIG Valid' : 'Missing / Unsigned'}
                  </td>
                  <td className="py-3 px-4">
                    {entry.status === 'Verified' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Match Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        DNS Hijack Blocked
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-500">
                    {entry.timestamp}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
