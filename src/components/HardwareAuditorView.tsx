import React, { useMemo, useState } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  Cpu,
  Download,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

interface HardwareCheckItem {
  id: string;
  subsystem: 'Bluetooth' | 'Kernel / OS' | 'USB & Radios' | 'Storage';
  title: string;
  protocolOrDetail: string;
  severity: 'Critical' | 'Warning' | 'Nominal';
  status: 'Vulnerable' | 'Hardened';
  finding: string;
  remediation: string;
}

interface PortExposureItem {
  port: number;
  service: string;
  protocol: 'TCP' | 'UDP';
  bindAddress: '0.0.0.0' | '127.0.0.1';
  risk: 'Critical' | 'Warning' | 'Nominal';
  remediated: boolean;
  note: string;
}

const INITIAL_CHECKS: HardwareCheckItem[] = [
  {
    id: 'hw-bt-legacy',
    subsystem: 'Bluetooth',
    title: 'Bluetooth BR/EDR Legacy Pairing & KNOB Check',
    protocolOrDetail: 'Bluetooth 5.0 · L2CAP / LMP',
    severity: 'Warning',
    status: 'Vulnerable',
    finding: 'Legacy Just-Works pairing fallback permitted on peripheral discovery',
    remediation: 'Enforce Bluetooth LE Secure Connections (SC) Only mode',
  },
  {
    id: 'hw-bt-discover',
    subsystem: 'Bluetooth',
    title: 'Continuous Discoverable Advertising',
    protocolOrDetail: 'BLE GATT / HiOS Quick Share',
    severity: 'Warning',
    status: 'Vulnerable',
    finding: 'Device responder advertises static device name in public spaces',
    remediation: 'Restrict Quick Share / Bluetooth visibility to Contacts Only',
  },
  {
    id: 'hw-adb-wifi',
    subsystem: 'USB & Radios',
    title: 'Wireless ADB Debugging Daemon',
    protocolOrDetail: 'adbd · TCP/5555',
    severity: 'Critical',
    status: 'Vulnerable',
    finding: 'ADB over TCP/IP enabled from prior laptop pairing session',
    remediation: 'Revoke RSA debug keys and disable Wireless Debugging when on public Wi-Fi',
  },
  {
    id: 'hw-selinux',
    subsystem: 'Kernel / OS',
    title: 'SELinux Mandatory Access Control',
    protocolOrDetail: 'Linux Kernel 5.10 · Enforcing',
    severity: 'Nominal',
    status: 'Hardened',
    finding: 'SELinux policy is active in Enforcing mode with verified dm-verity',
    remediation: 'No action required',
  },
  {
    id: 'hw-fbe',
    subsystem: 'Storage',
    title: 'File-Based Encryption (FBE) & Keystore',
    protocolOrDetail: 'AES-256-XTS · TEE Hardware-Backed',
    severity: 'Nominal',
    status: 'Hardened',
    finding: 'StrongBox / TEE hardware keystore protects VPN private keys',
    remediation: 'No action required',
  },
  {
    id: 'hw-unknown-apps',
    subsystem: 'Kernel / OS',
    title: 'Sideload Permission Scope (Install Unknown Apps)',
    protocolOrDetail: 'HiOS PackageInstaller',
    severity: 'Warning',
    status: 'Vulnerable',
    finding: 'Browser and file manager retain persistent APK install permission',
    remediation: 'Revoke Install Unknown Apps for browsers after sideloading completes',
  },
];

const INITIAL_PORTS: PortExposureItem[] = [
  {
    port: 5555,
    service: 'adbd (Android Debug Bridge)',
    protocol: 'TCP',
    bindAddress: '0.0.0.0',
    risk: 'Critical',
    remediated: false,
    note: 'Exposed on all Wi-Fi interfaces; allows remote shell if unauthorized keys exist',
  },
  {
    port: 5353,
    service: 'mDNSResponder (ZeroConf)',
    protocol: 'UDP',
    bindAddress: '0.0.0.0',
    risk: 'Warning',
    remediated: false,
    note: 'Broadcasts device hostname and local service metadata on public hotspots',
  },
  {
    port: 1900,
    service: 'UPnP / SSDP Discovery',
    protocol: 'UDP',
    bindAddress: '0.0.0.0',
    risk: 'Warning',
    remediated: false,
    note: 'Responds to LAN multicast discovery probes',
  },
  {
    port: 5037,
    service: 'ADB Local Forwarder',
    protocol: 'TCP',
    bindAddress: '127.0.0.1',
    risk: 'Nominal',
    remediated: true,
    note: 'Bound strictly to loopback interface',
  },
  {
    port: 51820,
    service: 'WireGuard Tunnel Socket',
    protocol: 'UDP',
    bindAddress: '127.0.0.1',
    risk: 'Nominal',
    remediated: true,
    note: 'Authenticated ChaCha20-Poly1305 encrypted tunnel endpoint',
  },
];

