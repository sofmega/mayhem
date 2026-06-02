const DATA_DRAGON_BASE_URL = 'https://ddragon.leagueoflegends.com';
const DEFAULT_LOCALE = 'en_US';
const CACHE_TTL_MS = 60 * 60 * 1000;
const ARAM_MAP_ID = '12';

export type ChampionSummary = {
  championId: number;
  riotId: string;
  name: string;
  slug: string;
  title: string;
  tags: string[];
  imageUrl: string;
};

export type ItemSummary = {
  itemId: number;
  name: string;
  description: string;
  plaintext: string;
  imageUrl: string;
  gold: {
    base: number;
    total: number;
    sell: number;
    purchasable: boolean;
  };
  tags: string[];
  maps: Record<string, boolean>;
  inStore: boolean;
};

export type SummonerSpellSummary = {
  spellId: number;
  riotId: string;
  name: string;
  description: string;
  tooltip: string;
  modes: string[];
  cooldown: number[];
  imageUrl: string;
};

type DataDragonImage = {
  full: string;
};

type DataDragonChampion = {
  id: string;
  key: string;
  name: string;
  title: string;
  tags: string[];
  image: DataDragonImage;
};

type DataDragonChampionDetail = DataDragonChampion & {
  lore: string;
  blurb: string;
  allytips: string[];
  enemytips: string[];
  info: Record<string, number>;
  stats: Record<string, number>;
  passive: {
    name: string;
    description: string;
    image: DataDragonImage;
  };
  spells: Array<{
    id: string;
    name: string;
    description: string;
    tooltip: string;
    image: DataDragonImage;
    cooldown: number[];
    cost: number[];
    range: number[];
  }>;
};

type DataDragonItem = {
  name: string;
  description: string;
  plaintext?: string;
  image: DataDragonImage;
  gold: ItemSummary['gold'];
  tags?: string[];
  maps?: Record<string, boolean>;
  inStore?: boolean;
  requiredChampion?: string;
  specialRecipe?: number;
  consumed?: boolean;
  consumeOnFull?: boolean;
  hideFromAll?: boolean;
};

type DataDragonSummonerSpell = {
  id: string;
  key: string;
  name: string;
  description: string;
  tooltip: string;
  modes: string[];
  cooldown: number[];
  image: DataDragonImage;
};

type ChampionResponse = {
  data: Record<string, DataDragonChampion>;
};

type ChampionDetailResponse = {
  data: Record<string, DataDragonChampionDetail>;
};

type ItemResponse = {
  data: Record<string, DataDragonItem>;
};

type SummonerSpellResponse = {
  data: Record<string, DataDragonSummonerSpell>;
};

type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

type CatalogResult<T> = {
  data: T;
  version: string;
  locale: string;
};

let latestVersionCache: CacheEntry<string> | null = null;
const catalogCache = new Map<string, CacheEntry<unknown>>();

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

function normalizeLocale(locale?: string): string {
  return locale?.trim() || DEFAULT_LOCALE;
}

function normalizeItemName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function isCurrentAramShopItem(item: DataDragonItem): boolean {
  return (
    item.maps?.[ARAM_MAP_ID] === true &&
    item.inStore !== false &&
    item.hideFromAll !== true &&
    item.consumed !== true &&
    item.consumeOnFull !== true &&
    !item.requiredChampion &&
    !item.specialRecipe &&
    Boolean(item.gold) &&
    item.gold.total > 0 &&
    item.gold.purchasable !== false
  );
}

function getCached<T>(key: string): T | null {
  const entry = catalogCache.get(key);

  if (!entry || entry.expiresAt <= Date.now()) {
    return null;
  }

  return entry.value as T;
}

function setCached<T>(key: string, value: T): T {
  catalogCache.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS
  });

  return value;
}

export async function getLatestDataDragonVersion(): Promise<string> {
  const now = Date.now();

  if (latestVersionCache && latestVersionCache.expiresAt > now) {
    return latestVersionCache.value;
  }

  const versions = await fetchJson<string[]>(`${DATA_DRAGON_BASE_URL}/api/versions.json`);
  const version = versions[0];

  if (!version) {
    throw new Error('Data Dragon did not return any versions');
  }

  latestVersionCache = {
    value: version,
    expiresAt: now + CACHE_TTL_MS
  };

  return version;
}

export async function getChampions(locale?: string): Promise<CatalogResult<ChampionSummary[]>> {
  const normalizedLocale = normalizeLocale(locale);
  const cacheKey = `champions:${normalizedLocale}`;
  const cached = getCached<CatalogResult<ChampionSummary[]>>(cacheKey);

  if (cached) {
    return cached;
  }

  const version = await getLatestDataDragonVersion();
  const championData = await fetchJson<ChampionResponse>(
    `${DATA_DRAGON_BASE_URL}/cdn/${version}/data/${normalizedLocale}/champion.json`
  );

  const data = Object.values(championData.data)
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

  return setCached(cacheKey, {
    data,
    version,
    locale: normalizedLocale
  });
}

