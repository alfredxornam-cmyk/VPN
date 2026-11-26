import React, { useMemo, useState } from 'react';
import { Lock, Search, Server, Zap } from 'lucide-react';
import { PROXY_MESH_300 } from '../data/proxyServers';
import { ProxyProtocol, ProxyRegion, ProxyServer } from '../types/security';
import { ProxyChainMap, ProxyChainMode } from './ProxyChainMap';

interface ProxyMeshViewProps {
  activeProxy: ProxyServer;
  entryHopProxy: ProxyServer | null;
  relayHopProxy: ProxyServer | null;
  chainMode: ProxyChainMode;
  tunnelEncrypted: boolean;
  onSelectProxy: (server: ProxyServer) => void;
  onSelectEntryHop: (server: ProxyServer | null) => void;
  onSelectRelayHop: (server: ProxyServer | null) => void;
  onChangeChainMode: (mode: ProxyChainMode) => void;
  onToggleTunnel: () => void;
}

const REGIONS: Array<'All' | ProxyRegion> = [
  'All',
  'Privacy Havens',
  'Europe',
  'North America',
  'Asia-Pacific',
  'South America',
  'Middle East & Africa',
];

const PROTOCOLS: Array<'All' | ProxyProtocol> = [
  'All',
  'WireGuard',
  'ChaCha20-Poly1305',
  'Shadowsocks-AEAD',
  'OpenVPN-DCO',
];

