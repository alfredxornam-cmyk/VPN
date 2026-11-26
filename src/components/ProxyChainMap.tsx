import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MarkerClusterer, type Marker, type Renderer } from '@googlemaps/markerclusterer';
import { Crosshair, Globe2, Route } from 'lucide-react';
import { ProxyServer } from '../types/security';

export type ProxyChainMode = 'single' | 'double' | 'triple';

interface ProxyChainMapProps {
  servers: ProxyServer[];
  chainMode: ProxyChainMode;
  entryHop: ProxyServer | null;
  relayHop: ProxyServer | null;
  exitNode: ProxyServer;
  onSelectExit: (server: ProxyServer) => void;
  onSelectEntry: (server: ProxyServer) => void;
  onSelectRelay: (server: ProxyServer) => void;
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const DEFAULT_CENTER = { lat: 28, lng: 8 };
const DEFAULT_ZOOM = 2;

function getChainNodes(
  chainMode: ProxyChainMode,
  entryHop: ProxyServer | null,
  relayHop: ProxyServer | null,
  exitNode: ProxyServer
): Array<{ role: 'Entry' | 'Relay' | 'Exit'; server: ProxyServer }> {
  if (chainMode === 'triple') {
    const hops: Array<{ role: 'Entry' | 'Relay' | 'Exit'; server: ProxyServer }> = [];
    if (entryHop && entryHop.id !== exitNode.id) {
      hops.push({ role: 'Entry', server: entryHop });
    }
    if (relayHop && relayHop.id !== exitNode.id && relayHop.id !== entryHop?.id) {
      hops.push({ role: 'Relay', server: relayHop });
    }
    hops.push({ role: 'Exit', server: exitNode });
    return hops;
  }
  if (chainMode === 'double' && entryHop && entryHop.id !== exitNode.id) {
    return [
      { role: 'Entry', server: entryHop },
      { role: 'Exit', server: exitNode },
    ];
  }
  return [{ role: 'Exit', server: exitNode }];
}

function haversineKm(a: ProxyServer, b: ProxyServer): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return Math.round(2 * r * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

interface ViewportControllerProps {
  chainNodes: Array<{ role: 'Entry' | 'Relay' | 'Exit'; server: ProxyServer }>;
  fitTrigger: number;
  resetTrigger: number;
}

const MapViewportController: React.FC<ViewportControllerProps> = ({
  chainNodes,
  fitTrigger,
  resetTrigger,
}) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core');

  useEffect(() => {
    if (!map || !coreLib || fitTrigger === 0 || chainNodes.length === 0) return;
    if (chainNodes.length === 1) {
      const only = chainNodes[0].server;
      map.panTo({ lat: only.lat, lng: only.lng });
      map.setZoom(6);
      return;
    }
    const bounds = new coreLib.LatLngBounds();
    for (const hop of chainNodes) {
      bounds.extend({ lat: hop.server.lat, lng: hop.server.lng });
    }
    map.fitBounds(bounds, { top: 64, right: 64, bottom: 64, left: 64 });
  }, [map, coreLib, fitTrigger, chainNodes]);

  useEffect(() => {
    if (!map || resetTrigger === 0) return;
    map.setCenter(DEFAULT_CENTER);
    map.setZoom(DEFAULT_ZOOM);
  }, [map, resetTrigger]);

  return null;
};

interface PolylineProps {
  chainNodes: Array<{ role: 'Entry' | 'Relay' | 'Exit'; server: ProxyServer }>;
}

const ProxyChainPolyline: React.FC<PolylineProps> = ({ chainNodes }) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !mapsLib || chainNodes.length < 2) return;

    const path = chainNodes.map((h) => ({ lat: h.server.lat, lng: h.server.lng }));
    const polyline = new mapsLib.Polyline({
      path,
      geodesic: true,
      strokeColor: '#10b981',
      strokeOpacity: 0.92,
      strokeWeight: 2.5,
      icons: [
        {
          icon: {
            path: 'M 0,-2 L 1.5,2 L 0,1 L -1.5,2 Z',
            scale: 3,
            strokeColor: '#34d399',
            fillColor: '#34d399',
            fillOpacity: 1,
          },
          offset: '50%',
          repeat: '110px',
        },
      ],
    });

    polyline.setMap(map);
    return () => {
      polyline.setMap(null);
    };
  }, [map, mapsLib, chainNodes]);

  return null;
};

