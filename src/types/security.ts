export type NavTab =
  | 'monitor'
  | 'wifi'
  | 'devices'
  | 'auditor'
  | 'link'
  | 'proxies'
  | 'countermeasures'
  | 'apk';

export type HackerThemeId = 'emerald' | 'amber' | 'crimson' | 'cyan';

export interface HackerTheme {
  id: HackerThemeId;
  name: string;
  primary: string;
  secondary: string;
  warning: string;
  danger: string;
  grid: string;
  surfaceTint: string;
  textAccentClass: string;
  borderAccentClass: string;
  bgAccentClass: string;
  ringAccentClass: string;
}

export type GraphMode = 'waveform' | 'spectrum' | 'scatter' | 'radar';
export type GridDensity = 'dense' | 'minimal' | 'off';

export interface GraphConfig {
  mode: GraphMode;
  themeId: HackerThemeId;
  refreshMs: 100 | 250 | 500 | 1000;
  smooth: boolean;
  gridDensity: GridDensity;
  showAreaFill: boolean;
  showAnomalyMarkers: boolean;
  alertThreshold: number; // 0-100 anomaly threshold
  paused: boolean;
}

export type AttackScenarioId =
  | 'baseline'
  | 'evil_twin'
  | 'packet_injection'
  | 'dns_poisoning'
  | 'mitm_arp';

export interface PacketSample {
  id: number;
  timestamp: string;
  inboundKbps: number;
  encryptedKbps: number;
  malformedCount: number;
  anomalyScore: number; // 0..100
  protocol: 'TLSv1.3' | 'WireGuard' | 'DoH' | 'ARP' | 'ICMP' | 'Raw-802.11';
  sourceIp: string;
  destIp: string;
  flagged: boolean;
  reason?: string;
}

export type WifiSecurityType = 'WPA3-SAE' | 'WPA2-PSK' | 'WPA2-Enterprise' | 'OPEN' | 'WEP';

export interface AccessPoint {
  bssid: string;
  ssid: string;
  channel: number;
  band: '2.4 GHz' | '5 GHz' | '6 GHz';
  rssi: number;
  security: WifiSecurityType;
  vendor: string;
  status: 'trusted' | 'unverified' | 'rogue' | 'quarantined';
  threatNote?: string;
  clients: number;
}

export interface LanDevice {
  id: string;
  ip: string;
  mac: string;
  hostname: string;
  vendor: string;
  role: 'Gateway' | 'Workstation' | 'Mobile' | 'Unknown';
  latencyMs: number;
  arpVerified: boolean;
  riskLevel: 'Nominal' | 'Elevated' | 'Critical';
  finding: string;
  isolated: boolean;
}

export interface DnsAuditEntry {
  domain: string;
  localResponse: string;
  dohResponse: string;
  dnssecValid: boolean;
  status: 'Verified' | 'Poisoned';
  timestamp: string;
}

export type ProxyRegion =
  | 'North America'
  | 'Europe'
  | 'Asia-Pacific'
  | 'South America'
  | 'Middle East & Africa'
  | 'Privacy Havens';

export type ProxyProtocol = 'WireGuard' | 'ChaCha20-Poly1305' | 'Shadowsocks-AEAD' | 'OpenVPN-DCO';

export interface ProxyServer {
  id: string;
  code: string;
  city: string;
  country: string;
  region: ProxyRegion;
  endpoint: string;
  protocol: ProxyProtocol;
  latencyMs: number;
  loadPct: number;
  multiHopReady: boolean;
  obfuscated: boolean;
  lat: number;
  lng: number;
}

export interface CountermeasureRule {
  id: string;
  name: string;
  category: 'Encryption' | 'Deception' | 'Containment' | 'Protocol';
  description: string;
  enabled: boolean;
  triggeredCount: number;
}

export interface DefenseEvent {
  id: string;
  timestamp: string;
  severity: 'Info' | 'Warning' | 'Critical';
  vector: string;
  action: string;
  source: string;
}

export interface ApkBuildConfig {
  appName: string;
  packageName: string;
  versionName: string;
  minSdk: number;
  targetSdk: number;
  includeVpnTunnel: boolean;
  includeWifiScanner: boolean;
  includeDohPinning: boolean;
  includeArpWatchdog: boolean;
  includePgpMessaging: boolean;
  defaultCipher: 'ChaCha20-Poly1305' | 'AES-256-GCM';
}