export const ProxyMeshView: React.FC<ProxyMeshViewProps> = ({
  activeProxy,
  entryHopProxy,
  relayHopProxy,
  chainMode,
  tunnelEncrypted,
  onSelectProxy,
  onSelectEntryHop,
  onSelectRelayHop,
  onChangeChainMode,
  onToggleTunnel,
}) => {
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState<'All' | ProxyRegion>('All');
  const [protocol, setProtocol] = useState<'All' | ProxyProtocol>('All');
  const [sortBy, setSortBy] = useState<'latency' | 'load' | 'country'>('latency');
  const [onlyObfuscated, setOnlyObfuscated] = useState(false);

  const filteredServers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = PROXY_MESH_300.filter((srv) => {
      if (region !== 'All' && srv.region !== region) return false;
      if (protocol !== 'All' && srv.protocol !== protocol) return false;
      if (onlyObfuscated && !srv.obfuscated) return false;
      if (q) {
        const hay = `${srv.code} ${srv.city} ${srv.country} ${srv.endpoint} ${srv.protocol}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'latency') return a.latencyMs - b.latencyMs;
      if (sortBy === 'load') return a.loadPct - b.loadPct;
      return a.country.localeCompare(b.country) || a.city.localeCompare(b.city);
    });
  }, [search, region, protocol, sortBy, onlyObfuscated]);

  const handleFastestConnect = () => {
    const best = [...PROXY_MESH_300].sort((a, b) => a.latencyMs - b.latencyMs)[0];
    if (best) onSelectProxy(best);
  };

  const regionCounts = useMemo(() => {
    const map: Record<string, number> = { All: PROXY_MESH_300.length };
    for (const srv of PROXY_MESH_300) {
      map[srv.region] = (map[srv.region] || 0) + 1;
    }
    return map;
  }, []);

  const chainSummary = useMemo(() => {
    if (chainMode === 'triple' && entryHopProxy && relayHopProxy) {
      return `${entryHopProxy.city} (${entryHopProxy.code}) → ${relayHopProxy.city} (${relayHopProxy.code}) → ${activeProxy.city} (${activeProxy.code})`;
    }
    if (chainMode === 'double' && entryHopProxy) {
      return `${entryHopProxy.city} (${entryHopProxy.code}) → ${activeProxy.city} (${activeProxy.code})`;
    }
    return `${activeProxy.city}, ${activeProxy.country} (${activeProxy.code})`;
  }, [chainMode, entryHopProxy, relayHopProxy, activeProxy]);

  const combinedLatencyMs = useMemo(() => {
    let rtt = activeProxy.latencyMs;
    if (chainMode !== 'single' && entryHopProxy && entryHopProxy.id !== activeProxy.id) {
      rtt += entryHopProxy.latencyMs;
    }
    if (
      chainMode === 'triple' &&
      relayHopProxy &&
      relayHopProxy.id !== activeProxy.id &&
      relayHopProxy.id !== entryHopProxy?.id
    ) {
      rtt += relayHopProxy.latencyMs;
    }
    return rtt;
  }, [chainMode, entryHopProxy, relayHopProxy, activeProxy]);

  const handleMapSelectEntry = (srv: ProxyServer) => {
    onSelectEntryHop(srv);
    if (chainMode === 'single') {
      onChangeChainMode('double');
    }
  };

  const handleMapSelectRelay = (srv: ProxyServer) => {
    onSelectRelayHop(srv);
    if (chainMode !== 'triple') {
      onChangeChainMode('triple');
    }
  };

  return (
    <div className="space-y-6">
      {/* Active Tunnel Summary */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-zinc-400">
              Active Encrypted Proxy Mesh · {PROXY_MESH_300.length} Geolocated Global Nodes
            </div>
            <div className="text-base font-semibold text-zinc-100 mt-1 font-mono tabular-nums">
              {chainSummary}
            </div>
            <div className="text-xs text-zinc-400 mt-1 font-mono tabular-nums">
              Exit: {activeProxy.endpoint} ({activeProxy.lat.toFixed(4)}°, {activeProxy.lng.toFixed(4)}°) · Cipher:{' '}
              {activeProxy.protocol} · RTT: {combinedLatencyMs} ms · Load: {activeProxy.loadPct}%
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-zinc-700 bg-[#080B0A] p-0.5">
              {(
                [
                  ['single', '1-Hop'],
                  ['double', '2-Hop'],
                  ['triple', '3-Hop Chain'],
                ] as Array<[ProxyChainMode, string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeChainMode(mode)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    chainMode === mode
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleFastestConnect}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              Fastest Node
            </button>

            <button
              type="button"
              onClick={onToggleTunnel}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tunnelEncrypted
                  ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400 font-semibold'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              {tunnelEncrypted ? 'Tunnel Encrypted' : 'Enable Tunnel'}
            </button>
          </div>
        </div>
      </div>

      {/* Live Google Map of all 300 Proxy Nodes & Active Proxy Chain */}
      <ProxyChainMap
        servers={filteredServers}
        chainMode={chainMode}
        entryHop={entryHopProxy}
        relayHop={relayHopProxy}
        exitNode={activeProxy}
        onSelectExit={onSelectProxy}
        onSelectEntry={handleMapSelectEntry}
        onSelectRelay={handleMapSelectRelay}
      />

      {/* Filters & Search */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search 300 nodes by city, country, code, or IP..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#080B0A] border border-zinc-800 rounded-md text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
            />
          </div>

          <select
            value={protocol}
            onChange={(e) => setProtocol(e.target.value as 'All' | ProxyProtocol)}
            aria-label="Filter by proxy protocol"
            className="px-3 py-2 text-xs bg-[#080B0A] border border-zinc-800 rounded-md text-zinc-200 focus:outline-none focus:border-zinc-600"
          >
            {PROTOCOLS.map((p) => (
              <option key={p} value={p}>
                {p === 'All' ? 'All Ciphers' : p}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'latency' | 'load' | 'country')}
            aria-label="Sort proxy servers"
            className="px-3 py-2 text-xs bg-[#080B0A] border border-zinc-800 rounded-md text-zinc-200 focus:outline-none focus:border-zinc-600"
          >
            <option value="latency">Sort: Lowest Latency</option>
            <option value="load">Sort: Lowest Load</option>
            <option value="country">Sort: Country A–Z</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyObfuscated((v) => !v)}
            className={`px-3 py-2 text-xs font-medium border rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              onlyObfuscated
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-800 bg-[#080B0A] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Stealth Obfuscated Only
          </button>
        </div>

        {/* Region Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {REGIONS.map((reg) => (
            <button
              key={reg}
              type="button"
              onClick={() => setRegion(reg)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                region === reg
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
              }`}
            >
              {reg} <span className="text-zinc-500 tabular-nums">({regionCounts[reg] || 0})</span>
            </button>
          ))}
        </div>
      </div>

      {/* 300-Node Directory Table */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 border-b border-zinc-800 bg-[#090D0C] flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 tabular-nums">
          <span>
            Showing {filteredServers.length} of {PROXY_MESH_300.length} encrypted proxy servers
          </span>
          <span>Assign Exit, Entry (2-Hop), or Relay (3-Hop) on the map or table below</span>
        </div>

        <div className="max-h-[480px] overflow-y-auto overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#090D0C] border-b border-zinc-800 text-zinc-400 font-medium z-10">
              <tr>
                <th className="py-2.5 px-4">Node</th>
                <th className="py-2.5 px-4">Location & Coordinates</th>
                <th className="py-2.5 px-4">Endpoint</th>
                <th className="py-2.5 px-4">Protocol</th>
                <th className="py-2.5 px-4 text-right">Latency</th>
                <th className="py-2.5 px-4 text-right">Load</th>
                <th className="py-2.5 px-4 text-right">Route</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {filteredServers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    No proxy servers matched your filters.
                  </td>
                </tr>
              ) : (
                filteredServers.map((srv) => {
                  const isExit = activeProxy.id === srv.id;
                  const isEntry = chainMode !== 'single' && entryHopProxy?.id === srv.id;
                  const isRelay = chainMode === 'triple' && relayHopProxy?.id === srv.id;
                  return (
                    <tr
                      key={srv.id}
                      className={`transition-colors ${
                        isExit || isEntry || isRelay ? 'bg-emerald-500/8' : 'hover:bg-zinc-900/50'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono text-zinc-200 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <Server
                            className={`w-3.5 h-3.5 ${
                              isExit
                                ? 'text-emerald-400'
                                : isEntry
                                ? 'text-cyan-400'
                                : isRelay
                                ? 'text-amber-400'
                                : 'text-zinc-500'
                            }`}
                          />
                          {srv.code}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-zinc-100">{srv.city}</div>
                        <div className="text-zinc-500 font-mono tabular-nums text-[11px]">
                          {srv.country} · {srv.lat.toFixed(2)}°, {srv.lng.toFixed(2)}°
                        </div>
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-zinc-400">
                        {srv.endpoint}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-zinc-300">
                        {srv.protocol}
                        {srv.obfuscated ? ' · Stealth' : ''}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        <span
                          className={
                            srv.latencyMs < 40
                              ? 'text-emerald-400'
                              : srv.latencyMs < 110
                              ? 'text-zinc-200'
                              : 'text-amber-400'
                          }
                        >
                          {srv.latencyMs} ms
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-zinc-300">
                        {srv.loadPct}%
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {chainMode !== 'single' && srv.multiHopReady && (
                            <button
                              type="button"
                              onClick={() => handleMapSelectEntry(srv)}
                              className={`px-2 py-1 text-xs rounded border transition-colors cursor-pointer ${
                                isEntry
                                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                                  : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'
                              }`}
                            >
                              {isEntry ? 'Entry Active' : 'Set Entry'}
                            </button>
                          )}
                          {chainMode === 'triple' && srv.multiHopReady && (
                            <button
                              type="button"
                              onClick={() => handleMapSelectRelay(srv)}
                              className={`px-2 py-1 text-xs rounded border transition-colors cursor-pointer ${
                                isRelay
                                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                                  : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'
                              }`}
                            >
                              {isRelay ? 'Relay Active' : 'Set Relay'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectProxy(srv)}
                            className={`px-2.5 py-1 text-xs rounded border transition-colors cursor-pointer ${
                              isExit
                                ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300 font-medium'
                                : 'border-zinc-700 text-zinc-200 hover:border-emerald-500/50'
                            }`}
                          >
                            {isExit ? 'Connected' : 'Connect'}
                          </button>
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