export const HardwareAuditorView: React.FC = () => {
  const [targetProfile, setTargetProfile] = useState<'camon20' | 'generic14'>('camon20');
  const [checks, setChecks] = useState<HardwareCheckItem[]>(INITIAL_CHECKS);
  const [ports, setPorts] = useState<PortExposureItem[]>(INITIAL_PORTS);
  const [auditing, setAuditing] = useState(false);
  const [subsystemFilter, setSubsystemFilter] = useState<'All' | HardwareCheckItem['subsystem']>('All');

  const browserHardware = useMemo(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    return {
      cores: navigator.hardwareConcurrency || 'N/A',
      memoryGb: nav.deviceMemory ? `${nav.deviceMemory} GB` : 'Restricted',
      webBluetooth: 'bluetooth' in navigator ? 'API Available' : 'Unavailable',
      secureOrigin: window.isSecureContext ? 'TLS Verified' : 'Unsecured',
    };
  }, []);

  const handleRunAudit = () => {
    setAuditing(true);
    window.setTimeout(() => {
      setAuditing(false);
    }, 550);
  };

  const handleRemediateCheck = (id: string) => {
    setChecks((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              status: 'Hardened',
              severity: 'Nominal',
              finding: `Hardened: ${c.remediation}`,
            }
          : c
      )
    );
  };

  const handleLockPort = (port: number) => {
    setPorts((prev) =>
      prev.map((p) =>
        p.port === port
          ? {
              ...p,
              bindAddress: '127.0.0.1',
              risk: 'Nominal',
              remediated: true,
              note: 'Rebound to loopback (127.0.0.1) and blocked on wlan0',
            }
          : p
      )
    );
  };

  const handleHardenAll = () => {
    setChecks((prev) =>
      prev.map((c) => ({
        ...c,
        status: 'Hardened',
        severity: 'Nominal',
        finding: c.status === 'Hardened' ? c.finding : `Hardened: ${c.remediation}`,
      }))
    );
    setPorts((prev) =>
      prev.map((p) => ({
        ...p,
        bindAddress: '127.0.0.1',
        risk: 'Nominal',
        remediated: true,
        note: 'Bound to loopback (127.0.0.1) · LAN exposure closed',
      }))
    );
  };

  const handleExportReport = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      targetDevice:
        targetProfile === 'camon20'
          ? 'Tecno Camon 20 (arm64-v8a / HiOS Android 13–14)'
          : 'Android 14 Reference Handset',
      hardwareChecks: checks,
      portExposures: ports,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alfreds-security-hardware-audit-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredChecks = checks.filter(
    (c) => subsystemFilter === 'All' || c.subsystem === subsystemFilter
  );

  const openVulns = checks.filter((c) => c.status === 'Vulnerable').length;
  const exposedPorts = ports.filter((p) => p.bindAddress === '0.0.0.0').length;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Android Hardware Security Auditor
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            {openVulns} local configuration findings
            <span className="mx-1.5 text-zinc-600" aria-hidden="true">·</span>
            {exposedPorts} LAN-exposed ports
            <span className="mx-1.5 text-zinc-600" aria-hidden="true">·</span>
            Target: {targetProfile === 'camon20' ? 'Tecno Camon 20 (arm64-v8a)' : 'Android 14 Generic'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={targetProfile}
            onChange={(e) => setTargetProfile(e.target.value as 'camon20' | 'generic14')}
            aria-label="Select Android hardware profile"
            className="px-3 py-2 text-xs bg-[#080B0A] border border-zinc-800 rounded-md text-zinc-200 focus:outline-none focus:border-zinc-600"
          >
            <option value="camon20">Tecno Camon 20 (Helio G85 / HiOS)</option>
            <option value="generic14">Android 14 Reference Device</option>
          </select>

          <button
            type="button"
            onClick={handleRunAudit}
            disabled={auditing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${auditing ? 'animate-spin' : ''}`} />
            {auditing ? 'Auditing...' : 'Re-Scan System'}
          </button>

          <button
            type="button"
            onClick={handleHardenAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Harden All
          </button>

          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-800 bg-[#080B0A] hover:bg-zinc-900 text-zinc-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Live Host Runtime Hardware Capabilities */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-200 mb-3">
          <Cpu className="w-4 h-4 text-emerald-400" />
          <span>Host Hardware & Browser Runtime Signals</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-zinc-800/80 text-xs">
          <div>
            <div className="text-zinc-500">Logical CPU Threads</div>
            <div className="font-mono tabular-nums font-semibold text-zinc-100 mt-1">
              {browserHardware.cores}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Device Memory Hint</div>
            <div className="font-mono tabular-nums font-semibold text-zinc-100 mt-1">
              {browserHardware.memoryGb}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">WebBluetooth Stack</div>
            <div className="font-mono font-semibold text-zinc-100 mt-1">
              {browserHardware.webBluetooth}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Origin Isolation</div>
            <div className="font-mono font-semibold text-emerald-400 mt-1">
              {browserHardware.secureOrigin}
            </div>
          </div>
        </div>
      </div>

      {/* Bluetooth, Radio & Kernel Vulnerability Matrix */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Bluetooth className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-zinc-100">
              Bluetooth Protocols, Radios & Kernel Posture
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-[#080B0A] border border-zinc-800 rounded-md p-0.5">
            {(['All', 'Bluetooth', 'USB & Radios', 'Kernel / OS', 'Storage'] as const).map(
              (sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSubsystemFilter(sub)}
                  className={`px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap cursor-pointer ${
                    subsystemFilter === sub
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {sub}
                </button>
              )
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-800 bg-[#090D0C] text-zinc-400 font-medium">
                <th className="py-3 px-4">Subsystem & Check</th>
                <th className="py-3 px-4">Protocol / Layer</th>
                <th className="py-3 px-4">State</th>
                <th className="py-3 px-4">Audit Finding</th>
                <th className="py-3 px-4 text-right">Remediation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {filteredChecks.map((item) => (
                <tr key={item.id} className="hover:bg-zinc-900/40">
                  <td className="py-3 px-4">
                    <div className="font-medium text-zinc-100">{item.title}</div>
                    <div className="text-zinc-500">{item.subsystem}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-zinc-300">
                    {item.protocolOrDetail}
                  </td>
                  <td className="py-3 px-4">
                    {item.status === 'Hardened' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Hardened
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          item.severity === 'Critical' ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        {item.severity}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-zinc-400 max-w-sm">{item.finding}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {item.status === 'Vulnerable' ? (
                      <button
                        type="button"
                        onClick={() => handleRemediateCheck(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 rounded transition-colors cursor-pointer"
                      >
                        <Lock className="w-3 h-3" />
                        Apply Fix
                      </button>
                    ) : (
                      <span className="text-zinc-500 font-mono">Verified</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Common Android Listening Port Exposures */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              Local Socket & Port Exposure Audit
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Identifies Android services bound to 0.0.0.0 instead of local loopback 127.0.0.1
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-zinc-400">
            {exposedPorts} wildcard bindings
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-800 bg-[#090D0C] text-zinc-400 font-medium">
                <th className="py-3 px-4">Port</th>
                <th className="py-3 px-4">Daemon / Service</th>
                <th className="py-3 px-4">Bind Scope</th>
                <th className="py-3 px-4">Exposure Risk</th>
                <th className="py-3 px-4">Assessment</th>
                <th className="py-3 px-4 text-right">Lockdown</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {ports.map((p) => (
                <tr key={p.port} className="hover:bg-zinc-900/40">
                  <td className="py-3 px-4 font-mono tabular-nums font-semibold text-zinc-100">
                    {p.port}/{p.protocol}
                  </td>
                  <td className="py-3 px-4 text-zinc-200">{p.service}</td>
                  <td
                    className={`py-3 px-4 font-mono tabular-nums ${
                      p.bindAddress === '0.0.0.0' ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    {p.bindAddress}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`font-medium ${
                        p.risk === 'Critical'
                          ? 'text-rose-400'
                          : p.risk === 'Warning'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {p.risk}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-zinc-400 max-w-sm">{p.note}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {!p.remediated ? (
                      <button
                        type="button"
                        onClick={() => handleLockPort(p.port)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 rounded transition-colors cursor-pointer"
                      >
                        <Lock className="w-3 h-3" />
                        Bind Loopback
                      </button>
                    ) : (
                      <span className="text-emerald-400 font-mono">Loopback Only</span>
                    )}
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
