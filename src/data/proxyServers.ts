import { ProxyProtocol, ProxyRegion, ProxyServer } from '../types/security';

interface CitySeed {
  city: string;
  country: string;
  code: string;
  region: ProxyRegion;
  baseLatency: number;
  subnetPrefix: string;
  lat: number;
  lng: number;
}

const CITY_SEEDS: CitySeed[] = [
  // Privacy Havens
  { city: 'Reykjavik', country: 'Iceland', code: 'IS', region: 'Privacy Havens', baseLatency: 38, subnetPrefix: '185.125', lat: 64.1466, lng: -21.9426 },
  { city: 'Zurich', country: 'Switzerland', code: 'CH', region: 'Privacy Havens', baseLatency: 22, subnetPrefix: '193.134', lat: 47.3769, lng: 8.5417 },
  { city: 'Geneva', country: 'Switzerland', code: 'CH', region: 'Privacy Havens', baseLatency: 24, subnetPrefix: '194.209', lat: 46.2044, lng: 6.1432 },
  { city: 'Panama City', country: 'Panama', code: 'PA', region: 'Privacy Havens', baseLatency: 78, subnetPrefix: '190.140', lat: 8.9824, lng: -79.5199 },
  { city: 'Bucharest', country: 'Romania', code: 'RO', region: 'Privacy Havens', baseLatency: 34, subnetPrefix: '185.220', lat: 44.4268, lng: 26.1025 },
  { city: 'Vaduz', country: 'Liechtenstein', code: 'LI', region: 'Privacy Havens', baseLatency: 26, subnetPrefix: '195.62', lat: 47.141, lng: 9.5209 },

  // North America
  { city: 'New York', country: 'United States', code: 'US', region: 'North America', baseLatency: 46, subnetPrefix: '198.54', lat: 40.7128, lng: -74.006 },
  { city: 'Ashburn', country: 'United States', code: 'US', region: 'North America', baseLatency: 44, subnetPrefix: '172.83', lat: 39.0438, lng: -77.4874 },
  { city: 'Chicago', country: 'United States', code: 'US', region: 'North America', baseLatency: 54, subnetPrefix: '104.244', lat: 41.8781, lng: -87.6298 },
  { city: 'Dallas', country: 'United States', code: 'US', region: 'North America', baseLatency: 62, subnetPrefix: '209.141', lat: 32.7767, lng: -96.797 },
  { city: 'Seattle', country: 'United States', code: 'US', region: 'North America', baseLatency: 74, subnetPrefix: '192.241', lat: 47.6062, lng: -122.3321 },
  { city: 'Los Angeles', country: 'United States', code: 'US', region: 'North America', baseLatency: 79, subnetPrefix: '173.249', lat: 34.0522, lng: -118.2437 },
  { city: 'Miami', country: 'United States', code: 'US', region: 'North America', baseLatency: 58, subnetPrefix: '198.251', lat: 25.7617, lng: -80.1918 },
  { city: 'Denver', country: 'United States', code: 'US', region: 'North America', baseLatency: 65, subnetPrefix: '162.243', lat: 39.7392, lng: -104.9903 },
  { city: 'Toronto', country: 'Canada', code: 'CA', region: 'North America', baseLatency: 49, subnetPrefix: '192.99', lat: 43.6532, lng: -79.3832 },
  { city: 'Montreal', country: 'Canada', code: 'CA', region: 'North America', baseLatency: 47, subnetPrefix: '142.44', lat: 45.5017, lng: -73.5673 },
  { city: 'Vancouver', country: 'Canada', code: 'CA', region: 'North America', baseLatency: 76, subnetPrefix: '198.27', lat: 49.2827, lng: -123.1207 },
  { city: 'Mexico City', country: 'Mexico', code: 'MX', region: 'North America', baseLatency: 84, subnetPrefix: '200.52', lat: 19.4326, lng: -99.1332 },

  // Europe
  { city: 'London', country: 'United Kingdom', code: 'GB', region: 'Europe', baseLatency: 14, subnetPrefix: '185.199', lat: 51.5074, lng: -0.1278 },
  { city: 'Manchester', country: 'United Kingdom', code: 'GB', region: 'Europe', baseLatency: 17, subnetPrefix: '185.156', lat: 53.4808, lng: -2.2426 },
  { city: 'Amsterdam', country: 'Netherlands', code: 'NL', region: 'Europe', baseLatency: 18, subnetPrefix: '185.107', lat: 52.3676, lng: 4.9041 },
  { city: 'Frankfurt', country: 'Germany', code: 'DE', region: 'Europe', baseLatency: 21, subnetPrefix: '185.228', lat: 50.1109, lng: 8.6821 },
  { city: 'Berlin', country: 'Germany', code: 'DE', region: 'Europe', baseLatency: 25, subnetPrefix: '194.36', lat: 52.52, lng: 13.405 },
  { city: 'Paris', country: 'France', code: 'FR', region: 'Europe', baseLatency: 19, subnetPrefix: '195.154', lat: 48.8566, lng: 2.3522 },
  { city: 'Stockholm', country: 'Sweden', code: 'SE', region: 'Europe', baseLatency: 29, subnetPrefix: '193.138', lat: 59.3293, lng: 18.0686 },
  { city: 'Oslo', country: 'Norway', code: 'NO', region: 'Europe', baseLatency: 31, subnetPrefix: '185.181', lat: 59.9139, lng: 10.7522 },
  { city: 'Helsinki', country: 'Finland', code: 'FI', region: 'Europe', baseLatency: 33, subnetPrefix: '95.216', lat: 60.1699, lng: 24.9384 },
  { city: 'Madrid', country: 'Spain', code: 'ES', region: 'Europe', baseLatency: 28, subnetPrefix: '185.177', lat: 40.4168, lng: -3.7038 },
  { city: 'Milan', country: 'Italy', code: 'IT', region: 'Europe', baseLatency: 27, subnetPrefix: '185.213', lat: 45.4642, lng: 9.19 },
  { city: 'Warsaw', country: 'Poland', code: 'PL', region: 'Europe', baseLatency: 32, subnetPrefix: '185.162', lat: 52.2297, lng: 21.0122 },
  { city: 'Vienna', country: 'Austria', code: 'AT', region: 'Europe', baseLatency: 26, subnetPrefix: '185.248', lat: 48.2082, lng: 16.3738 },
  { city: 'Prague', country: 'Czechia', code: 'CZ', region: 'Europe', baseLatency: 28, subnetPrefix: '185.203', lat: 50.0755, lng: 14.4378 },
  { city: 'Dublin', country: 'Ireland', code: 'IE', region: 'Europe', baseLatency: 16, subnetPrefix: '185.149', lat: 53.3498, lng: -6.2603 },

  // Asia-Pacific
  { city: 'Tokyo', country: 'Japan', code: 'JP', region: 'Asia-Pacific', baseLatency: 132, subnetPrefix: '103.152', lat: 35.6762, lng: 139.6503 },
  { city: 'Osaka', country: 'Japan', code: 'JP', region: 'Asia-Pacific', baseLatency: 136, subnetPrefix: '103.178', lat: 34.6937, lng: 135.5023 },
  { city: 'Singapore', country: 'Singapore', code: 'SG', region: 'Asia-Pacific', baseLatency: 118, subnetPrefix: '103.214', lat: 1.3521, lng: 103.8198 },
  { city: 'Seoul', country: 'South Korea', code: 'KR', region: 'Asia-Pacific', baseLatency: 129, subnetPrefix: '175.126', lat: 37.5665, lng: 126.978 },
  { city: 'Sydney', country: 'Australia', code: 'AU', region: 'Asia-Pacific', baseLatency: 158, subnetPrefix: '103.136', lat: -33.8688, lng: 151.2093 },
  { city: 'Melbourne', country: 'Australia', code: 'AU', region: 'Asia-Pacific', baseLatency: 162, subnetPrefix: '103.108', lat: -37.8136, lng: 144.9631 },
  { city: 'Mumbai', country: 'India', code: 'IN', region: 'Asia-Pacific', baseLatency: 96, subnetPrefix: '103.164', lat: 19.076, lng: 72.8777 },
  { city: 'Taipei', country: 'Taiwan', code: 'TW', region: 'Asia-Pacific', baseLatency: 141, subnetPrefix: '103.131', lat: 25.033, lng: 121.5654 },
  { city: 'Auckland', country: 'New Zealand', code: 'NZ', region: 'Asia-Pacific', baseLatency: 169, subnetPrefix: '103.197', lat: -36.8509, lng: 174.7645 },
  { city: 'Bangkok', country: 'Thailand', code: 'TH', region: 'Asia-Pacific', baseLatency: 124, subnetPrefix: '103.119', lat: 13.7563, lng: 100.5018 },

  // South America
  { city: 'Sao Paulo', country: 'Brazil', code: 'BR', region: 'South America', baseLatency: 112, subnetPrefix: '177.54', lat: -23.5505, lng: -46.6333 },
  { city: 'Santiago', country: 'Chile', code: 'CL', region: 'South America', baseLatency: 126, subnetPrefix: '190.107', lat: -33.4489, lng: -70.6693 },
  { city: 'Buenos Aires', country: 'Argentina', code: 'AR', region: 'South America', baseLatency: 129, subnetPrefix: '190.210', lat: -34.6037, lng: -58.3816 },
  { city: 'Bogota', country: 'Colombia', code: 'CO', region: 'South America', baseLatency: 98, subnetPrefix: '190.85', lat: 4.711, lng: -74.0721 },

  // Middle East & Africa
  { city: 'Dubai', country: 'UAE', code: 'AE', region: 'Middle East & Africa', baseLatency: 74, subnetPrefix: '185.193', lat: 25.2048, lng: 55.2708 },
  { city: 'Tel Aviv', country: 'Israel', code: 'IL', region: 'Middle East & Africa', baseLatency: 56, subnetPrefix: '185.175', lat: 32.0853, lng: 34.7818 },
  { city: 'Johannesburg', country: 'South Africa', code: 'ZA', region: 'Middle East & Africa', baseLatency: 114, subnetPrefix: '196.216', lat: -26.2041, lng: 28.0473 },
  { city: 'Nairobi', country: 'Kenya', code: 'KE', region: 'Middle East & Africa', baseLatency: 108, subnetPrefix: '197.248', lat: -1.2921, lng: 36.8219 },
];

