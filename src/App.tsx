import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Cable,
  Cpu,
  Lock,
  Menu,
  Radar,
  Server,
  Shield,
  ShieldAlert,
  Smartphone,
  Unlock,
  Wifi,
  X,
} from 'lucide-react';
import { ApkBuilderView } from './components/ApkBuilderView';
import { BrandLogo } from './components/BrandLogo';
import { CountermeasuresView } from './components/CountermeasuresView';
import { DeviceMitmView } from './components/DeviceMitmView';
import { HardwareAuditorView } from './components/HardwareAuditorView';
import { HardwareLinkView } from './components/HardwareLinkView';
import { PacketGraph } from './components/PacketGraph';
import { ProxyChainMode } from './components/ProxyChainMap';
import { ProxyMeshView } from './components/ProxyMeshView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { WifiScannerView } from './components/WifiScannerView';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  HACKER_THEMES,
  INITIAL_ACCESS_POINTS,
  INITIAL_COUNTERMEASURES,
  INITIAL_DNS_AUDIT,
  INITIAL_LAN_DEVICES,
} from './data/networkBaseline';
import { PROXY_MESH_300 } from './data/proxyServers';
import {
  AccessPoint,
  AttackScenarioId,
  CountermeasureRule,
  DefenseEvent,
  DnsAuditEntry,
  GraphConfig,
  LanDevice,
  NavTab,
  PacketSample,
  ProxyServer,
} from './types/security';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'monitor', label: 'Packet Telemetry', icon: Activity },
  { id: 'wifi', label: 'Wi-Fi & Evil Twin', icon: Wifi },
  { id: 'devices', label: 'Devices & MITM', icon: Radar },
  { id: 'auditor', label: 'Hardware Auditor', icon: Cpu },
  { id: 'link', label: 'Hardware Link', icon: Cable },
  { id: 'proxies', label: '300-Node Proxy Mesh', icon: Server },
  { id: 'countermeasures', label: 'Countermeasures', icon: Shield },
  { id: 'apk', label: 'Packages & Transfer', icon: Smartphone },
];