export async function getChampionBySlug(slug: string, locale?: string) {
  const normalizedSlug = slug.trim().toLowerCase();
  const champions = await getChampions(locale);
  const champion = champions.data.find((entry) => entry.slug === normalizedSlug);

  if (!champion) {
    return null;
  }

  const normalizedLocale = normalizeLocale(locale);
  const cacheKey = `champion:${normalizedLocale}:${champion.riotId}`;
  const cached = getCached<CatalogResult<unknown>>(cacheKey);

  if (cached) {
    return cached;
  }

  const championData = await fetchJson<ChampionDetailResponse>(
    `${DATA_DRAGON_BASE_URL}/cdn/${champions.version}/data/${normalizedLocale}/champion/${champion.riotId}.json`
  );
  const detail = championData.data[champion.riotId];

  if (!detail) {
    return null;
  }

  return setCached(cacheKey, {
    data: {
      ...champion,
      lore: detail.lore,
      blurb: detail.blurb,
      allyTips: detail.allytips,
      enemyTips: detail.enemytips,
      info: detail.info,
      stats: detail.stats,
      passive: {
        name: detail.passive.name,
        description: detail.passive.description,
        imageUrl: `${DATA_DRAGON_BASE_URL}/cdn/${champions.version}/img/passive/${detail.passive.image.full}`
      },
      spells: detail.spells.map((spell) => ({
        riotId: spell.id,
        name: spell.name,
        description: spell.description,
        tooltip: spell.tooltip,
        cooldown: spell.cooldown,
        cost: spell.cost,
        range: spell.range,
        imageUrl: `${DATA_DRAGON_BASE_URL}/cdn/${champions.version}/img/spell/${spell.image.full}`
      }))
    },
    version: champions.version,
    locale: normalizedLocale
  });
}

export async function getItems(locale?: string): Promise<CatalogResult<ItemSummary[]>> {
  const normalizedLocale = normalizeLocale(locale);
  const version = await getLatestDataDragonVersion();
  const cacheKey = `items:${version}:${normalizedLocale}:aram-shop-v1`;
  const cached = getCached<CatalogResult<ItemSummary[]>>(cacheKey);

  if (cached) {
    return cached;
  }

  const itemData = await fetchJson<ItemResponse>(
    `${DATA_DRAGON_BASE_URL}/cdn/${version}/data/${normalizedLocale}/item.json`
  );

  const seenItemIds = new Set<number>();
  const seenItemNames = new Set<string>();
  const data = Object.entries(itemData.data)
    .map(([itemId, item]) => ({
      itemId: Number(itemId),
      item
    }))
    .filter(({ item }) => isCurrentAramShopItem(item))
    .filter(({ itemId, item }) => {
      const itemName = normalizeItemName(item.name);

      if (seenItemIds.has(itemId) || seenItemNames.has(itemName)) {
        return false;
      }

      seenItemIds.add(itemId);
      seenItemNames.add(itemName);

      return true;
    })
    .map(({ itemId, item }) => ({
      itemId,
      name: item.name,
      description: item.description,
      plaintext: item.plaintext ?? '',
      imageUrl: `${DATA_DRAGON_BASE_URL}/cdn/${version}/img/item/${item.image.full}`,
      gold: item.gold,
      tags: item.tags ?? [],
      maps: item.maps ?? {},
      inStore: item.inStore !== false
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return setCached(cacheKey, {
    data,
    version,
    locale: normalizedLocale
  });
}

export async function getSummonerSpells(
  locale?: string
): Promise<CatalogResult<SummonerSpellSummary[]>> {
  const normalizedLocale = normalizeLocale(locale);
  const cacheKey = `summoner-spells:${normalizedLocale}`;
  const cached = getCached<CatalogResult<SummonerSpellSummary[]>>(cacheKey);

  if (cached) {
    return cached;
  }

  const version = await getLatestDataDragonVersion();
  const spellData = await fetchJson<SummonerSpellResponse>(
    `${DATA_DRAGON_BASE_URL}/cdn/${version}/data/${normalizedLocale}/summoner.json`
  );

  const data = Object.values(spellData.data)
    .map((spell) => ({
      spellId: Number(spell.key),
      riotId: spell.id,
      name: spell.name,
      description: spell.description,
      tooltip: spell.tooltip,
      modes: spell.modes,
      cooldown: spell.cooldown,
      imageUrl: `${DATA_DRAGON_BASE_URL}/cdn/${version}/img/spell/${spell.image.full}`
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return setCached(cacheKey, {
    data,
    version,
    locale: normalizedLocale
  });
}
