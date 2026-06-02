const DATA_DRAGON_BASE_URL = 'https://ddragon.leagueoflegends.com';
const DEFAULT_LOCALE = 'en_US';
const CACHE_TTL_MS = 60 * 60 * 1000;

export type ChampionSummary = {
  championId: number;
  riotId: string;
  name: string;
  slug: string;
  title: string;
  tags: string[];
  imageUrl: string;
};

type DataDragonChampion = {
  id: string;
  key: string;
  name: string;
  title: string;
  tags: string[];
  image: {
    full: string;
  };
};

type ChampionResponse = {
  data: Record<string, DataDragonChampion>;
};

type ChampionCache = {
  version: string;
  locale: string;
  champions: ChampionSummary[];
  expiresAt: number;
};

let latestVersionCache: { version: string; expiresAt: number } | null = null;
let championCache: ChampionCache | null = null;

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Data Dragon request failed: ${response.status} ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}

function createChampionSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['.]/g, '')
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export async function getLatestDataDragonVersion(): Promise<string> {
  const now = Date.now();

  if (latestVersionCache && latestVersionCache.expiresAt > now) {
    return latestVersionCache.version;
  }

  const versions = await fetchJson<string[]>(`${DATA_DRAGON_BASE_URL}/api/versions.json`);
  const version = versions[0];

  if (!version) {
    throw new Error('Data Dragon did not return any versions');
  }

  latestVersionCache = {
    version,
    expiresAt: now + CACHE_TTL_MS
  };

  return version;
}

export async function getChampions(locale = DEFAULT_LOCALE): Promise<ChampionCache> {
  const normalizedLocale = locale.trim() || DEFAULT_LOCALE;
  const now = Date.now();

  if (
    championCache &&
    championCache.locale === normalizedLocale &&
    championCache.expiresAt > now
  ) {
    return championCache;
  }

  const version = await getLatestDataDragonVersion();
  const championData = await fetchJson<ChampionResponse>(
    `${DATA_DRAGON_BASE_URL}/cdn/${version}/data/${normalizedLocale}/champion.json`
  );

  const champions = Object.values(championData.data)
    .map((champion) => ({
      championId: Number(champion.key),
      riotId: champion.id,
      name: champion.name,
      slug: createChampionSlug(champion.name),
      title: champion.title,
      tags: champion.tags,
      imageUrl: `${DATA_DRAGON_BASE_URL}/cdn/${version}/img/champion/${champion.image.full}`
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  championCache = {
    version,
    locale: normalizedLocale,
    champions,
    expiresAt: now + CACHE_TTL_MS
  };

  return championCache;
}