function nowTimeStr(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function createSample(
  id: number,
  scenario: AttackScenarioId,
  tunnelEncrypted: boolean,
  threshold: number,
  rules: CountermeasureRule[]
): PacketSample {
  const pktSinkholeActive = rules.find((r) => r.id === 'cm-pkt-sinkhole')?.enabled ?? true;
  const arpLockActive = rules.find((r) => r.id === 'cm-arp-lock')?.enabled ?? true;
  const dohPinActive = rules.find((r) => r.id === 'cm-doh-pin')?.enabled ?? true;

  let baseKbps = 420 + Math.round(Math.sin(id * 0.45) * 140 + Math.random() * 160);
  let anomaly = 6 + Math.round(Math.random() * 14);
  let protocol: PacketSample['protocol'] = tunnelEncrypted ? 'WireGuard' : 'TLSv1.3';
  let sourceIp = '192.168.10.42';
  let destIp = tunnelEncrypted ? '185.134.19.88' : '142.250.187.205';
  let reason: string | undefined;

  if (scenario === 'packet_injection' && id % 3 !== 0) {
    baseKbps += 680;
    anomaly = pktSinkholeActive ? 74 + Math.round(Math.random() * 20) : 92;
    protocol = 'Raw-802.11';
    sourceIp = 'DE:AD:BE:EF:44:91';
    reason = pktSinkholeActive
      ? 'Injected RST/Deauth frame dropped by sinkhole'
      : 'Malformed 802.11 injection frame detected';
  } else if (scenario === 'dns_poisoning' && id % 4 === 0) {
    anomaly = 68 + Math.round(Math.random() * 22);
    protocol = 'DoH';
    sourceIp = '192.168.10.1';
    destIp = '198.51.100.244';
    reason = dohPinActive
      ? 'Forged UDP/53 response rejected; DoH pinned'
      : 'Local DNS mismatch detected';
  } else if (scenario === 'mitm_arp' && id % 3 === 1) {
    anomaly = 79 + Math.round(Math.random() * 16);
    protocol = 'ARP';
    sourceIp = '192.168.10.109';
    destIp = '192.168.10.1';
    reason = arpLockActive
      ? 'Gratuitous ARP spoof blocked by gateway lock'
      : 'Gateway MAC impersonation detected';
  } else if (scenario === 'evil_twin' && id % 4 === 2) {
    anomaly = 64 + Math.round(Math.random() * 24);
    protocol = 'Raw-802.11';
    sourceIp = 'DE:AD:BE:EF:44:91';
    reason = 'Rogue beacon RSSI anomaly on CorpNet-5G-Secure';
  }

  const flagged = anomaly >= threshold;
  const malformedCount = flagged ? Math.ceil(anomaly / 14) : 0;

  return {
    id,
    timestamp: nowTimeStr(),
    inboundKbps: baseKbps,
    encryptedKbps: tunnelEncrypted ? Math.round(baseKbps * 0.98) : Math.round(baseKbps * 0.62),
    malformedCount,
    anomalyScore: anomaly,
    protocol,
    sourceIp,
    destIp,
    flagged,
    reason,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('monitor');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const isOnline = useOnlineStatus();

  const [graphConfig, setGraphConfig] = useState<GraphConfig>({
    mode: 'waveform',
    themeId: 'emerald',
    refreshMs: 500,
    smooth: true,
    gridDensity: 'minimal',
    showAreaFill: true,
    showAnomalyMarkers: true,
    alertThreshold: 55,
    paused: false,
  });

  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const [tunnelEncrypted, setTunnelEncrypted] = useState(true);
  const [chainMode, setChainMode] = useState<ProxyChainMode>('triple');
  const [activeProxy, setActiveProxy] = useState<ProxyServer>(
    () => PROXY_MESH_300.find((p) => p.city === 'Zurich') || PROXY_MESH_300[0]
  );
  const [entryHopProxy, setEntryHopProxy] = useState<ProxyServer | null>(
    () => PROXY_MESH_300.find((p) => p.city === 'Reykjavik') || PROXY_MESH_300[1]
  );
  const [relayHopProxy, setRelayHopProxy] = useState<ProxyServer | null>(
    () => PROXY_MESH_300.find((p) => p.city === 'Amsterdam') || PROXY_MESH_300[2]
  );

  const [scenario, setScenario] = useState<AttackScenarioId>('baseline');
  const [accessPoints, setAccessPoints] = useState<AccessPoint[]>(INITIAL_ACCESS_POINTS);
  const [scanningWifi, setScanningWifi] = useState(false);
  const [devices, setDevices] = useState<LanDevice[]>(INITIAL_LAN_DEVICES);
  const [dnsAudits, setDnsAudits] = useState<DnsAuditEntry[]>(INITIAL_DNS_AUDIT);
  const [rules, setRules] = useState<CountermeasureRule[]>(INITIAL_COUNTERMEASURES);
  const [events, setEvents] = useState<DefenseEvent[]>([
    {
      id: 'ev-init-1',
      timestamp: nowTimeStr(),
      severity: 'Info',
      vector: 'WireGuard ChaCha20-Poly1305 tunnel established',
      action: 'All hotspot egress encrypted',
      source: 'Zurich (CH-01)',
    },
    {
      id: 'ev-init-2',
      timestamp: nowTimeStr(),
      severity: 'Warning',
      vector: 'Evil Twin beacon detected on Channel 11',
      action: 'Auto-association blocked',
      source: 'DE:AD:BE:EF:44:91',
    },
  ]);

  const sampleIdRef = useRef(36);
  const [samples, setSamples] = useState<PacketSample[]>(() =>
    Array.from({ length: 36 }).map((_, idx) =>
      createSample(idx + 1, 'baseline', true, 55, INITIAL_COUNTERMEASURES)
    )
  );

  const pushDefenseEvent = useCallback(
    (severity: DefenseEvent['severity'], vector: string, action: string, source: string) => {
      setEvents((prev) => [
        {
          id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowTimeStr(),
          severity,
          vector,
          action,
          source,
        },
        ...prev.slice(0, 49),
      ]);
    },
    []
  );

  // Real-time packet sampling loop
  useEffect(() => {
    if (graphConfig.paused) return;
    const timer = window.setInterval(() => {
      sampleIdRef.current += 1;
      const next = createSample(
        sampleIdRef.current,
        scenario,
        tunnelEncrypted,
        graphConfig.alertThreshold,
        rules
      );
      setSamples((prev) => [...prev.slice(-39), next]);
    }, graphConfig.refreshMs);
    return () => window.clearInterval(timer);
  }, [
    graphConfig.paused,
    graphConfig.refreshMs,
    graphConfig.alertThreshold,
    scenario,
    tunnelEncrypted,
    rules,
  ]);

  const handleScenarioChange = (nextScenario: AttackScenarioId) => {
    setScenario(nextScenario);
    if (nextScenario === 'dns_poisoning') {
      setDnsAudits((prev) => [
        {
          domain: 'auth.corporate-sso.example',
          localResponse: '203.0.113.66 (Spoofed)',
          dohResponse: '104.18.22.41',
          dnssecValid: false,
          status: 'Poisoned',
          timestamp: nowTimeStr(),
        },
        ...prev.slice(0, 7),
      ]);
      pushDefenseEvent(
        'Critical',
        'UDP/53 DNS cache poisoning attempt detected',
        'Dropped spoofed record; forced DoH resolver',
        '192.168.10.1'
      );
    } else if (nextScenario === 'mitm_arp') {
      setDevices((prev) =>
        prev.map((d) =>
          d.id === 'dev-rogue'
            ? {
                ...d,
                riskLevel: 'Critical',
                finding: 'Active ARP spoofing attempt claiming gateway 192.168.10.1',
              }
            : d
        )
      );
      pushDefenseEvent(
        'Critical',
        'Gratuitous ARP gateway impersonation intercepted',
        'Gateway MAC locked; offending host flagged',
        'B8:27:EB:93:10:55'
      );
    } else if (nextScenario === 'packet_injection') {
      pushDefenseEvent(
        'Critical',
        'Malformed 802.11 deauth & TCP RST injection burst',
        'Malformed Packet Sinkhole engaged',
        'DE:AD:BE:EF:44:91'
      );
    } else if (nextScenario === 'evil_twin') {
      pushDefenseEvent(
        'Warning',
        'Evil Twin probe mimicking CorpNet-5G-Secure',
        'Pinned BSSID enforced; rogue beacon quarantined',
        'DE:AD:BE:EF:44:91'
      );
    } else {
      pushDefenseEvent(
        'Info',
        'Threat simulation cleared; baseline monitoring resumed',
        'Tunnel nominal',
        activeProxy.code
      );
    }
  };

  const handleWifiRescan = () => {
    setScanningWifi(true);
    window.setTimeout(() => {
      setAccessPoints((prev) =>
        prev.map((ap) => ({
          ...ap,
          rssi: Math.max(-88, Math.min(-28, ap.rssi + Math.round((Math.random() - 0.5) * 6))),
        }))
      );
      setScanningWifi(false);
      pushDefenseEvent(
        'Info',
        '802.11 RF spectrum sweep completed',
        'Verified pinned BSSID integrity',
        'wlan0'
      );
    }, 650);
  };

  const handlePinTrustedAp = (bssid: string) => {
    setAccessPoints((prev) =>
      prev.map((ap) =>
        ap.bssid === bssid ? { ...ap, status: 'trusted', threatNote: undefined } : ap
      )
    );
    pushDefenseEvent('Info', `BSSID ${bssid} pinned as trusted AP`, 'Added to allowlist', bssid);
  };

  const handleQuarantineAp = (bssid: string) => {
    setAccessPoints((prev) =>
      prev.map((ap) => (ap.bssid === bssid ? { ...ap, status: 'quarantined' } : ap))
    );
    pushDefenseEvent(
      'Warning',
      `Unauthorized AP ${bssid} quarantined`,
      'Blocked from Wi-Fi auto-join',
      bssid
    );
  };

  const handleIsolateDevice = (id: string) => {
    setDevices((prev) =>
      prev.map((d) => (d.id === id ? { ...d, isolated: !d.isolated } : d))
    );
    const dev = devices.find((d) => d.id === id);
    if (dev) {
      pushDefenseEvent(
        dev.isolated ? 'Info' : 'Warning',
        `${dev.isolated ? 'Released' : 'Isolated'} LAN host ${dev.ip}`,
        dev.isolated ? 'Firewall drop rule removed' : 'Inbound/outbound frames dropped',
        dev.mac
      );
    }
  };

  const handleVerifyArp = (id: string) => {
    setDevices((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              arpVerified: true,
              riskLevel: 'Nominal',
              finding: 'Hardware MAC verified by operator',
            }
          : d
      )
    );
  };

  const handleRunDnsAudit = () => {
    setDnsAudits((prev) => [
      {
        domain: 'cloud-vault.internal.example',
        localResponse: '104.21.48.19',
        dohResponse: '104.21.48.19',
        dnssecValid: true,
        status: 'Verified',
        timestamp: nowTimeStr(),
      },
      ...prev.slice(0, 7),
    ]);
    pushDefenseEvent(
      'Info',
      'DNS-over-HTTPS cross-verification passed',
      'Zero cache discrepancies detected',
      '1.1.1.1 / DoH'
    );
  };

  const handleToggleRule = (id: string) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const handleExecuteActiveSweep = () => {
    setRules((prev) =>
      prev.map((r) => ({
        ...r,
        enabled: true,
        triggeredCount: r.triggeredCount + 1,
      }))
    );
    setTunnelEncrypted(true);
    pushDefenseEvent(
      'Info',
      'Full defensive posture verification enforced',
      'All 6 countermeasures armed & tunnel locked',
      "Alfred's Security Core"
    );
  };

  const theme = HACKER_THEMES[graphConfig.themeId];
  const latestSample = samples[samples.length - 1];
  const flaggedCount = useMemo(
    () => samples.filter((s) => s.flagged).length,
    [samples]
  );
  const armedRulesCount = rules.filter((r) => r.enabled).length;
  const activeTabMeta = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen bg-[#080B0A] text-zinc-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-30 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 bg-[#0A0F0E] border-r border-zinc-800/90 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-4 border-b border-zinc-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo sizeClass="w-7 h-7" roundedClass="rounded" />
            <span className="font-display text-base font-bold tracking-tight text-zinc-100 whitespace-nowrap truncate">
              Alfred&apos;s Security
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1.5 text-zinc-400 hover:text-zinc-100"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-zinc-800/90 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? theme.textAccentClass : 'text-zinc-500'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-800 text-xs space-y-2.5">
          <PWAInstallButton compact />
          <div>
            <div className="text-zinc-500">Active Exit Node</div>
            <div className="font-mono text-zinc-200 truncate mt-0.5">
              {activeProxy.city} ({activeProxy.code}) · {activeProxy.latencyMs}ms
            </div>
            <div className="text-zinc-500 font-mono tabular-nums mt-0.5">
              {PROXY_MESH_300.length} global nodes indexed
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {gmpQuotaExceeded && (
          <div
            role="alert"
            className="sticky top-0 z-50 px-4 py-2.5 bg-amber-950/95 border-b border-amber-500/40 text-amber-200 text-xs flex items-center justify-between gap-3"
          >
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-100 hover:text-white"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
            <button
              type="button"
              onClick={() => setGmpQuotaExceeded(false)}
              aria-label="Dismiss Google Maps quota warning"
              className="p-1 text-amber-300 hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Top Bar Contract: Breadcrumb on left + 1 Primary Action on right */}
        <header className="h-14 px-4 sm:px-6 border-b border-zinc-800 bg-[#0A0F0E] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 text-zinc-400 hover:text-zinc-100 border border-zinc-800 rounded"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm truncate">
              <span className="text-zinc-500">Alfred&apos;s Security</span>
              <span className="text-zinc-600" aria-hidden="true">/</span>
              <span className="font-medium text-zinc-100 truncate">
                {activeTabMeta.label}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !tunnelEncrypted;
              setTunnelEncrypted(next);
              pushDefenseEvent(
                next ? 'Info' : 'Warning',
                next
                  ? `Encrypted tunnel engaged via ${activeProxy.city}`
                  : 'Encrypted tunnel paused by operator',
                next ? 'ChaCha20-Poly1305 active' : 'Local interface exposed',
                activeProxy.code
              );
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tunnelEncrypted
                ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                : 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30'
            }`}
          >
            {tunnelEncrypted ? (
              <>
                <Lock className="w-3.5 h-3.5" />
                Tunnel Encrypted
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5" />
                Enable Encryption
              </>
            )}
          </button>
        </header>

        {/* Viewport Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1360px] w-full mx-auto space-y-6">
          {activeTab === 'monitor' && (
            <>
              {/* 4-Column Telemetry Metrics Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
                  <div className="text-xs text-zinc-400">Encrypted Throughput</div>
                  <div className="text-xl font-semibold font-mono tabular-nums text-zinc-100 mt-1">
                    {latestSample ? `${latestSample.encryptedKbps} Kbps` : '0 Kbps'}
                  </div>
                  <div className="text-xs text-zinc-500 mt-1 tabular-nums">
                    {tunnelEncrypted ? activeProxy.protocol : 'Plaintext Warning'}
                  </div>
                </div>

                <div className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
                  <div className="text-xs text-zinc-400">Proxy Exit Node</div>
                  <div className="text-xl font-semibold font-mono tabular-nums text-zinc-100 mt-1 truncate">
                    {activeProxy.city} ({activeProxy.code})
                  </div>
                  <div className="text-xs text-zinc-500 mt-1 font-mono tabular-nums">
                    RTT {activeProxy.latencyMs} ms · {PROXY_MESH_300.length} nodes
                  </div>
                </div>

                <div className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
                  <div className="text-xs text-zinc-400">Flagged Injections</div>
                  <div
                    className={`text-xl font-semibold font-mono tabular-nums mt-1 ${
                      flaggedCount > 0 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {flaggedCount} Frames
                  </div>
                  <div className="text-xs text-zinc-500 mt-1 tabular-nums">
                    Anomaly index {latestSample?.anomalyScore ?? 0}%
                  </div>
                </div>

                <div className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
                  <div className="text-xs text-zinc-400">Active Defenses</div>
                  <div className="text-xl font-semibold font-mono tabular-nums text-zinc-100 mt-1">
                    {armedRulesCount} / {rules.length} Armed
                  </div>
                  <div className="text-xs text-zinc-500 mt-1">
                    DoH + ARP Lock + Sinkhole
                  </div>
                </div>
              </div>

              {/* Attack Simulation Testbed Strip */}
              <div className="border border-zinc-800 bg-[#0D1211] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="font-medium text-zinc-200">
                    Intrusion Testbed Simulation:
                  </span>
                  <span className="text-zinc-400">
                    Inject live threat vectors to test real-time detection
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['baseline', 'Normal Baseline'],
                      ['evil_twin', 'Evil Twin AP'],
                      ['packet_injection', 'Packet Injection'],
                      ['dns_poisoning', 'DNS Poisoning'],
                      ['mitm_arp', 'ARP MITM'],
                    ] as Array<[AttackScenarioId, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleScenarioChange(id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                        scenario === id
                          ? id === 'baseline'
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                            : 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                          : 'border-zinc-800 bg-[#080B0A] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Customizable Packet Graph */}
              <PacketGraph
                samples={samples}
                config={graphConfig}
                onChangeConfig={(patch) =>
                  setGraphConfig((prev) => ({ ...prev, ...patch }))
                }
                tunnelEncrypted={tunnelEncrypted}
              />

              {/* Live Inspected Frames Table */}
              <section className="border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-zinc-100">
                    Recent Packet Stream & Deep Frame Inspection
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-zinc-400">
                    Showing latest 10 captured windows
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-800 bg-[#090D0C] text-zinc-400 font-medium">
                        <th className="py-2.5 px-4">Timestamp</th>
                        <th className="py-2.5 px-4">Protocol</th>
                        <th className="py-2.5 px-4">Source</th>
                        <th className="py-2.5 px-4">Destination</th>
                        <th className="py-2.5 px-4 text-right">Throughput</th>
                        <th className="py-2.5 px-4 text-right">Anomaly</th>
                        <th className="py-2.5 px-4">Verdict</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70 font-mono">
                      {[...samples]
                        .reverse()
                        .slice(0, 10)
                        .map((s) => (
                          <tr key={s.id} className="hover:bg-zinc-900/40">
                            <td className="py-2.5 px-4 tabular-nums text-zinc-400">
                              {s.timestamp}
                            </td>
                            <td className="py-2.5 px-4 text-zinc-200">{s.protocol}</td>
                            <td className="py-2.5 px-4 tabular-nums text-zinc-300">
                              {s.sourceIp}
                            </td>
                            <td className="py-2.5 px-4 tabular-nums text-zinc-400">
                              {s.destIp}
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums text-zinc-200">
                              {s.inboundKbps} Kbps
                            </td>
                            <td
                              className={`py-2.5 px-4 text-right tabular-nums font-semibold ${
                                s.flagged ? 'text-rose-400' : 'text-emerald-400'
                              }`}
                            >
                              {s.anomalyScore}%
                            </td>
                            <td className="py-2.5 px-4 font-sans">
                              {s.flagged ? (
                                <span className="text-rose-400 font-medium">
                                  {s.reason || 'Dropped · Threshold exceeded'}
                                </span>
                              ) : (
                                <span className="text-zinc-400">
                                  Nominal · Encrypted integrity OK
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {activeTab === 'wifi' && (
            <WifiScannerView
              accessPoints={accessPoints}
              scanning={scanningWifi}
              onRescan={handleWifiRescan}
              onPinTrusted={handlePinTrustedAp}
              onQuarantineRogue={handleQuarantineAp}
            />
          )}

          {activeTab === 'devices' && (
            <DeviceMitmView
              devices={devices}
              dnsAudits={dnsAudits}
              onIsolateDevice={handleIsolateDevice}
              onVerifyArp={handleVerifyArp}
              onRunDnsAudit={handleRunDnsAudit}
            />
          )}

          {activeTab === 'auditor' && <HardwareAuditorView />}

          {activeTab === 'link' && <HardwareLinkView />}

          {activeTab === 'proxies' && (
            <ProxyMeshView
              activeProxy={activeProxy}
              entryHopProxy={entryHopProxy}
              relayHopProxy={relayHopProxy}
              chainMode={chainMode}
              tunnelEncrypted={tunnelEncrypted}
              onSelectProxy={(srv) => {
                setActiveProxy(srv);
                setTunnelEncrypted(true);
                pushDefenseEvent(
                  'Info',
                  `Switched encrypted exit node to ${srv.city} (${srv.code})`,
                  `Protocol ${srv.protocol}`,
                  srv.endpoint
                );
              }}
              onSelectEntryHop={(srv) => setEntryHopProxy(srv)}
              onSelectRelayHop={(srv) => setRelayHopProxy(srv)}
              onChangeChainMode={(mode) => setChainMode(mode)}
              onToggleTunnel={() => setTunnelEncrypted((v) => !v)}
            />
          )}

          {activeTab === 'countermeasures' && (
            <CountermeasuresView
              rules={rules}
              events={events}
              onToggleRule={handleToggleRule}
              onExecuteActiveSweep={handleExecuteActiveSweep}
              onClearLog={() => setEvents([])}
            />
          )}

          {activeTab === 'apk' && <ApkBuilderView />}
        </main>
      </div>

      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 rounded-md border border-amber-500/40 bg-[#0D1211] px-3 py-2 text-xs font-medium text-amber-300 shadow-lg">
          Offline Mode — Cached console & local tools active
        </div>
      )}
    </div>
  );
}