interface ClusteredNodesProps {
  servers: ProxyServer[];
  chainNodes: Array<{ role: 'Entry' | 'Relay' | 'Exit'; server: ProxyServer }>;
  selectedId: string | null;
  onSelectMarker: (server: ProxyServer) => void;
  onClearSelection: () => void;
  chainMode: ProxyChainMode;
  onSelectExit: (server: ProxyServer) => void;
  onSelectEntry: (server: ProxyServer) => void;
  onSelectRelay: (server: ProxyServer) => void;
}

const ClusteredProxyMarkers: React.FC<ClusteredNodesProps> = ({
  servers,
  chainNodes,
  selectedId,
  onSelectMarker,
  onClearSelection,
  chainMode,
  onSelectExit,
  onSelectEntry,
  onSelectRelay,
}) => {
  const map = useMap();
  const markerLib = useMapsLibrary('marker');
  const [clusterMarkers, setClusterMarkers] = useState<Record<string, Marker>>({});
  const [chainMarkers, setChainMarkers] = useState<Record<string, Marker>>({});

  const chainRoleById = useMemo(() => {
    const lookup: Record<string, 'Entry' | 'Relay' | 'Exit'> = {};
    for (const hop of chainNodes) {
      lookup[hop.server.id] = hop.role;
    }
    return lookup;
  }, [chainNodes]);

  const nonChainServers = useMemo(
    () => servers.filter((srv) => !chainRoleById[srv.id]),
    [servers, chainRoleById]
  );

  const selectedServer = useMemo(() => {
    if (!selectedId) return null;
    return (
      servers.find((s) => s.id === selectedId) ||
      chainNodes.find((h) => h.server.id === selectedId)?.server ||
      null
    );
  }, [servers, chainNodes, selectedId]);

  const clusterRenderer = useMemo<Renderer | null>(() => {
    if (!markerLib) return null;
    return {
      render({ count, position }) {
        const el = document.createElement('div');
        el.className =
          'flex items-center justify-center rounded-full font-mono text-[11px] font-bold text-emerald-200 bg-[#08130f]/95 border border-emerald-400/70 shadow-lg select-none cursor-pointer';
        const size = count >= 50 ? 40 : count >= 15 ? 34 : 28;
        el.style.width = `${size}px`;
        el.style.height = `${size}px`;
        el.textContent = String(count);
        return new markerLib.AdvancedMarkerElement({
          position,
          content: el,
          zIndex: 800 + count,
        });
      },
    };
  }, [markerLib]);

  const clusterer = useMemo(() => {
    if (!map || !clusterRenderer) return null;
    return new MarkerClusterer({ map, renderer: clusterRenderer });
  }, [map, clusterRenderer]);

  useEffect(() => {
    return () => {
      clusterer?.clearMarkers();
    };
  }, [clusterer]);

  const setClusterMarkerRef = useCallback((marker: Marker | null, id: string) => {
    setClusterMarkers((prev) => {
      if ((marker && prev[id] === marker) || (!marker && !prev[id])) return prev;
      if (marker) return { ...prev, [id]: marker };
      const { [id]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const setChainMarkerRef = useCallback((marker: Marker | null, id: string) => {
    setChainMarkers((prev) => {
      if ((marker && prev[id] === marker) || (!marker && !prev[id])) return prev;
      if (marker) return { ...prev, [id]: marker };
      const { [id]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  useEffect(() => {
    if (!clusterer) return;
    clusterer.clearMarkers();
    clusterer.addMarkers(Object.values(clusterMarkers));
  }, [clusterer, clusterMarkers]);

  const activeAnchor = selectedServer
    ? chainMarkers[selectedServer.id] || clusterMarkers[selectedServer.id] || null
    : null;

  return (
    <>
      {nonChainServers.map((srv) => (
        <AdvancedMarker
          key={srv.id}
          position={{ lat: srv.lat, lng: srv.lng }}
          title={`${srv.city} (${srv.code}) · ${srv.protocol}`}
          clickable
          onClick={() => onSelectMarker(srv)}
          ref={(el) => setClusterMarkerRef(el, srv.id)}
        >
          <Pin
            background="#111816"
            borderColor={srv.obfuscated ? '#34d399' : '#52525b'}
            glyphColor={srv.obfuscated ? '#6ee7b7' : '#a1a1aa'}
            scale={0.82}
          />
        </AdvancedMarker>
      ))}

      {chainNodes.map(({ role, server }) => {
        const bg =
          role === 'Exit' ? '#10b981' : role === 'Entry' ? '#06b6d4' : '#f59e0b';
        const border =
          role === 'Exit' ? '#6ee7b7' : role === 'Entry' ? '#67e8f9' : '#fcd34d';
        return (
          <AdvancedMarker
            key={`chain-${role}-${server.id}`}
            position={{ lat: server.lat, lng: server.lng }}
            title={`${role} Hop: ${server.city} (${server.code})`}
            zIndex={1200}
            clickable
            onClick={() => onSelectMarker(server)}
            ref={(el) => setChainMarkerRef(el, server.id)}
          >
            <Pin
              background={bg}
              borderColor={border}
              glyphColor="#050807"
              scale={1.15}
            />
          </AdvancedMarker>
        );
      })}

      {selectedServer && activeAnchor && (
        <InfoWindow
          anchor={activeAnchor}
          onCloseClick={onClearSelection}
          maxWidth={290}
        >
          <div className="bg-[#0D1211] text-zinc-100 rounded p-2.5 text-xs space-y-2 border border-zinc-800">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-zinc-100">
                  {selectedServer.city}, {selectedServer.country}
                </div>
                <div className="font-mono text-[11px] text-emerald-400">
                  {selectedServer.code} · {selectedServer.region}
                </div>
              </div>
              {chainRoleById[selectedServer.id] && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] border border-emerald-500/40">
                  {chainRoleById[selectedServer.id]}
                </span>
              )}
            </div>

            <div className="font-mono text-[11px] text-zinc-300 space-y-0.5 tabular-nums border-t border-zinc-800 pt-1.5">
              <div>
                Coords: {selectedServer.lat.toFixed(4)}°, {selectedServer.lng.toFixed(4)}°
              </div>
              <div>Endpoint: {selectedServer.endpoint}</div>
              <div>
                Cipher: {selectedServer.protocol}
                {selectedServer.obfuscated ? ' (Stealth)' : ''}
              </div>
              <div>
                Latency: {selectedServer.latencyMs} ms · Load: {selectedServer.loadPct}%
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onSelectExit(selectedServer);
                  onClearSelection();
                }}
                className="px-2 py-1 rounded bg-emerald-500 text-zinc-950 font-semibold text-[11px] hover:bg-emerald-400 cursor-pointer"
              >
                Set Exit
              </button>
              {selectedServer.multiHopReady && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectEntry(selectedServer);
                      onClearSelection();
                    }}
                    className="px-2 py-1 rounded border border-cyan-500/50 bg-cyan-500/15 text-cyan-300 font-medium text-[11px] hover:bg-cyan-500/25 cursor-pointer"
                  >
                    Set Entry
                  </button>
                  {(chainMode === 'triple' || chainMode === 'double') && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectRelay(selectedServer);
                        onClearSelection();
                      }}
                      className="px-2 py-1 rounded border border-amber-500/50 bg-amber-500/15 text-amber-300 font-medium text-[11px] hover:bg-amber-500/25 cursor-pointer"
                    >
                      Set Relay
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface MapSurfaceProps extends ProxyChainMapProps {
  chainNodes: Array<{ role: 'Entry' | 'Relay' | 'Exit'; server: ProxyServer }>;
  fitTrigger: number;
  resetTrigger: number;
}

const MapSurface: React.FC<MapSurfaceProps> = ({
  servers,
  chainMode,
  chainNodes,
  onSelectExit,
  onSelectEntry,
  onSelectRelay,
  fitTrigger,
  resetTrigger,
}) => {
  const status = useApiLoadingStatus();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="h-[440px] flex flex-col items-center justify-center p-6 text-center bg-[#080B0A] text-xs space-y-2">
        <div className="text-amber-300 font-semibold">
          Google Maps Interactive Canvas Unavailable
        </div>
        <div className="text-zinc-400 max-w-md">
          The map tile loader returned an authentication or quota failure. All 300 proxy coordinates
          and route controls in the directory below remain operational.
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[440px]">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={DEFAULT_CENTER}
        defaultZoom={DEFAULT_ZOOM}
        minZoom={2}
        gestureHandling="greedy"
        colorScheme="DARK"
        mapTypeControl={false}
        streetViewControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '440px' }}
      >
        <MapViewportController
          chainNodes={chainNodes}
          fitTrigger={fitTrigger}
          resetTrigger={resetTrigger}
        />
        <ProxyChainPolyline chainNodes={chainNodes} />
        <ClusteredProxyMarkers
          servers={servers}
          chainNodes={chainNodes}
          selectedId={selectedId}
          onSelectMarker={(srv) => setSelectedId(srv.id)}
          onClearSelection={() => setSelectedId(null)}
          chainMode={chainMode}
          onSelectExit={onSelectExit}
          onSelectEntry={onSelectEntry}
          onSelectRelay={onSelectRelay}
        />
      </GoogleMap>
    </div>
  );
};

export const ProxyChainMap: React.FC<ProxyChainMapProps> = (props) => {
  const { servers, chainMode, entryHop, relayHop, exitNode } = props;
  const [fitTrigger, setFitTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);

  const chainNodes = useMemo(
    () => getChainNodes(chainMode, entryHop, relayHop, exitNode),
    [chainMode, entryHop, relayHop, exitNode]
  );

  const totalDistanceKm = useMemo(() => {
    let dist = 0;
    for (let i = 1; i < chainNodes.length; i++) {
      dist += haversineKm(chainNodes[i - 1].server, chainNodes[i].server);
    }
    return dist;
  }, [chainNodes]);

  return (
    <section className="border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-zinc-800 bg-[#090D0C] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
            <Globe2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Global 300-Node Proxy Chain Map</span>
            <span className="font-mono text-zinc-400 font-normal tabular-nums">
              · {servers.length} plotted
            </span>
          </div>
          <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
            Route:{' '}
            {chainNodes
              .map((h) => `${h.role}: ${h.server.city} (${h.server.lat.toFixed(2)}°, ${h.server.lng.toFixed(2)}°)`)
              .join(' → ')}
            {totalDistanceKm > 0 ? ` · ${totalDistanceKm.toLocaleString()} km geodesic span` : ''}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <div className="hidden sm:flex items-center gap-3 text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
              Entry
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              Relay
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              Exit
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFitTrigger((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-medium whitespace-nowrap cursor-pointer"
            >
              <Route className="w-3.5 h-3.5 text-emerald-400" />
              Fit Chain
            </button>
            <button
              type="button"
              onClick={() => setResetTrigger((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-medium whitespace-nowrap cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-zinc-400" />
              World View
            </button>
          </div>
        </div>
      </div>

      {MAPS_API_KEY ? (
        <APIProvider apiKey={MAPS_API_KEY} libraries={['marker', 'maps']}>
          <MapSurface
            {...props}
            chainNodes={chainNodes}
            fitTrigger={fitTrigger}
            resetTrigger={resetTrigger}
          />
        </APIProvider>
      ) : (
        <div className="h-[440px] flex flex-col items-center justify-center p-6 text-center bg-[#080B0A] text-xs space-y-3">
          <div className="text-zinc-200 font-semibold">
            Google Maps API Key Required for Interactive Tile Rendering
          </div>
          <div className="text-zinc-400 max-w-lg leading-relaxed">
            Configure <code className="font-mono text-emerald-400">VITE_GOOGLE_MAPS_API_KEY</code>{' '}
            in the runtime environment to render the interactive cluster map and geodesic proxy
            polylines. All {servers.length} geolocated nodes remain selectable in the directory
            below.
          </div>
          <div className="font-mono text-[11px] text-zinc-500 tabular-nums">
            {chainNodes
              .map(
                (h) =>
                  `${h.role}: ${h.server.city} (${h.server.lat.toFixed(4)}, ${h.server.lng.toFixed(4)})`
              )
              .join('  |  ')}
          </div>
        </div>
      )}
    </section>
  );
};
