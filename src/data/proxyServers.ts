import { ProxyProtocol, ProxyRegion, ProxyServer } from '../types/security';

interface CitySeed {
  city: string;
  country: string;
  code: string;
  region: ProxyRegion;
  baseLatency: number;
  subnetPrefix: string;
}

const CITY_SEEDS: CitySeed[] = [
  // Privacy Havens (30 nodes)
  { city: 'Reykjavik', country: 'Iceland', code: 'IS', region: 'Privacy Havens', baseLatency: 38, subnetPrefix: '185.125' },
  { city: 'Zurich', country: 'Switzerland', code: 'CH', region: 'Privacy Havens', baseLatency: 22, subnetPrefix: '193.134' },
  { city: 'Geneva', country: 'Switzerland', code: 'CH', region: 'Privacy Havens', baseLatency: 24, subnetPrefix: '194.209' },
  { city: 'Panama City', country: 'Panama', code: 'PA', region: 'Privacy Havens', baseLatency: 78, subnetPrefix: '190.140' },
  { city: 'Bucharest', country: 'Romania', code: 'RO', region: 'Privacy Havens', baseLatency: 34, subnetPrefix: '185.220' },
  { city: 'Vaduz', country: 'Liechtenstein', code: 'LI', region: 'Privacy Havens', baseLatency: 26, subnetPrefix: '195.62' },

  // North America (75 nodes)
  { city: 'New York', country: 'United States', code: 'US', region: 'North America', baseLatency: 46, subnetPrefix: '198.54' },
  { city: 'Ashburn', country: 'United States', code: 'US', region: 'North America', baseLatency: 44, subnetPrefix: '172.83' },
  { city: 'Chicago', country: 'United States', code: 'US', region: 'North America', baseLatency: 54, subnetPrefix: '104.244' },
  { city: 'Dallas', country: 'United States', code: 'US', region: 'North America', baseLatency: 62, subnetPrefix: '209.141' },
  { city: 'Seattle', country: 'United States', code: 'US', region: 'North America', baseLatency: 74, subnetPrefix: '192.241' },
  { city: 'Los Angeles', country: 'United States', code: 'US', region: 'North America', baseLatency: 79, subnetPrefix: '173.249' },
  { city: 'Miami', country: 'United States', code: 'US', region: 'North America', baseLatency: 58, subnetPrefix: '198.251' },
  { city: 'Denver', country: 'United States', code: 'US', region: 'North America', baseLatency: 65, subnetPrefix: '162.243' },
  { city: 'Toronto', country: 'Canada', code: 'CA', region: 'North America', baseLatency: 49, subnetPrefix: '192.99' },
  { city: 'Montreal', country: 'Canada', code: 'CA', region: 'North America', baseLatency: 47, subnetPrefix: '142.44' },
  { city: 'Vancouver', country: 'Canada', code: 'CA', region: 'North America', baseLatency: 76, subnetPrefix: '198.27' },
  { city: 'Mexico City', country: 'Mexico', code: 'MX', region: 'North America', baseLatency: 84, subnetPrefix: '200.52' },

  // Europe (95 nodes)
  { city: 'London', country: 'United Kingdom', code: 'GB', region: 'Europe', baseLatency: 14, subnetPrefix: '185.199' },
  { city: 'Manchester', country: 'United Kingdom', code: 'GB', region: 'Europe', baseLatency: 17, subnetPrefix: '185.156' },
  { city: 'Amsterdam', country: 'Netherlands', code: 'NL', region: 'Europe', baseLatency: 18, subnetPrefix: '185.107' },
  { city: 'Frankfurt', country: 'Germany', code: 'DE', region: 'Europe', baseLatency: 21, subnetPrefix: '185.228' },
  { city: 'Berlin', country: 'Germany', code: 'DE', region: 'Europe', baseLatency: 25, subnetPrefix: '194.36' },
  { city: 'Paris', country: 'France', code: 'FR', region: 'Europe', baseLatency: 19, subnetPrefix: '195.154' },
  { city: 'Stockholm', country: 'Sweden', code: 'SE', region: 'Europe', baseLatency: 29, subnetPrefix: '193.138' },
  { city: 'Oslo', country: 'Norway', code: 'NO', region: 'Europe', baseLatency: 31, subnetPrefix: '185.181' },
  { city: 'Helsinki', country: 'Finland', code: 'FI', region: 'Europe', baseLatency: 33, subnetPrefix: '95.216' },
  { city: 'Madrid', country: 'Spain', code: 'ES', region: 'Europe', baseLatency: 28, subnetPrefix: '185.177' },
  { city: 'Milan', country: 'Italy', code: 'IT', region: 'Europe', baseLatency: 27, subnetPrefix: '185.213' },
  { city: 'Warsaw', country: 'Poland', code: 'PL', region: 'Europe', baseLatency: 32, subnetPrefix: '185.162' },
  { city: 'Vienna', country: 'Austria', code: 'AT', region: 'Europe', baseLatency: 26, subnetPrefix: '185.248' },
  { city: 'Prague', country: 'Czechia', code: 'CZ', region: 'Europe', baseLatency: 28, subnetPrefix: '185.203' },
  { city: 'Dublin', country: 'Ireland', code: 'IE', region: 'Europe', baseLatency: 16, subnetPrefix: '185.149' },

  // Asia-Pacific (60 nodes)
  { city: 'Tokyo', country: 'Japan', code: 'JP', region: 'Asia-Pacific', baseLatency: 132, subnetPrefix: '103.152' },
  { city: 'Osaka', country: 'Japan', code: 'JP', region: 'Asia-Pacific', baseLatency: 136, subnetPrefix: '103.178' },
  { city: 'Singapore', country: 'Singapore', code: 'SG', region: 'Asia-Pacific', baseLatency: 118, subnetPrefix: '103.214' },
  { city: 'Seoul', country: 'South Korea', code: 'KR', region: 'Asia-Pacific', baseLatency: 129, subnetPrefix: '175.126' },
  { city: 'Sydney', country: 'Australia', code: 'AU', region: 'Asia-Pacific', baseLatency: 158, subnetPrefix: '103.136' },
  { city: 'Melbourne', country: 'Australia', code: 'AU', region: 'Asia-Pacific', baseLatency: 162, subnetPrefix: '103.108' },
  { city: 'Mumbai', country: 'India', code: 'IN', region: 'Asia-Pacific', baseLatency: 96, subnetPrefix: '103.164' },
  { city: 'Taipei', country: 'Taiwan', code: 'TW', region: 'Asia-Pacific', baseLatency: 141, subnetPrefix: '103.131' },
  { city: 'Auckland', country: 'New Zealand', code: 'NZ', region: 'Asia-Pacific', baseLatency: 169, subnetPrefix: '103.197' },
  { city: 'Bangkok', country: 'Thailand', code: 'TH', region: 'Asia-Pacific', baseLatency: 124, subnetPrefix: '103.119' },

  // South America (20 nodes)
  { city: 'Sao Paulo', country: 'Brazil', code: 'BR', region: 'South America', baseLatency: 112, subnetPrefix: '177.54' },
  { city: 'Santiago', country: 'Chile', code: 'CL', region: 'South America', baseLatency: 126, subnetPrefix: '190.107' },
  { city: 'Buenos Aires', country: 'Argentina', code: 'AR', region: 'South America', baseLatency: 129, subnetPrefix: '190.210' },
  { city: 'Bogota', country: 'Colombia', code: 'CO', region: 'South America', baseLatency: 98, subnetPrefix: '190.85' },

  // Middle East & Africa (20 nodes)
  { city: 'Dubai', country: 'UAE', code: 'AE', region: 'Middle East & Africa', baseLatency: 74, subnetPrefix: '185.193' },
  { city: 'Tel Aviv', country: 'Israel', code: 'IL', region: 'Middle East & Africa', baseLatency: 56, subnetPrefix: '185.175' },
  { city: 'Johannesburg', country: 'South Africa', code: 'ZA', region: 'Middle East & Africa', baseLatency: 114, subnetPrefix: '196.216' },
  { city: 'Nairobi', country: 'Kenya', code: 'KE', region: 'Middle East & Africa', baseLatency: 108, subnetPrefix: '197.248' },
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
    });
  }

  return servers;
}

export const PROXY_MESH_300: ProxyServer[] = generateProxyMesh(300);