const PROTOCOLS: ProxyProtocol[] = [
  'WireGuard',
  'ChaCha20-Poly1305',
  'Shadowsocks-AEAD',
  'OpenVPN-DCO',
];

function deterministicHash(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function generateProxyMesh(totalNodes = 300): ProxyServer[] {
  const servers: ProxyServer[] = [];

  for (let i = 0; i < totalNodes; i++) {
    const citySeed = CITY_SEEDS[i % CITY_SEEDS.length];
    const nodeIndexInCity = Math.floor(i / CITY_SEEDS.length) + 1;
    const h1 = deterministicHash(i + 1);
    const h2 = deterministicHash(i + 307);
    const h3 = deterministicHash(i + 719);

    const octet3 = Math.floor(h1 * 240) + 10;
    const octet4 = Math.floor(h2 * 240) + 10;
    const protocol = PROTOCOLS[i % PROTOCOLS.length];
    const latencyJitter = Math.floor(h3 * 14) - 4;
    const loadPct = Math.floor(11 + h2 * 76);

    // Fan out multiple nodes in the same metro around datacenter coordinates
    const angle = (nodeIndexInCity * 137.5 * Math.PI) / 180;
    const radius = nodeIndexInCity === 1 ? 0 : 0.03 + nodeIndexInCity * 0.018;
    const lat = Number((citySeed.lat + Math.sin(angle) * radius).toFixed(4));
    const lng = Number((citySeed.lng + Math.cos(angle) * radius).toFixed(4));

    servers.push({
      id: `${citySeed.code.toLowerCase()}-${citySeed.city.toLowerCase().replace(/\s+/g, '-')}-${String(nodeIndexInCity).padStart(2, '0')}`,
      code: `${citySeed.code}-${String(nodeIndexInCity).padStart(2, '0')}`,
      city: citySeed.city,
      country: citySeed.country,
      region: citySeed.region,
      endpoint: `${citySeed.subnetPrefix}.${octet3}.${octet4}:51820`,
      protocol,
      latencyMs: Math.max(8, citySeed.baseLatency + latencyJitter),
      loadPct,
      multiHopReady: i % 3 !== 2,
      obfuscated: i % 2 === 0 || protocol === 'Shadowsocks-AEAD',
      lat,
      lng,
    });
  }

  return servers;
}

export const PROXY_MESH_300: ProxyServer[] = generateProxyMesh(300);
