export type Augment = {
  id: string;
  name: string;
  description: string;
  tier: 'silver' | 'gold' | 'prismatic' | 'unknown';
  tags: string[];
};

export type BuildInput = {
  championSlug?: string;
  championId?: number;
  title?: string;
  authorName?: string;
  itemIds?: number[];
  augmentIds?: string[];
  summonerSpellIds?: string[];
  description?: string;
  tags?: string[];
};

export type Build = {
  id: string;
  championSlug: string | null;
  championId: number | null;
  title: string;
  authorName: string;
  itemIds: number[];
  augmentIds: string[];
  summonerSpellIds: string[];
  description: string;
  tags: string[];
  score: number;
  upvotes: number;
  downvotes: number;
  commentsCount: number;
  createdAt: string;
  updatedAt: string;
};

export type Comment = {
  id: string;
  buildId: string;
  authorName: string;
  content: string;
  createdAt: string;
};

export type VoteValue = -1 | 0 | 1;

const MAX_TITLE_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 4000;
const MAX_COMMENT_LENGTH = 2000;
const MAX_TAGS = 8;
const MAX_ITEMS = 6;
const MAX_AUGMENTS = 6;
const MAX_SUMMONER_SPELLS = 2;

export const augments: Augment[] = [
  {
    id: 'goliath',
    name: 'Goliath',
    description: 'Grow larger and become harder to kill.',
    tier: 'prismatic',
    tags: ['tank', 'frontline']
  },
  {
    id: 'jewel-gauntlet',
    name: 'Jewel Gauntlet',
    description: 'Abilities can critically strike.',
    tier: 'prismatic',
    tags: ['damage', 'mage']
  },
  {
    id: 'earthwake',
    name: 'Earthwake',
    description: 'Dashes leave an explosive trail behind you.',
    tier: 'gold',
    tags: ['dash', 'burst']
  },
  {
    id: 'phenomenal-evil',
    name: 'Phenomenal Evil',
    description: 'Gain ability power as you damage enemy champions.',
    tier: 'gold',
    tags: ['mage', 'scaling']
  },
  {
    id: 'bread-and-butter',
    name: 'Bread And Butter',
    description: 'Improve your main basic ability.',
    tier: 'silver',
    tags: ['ability', 'tempo']
  }
];

const builds = new Map<string, Build>();
const comments = new Map<string, Comment[]>();
const votes = new Map<string, Map<string, VoteValue>>();

function nowIso(): string {
  return new Date().toISOString();
}

function createId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

function normalizeSlug(value: string): string {
  return value.trim().toLowerCase();
}

function toStringArray(value: unknown, maxLength: number): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .slice(0, maxLength);
}

function toNumberArray(value: unknown, maxLength: number): number[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => Number(entry))
    .filter((entry) => Number.isInteger(entry) && entry > 0)
    .slice(0, maxLength);
}

function normalizeText(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== 'string') {
    return fallback;
  }

  const text = value.trim();

  if (!text) {
    return fallback;
  }

  return text.slice(0, maxLength);
}

function calculateVoteTotals(buildId: string) {
  const buildVotes = [...(votes.get(buildId)?.values() ?? [])];
  const upvotes = buildVotes.filter((value) => value === 1).length;
  const downvotes = buildVotes.filter((value) => value === -1).length;

  return {
    upvotes,
    downvotes,
    score: upvotes - downvotes
  };
}

function withVoteTotals(build: Build): Build {
  const totals = calculateVoteTotals(build.id);

  return {
    ...build,
    ...totals,
    commentsCount: comments.get(build.id)?.length ?? 0
  };
}

export function listAugments(): Augment[] {
  return augments;
}

export function createBuild(input: BuildInput): Build {
  const title = normalizeText(input.title, '', MAX_TITLE_LENGTH);
  const championSlug =
    typeof input.championSlug === 'string' && input.championSlug.trim()
      ? normalizeSlug(input.championSlug)
      : null;
  const championId =
    Number.isInteger(input.championId) && Number(input.championId) > 0
      ? Number(input.championId)
      : null;

  if (!title) {
    throw new Error('Build title is required');
  }

  if (!championSlug && !championId) {
    throw new Error('Build championSlug or championId is required');
  }

  const timestamp = nowIso();
  const build: Build = {
    id: createId('build'),
    championSlug,
    championId,
    title,
    authorName: normalizeText(input.authorName, 'Anonymous', 80),
    itemIds: toNumberArray(input.itemIds, MAX_ITEMS),
    augmentIds: toStringArray(input.augmentIds, MAX_AUGMENTS),
    summonerSpellIds: toStringArray(input.summonerSpellIds, MAX_SUMMONER_SPELLS),
    description: normalizeText(input.description, '', MAX_DESCRIPTION_LENGTH),
    tags: toStringArray(input.tags, MAX_TAGS),
    score: 0,
    upvotes: 0,
    downvotes: 0,
    commentsCount: 0,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  builds.set(build.id, build);

  return build;
}

export function listBuilds(filters: {
  champion?: string;
  search?: string;
  sort?: string;
  limit?: number;
}): Build[] {
  const champion = filters.champion?.trim().toLowerCase();
  const search = filters.search?.trim().toLowerCase();
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 100);

  const data = [...builds.values()]
    .map(withVoteTotals)
    .filter((build) => {
      if (champion && build.championSlug !== champion) {
        return false;
      }

      if (!search) {
        return true;
      }

      return (
        build.title.toLowerCase().includes(search) ||
        build.description.toLowerCase().includes(search) ||
        build.tags.some((tag) => tag.toLowerCase().includes(search))
      );
    });

  if (filters.sort === 'new') {
    data.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } else if (filters.sort === 'comments') {
    data.sort((a, b) => b.commentsCount - a.commentsCount || b.score - a.score);
  } else {
    data.sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt));
  }

  return data.slice(0, limit);
}

export function getBuild(buildId: string): Build | null {
  const build = builds.get(buildId);

  return build ? withVoteTotals(build) : null;
}

export function voteBuild(buildId: string, voterId: string, value: VoteValue): Build | null {
  const build = builds.get(buildId);

  if (!build) {
    return null;
  }

  const normalizedVoterId = voterId.trim() || 'anonymous';
  const buildVotes = votes.get(buildId) ?? new Map<string, VoteValue>();

  if (value === 0) {
    buildVotes.delete(normalizedVoterId);
  } else {
    buildVotes.set(normalizedVoterId, value);
  }

  votes.set(buildId, buildVotes);

  return withVoteTotals(build);
}

export function listComments(buildId: string): Comment[] {
  return comments.get(buildId) ?? [];
}

export function addComment(
  buildId: string,
  input: {
    authorName?: string;
    content?: string;
  }
): Comment | null {
  const build = builds.get(buildId);

  if (!build) {
    return null;
  }

  const content = normalizeText(input.content, '', MAX_COMMENT_LENGTH);

  if (!content) {
    throw new Error('Comment content is required');
  }

  const comment: Comment = {
    id: createId('comment'),
    buildId,
    authorName: normalizeText(input.authorName, 'Anonymous', 80),
    content,
    createdAt: nowIso()
  };
  const buildComments = comments.get(buildId) ?? [];

  buildComments.push(comment);
  comments.set(buildId, buildComments);

  return comment;
}
