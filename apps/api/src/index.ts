import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import {
  getChampionBySlug,
  getChampions,
  getItems,
  getSummonerSpells
} from './dataDragon.js';
import {
  addComment,
  createBuild,
  getBuild,
  listAugments,
  listBuilds,
  listComments,
  voteBuild,
  type BuildInput,
  type VoteValue
} from './communityStore.js';

const server = Fastify({ logger: true });

await server.register(cors, {
  origin: true
});

function parsePositiveInteger(value: unknown, fallback: number): number {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

server.get('/health', async () => ({ status: 'ok' }));

server.get('/champions', async (request) => {
  const query = request.query as {
    locale?: string;
    search?: string;
  };

  const { data: champions, version, locale } = await getChampions(query.locale);
  const search = query.search?.trim().toLowerCase();
  const data = search
    ? champions.filter((champion) => {
        return (
          champion.name.toLowerCase().includes(search) ||
          champion.slug.includes(search) ||
          champion.riotId.toLowerCase().includes(search)
        );
      })
    : champions;

  return {
    data,
    meta: {
      count: data.length,
      locale,
      version,
      source: 'riot-data-dragon'
    }
  };
});

server.get('/champions/:slug/builds', async (request) => {
  const { slug } = request.params as { slug: string };
  const query = request.query as {
    limit?: string;
    sort?: string;
  };
  const champion = await getChampionBySlug(slug);

  if (!champion) {
    return {
      data: [],
      meta: {
        count: 0,
        champion: slug,
        source: 'community-builds'
      }
    };
  }

  const data = listBuilds({
    champion: slug,
    sort: query.sort,
    limit: parsePositiveInteger(query.limit, 50)
  });

  return {
    data,
    meta: {
      count: data.length,
      champion: slug,
      source: 'community-builds'
    }
  };
});

server.get('/champions/:slug', async (request, reply) => {
  const { slug } = request.params as { slug: string };
  const query = request.query as {
    locale?: string;
  };
  const champion = await getChampionBySlug(slug, query.locale);

  if (!champion) {
    return reply.status(404).send({
      error: 'Champion not found',
      slug
    });
  }

  return {
    data: champion.data,
    meta: {
      locale: champion.locale,
      version: champion.version,
      source: 'riot-data-dragon'
    }
  };
});

server.get('/items', async (request) => {
  const query = request.query as {
    locale?: string;
    search?: string;
  };
  const { data: items, version, locale } = await getItems(query.locale);
  const search = query.search?.trim().toLowerCase();
  const data = search
    ? items.filter((item) => {
        return (
          item.name.toLowerCase().includes(search) ||
          item.itemId.toString() === search ||
          item.tags.some((tag) => tag.toLowerCase().includes(search))
        );
      })
    : items;

  return {
    data,
    meta: {
      count: data.length,
      locale,
      version,
      source: 'riot-data-dragon'
    }
  };
});

server.get('/summoner-spells', async (request) => {
  const query = request.query as {
    locale?: string;
    search?: string;
  };
  const { data: spells, version, locale } = await getSummonerSpells(query.locale);
  const search = query.search?.trim().toLowerCase();
  const data = search
    ? spells.filter((spell) => {
        return (
          spell.name.toLowerCase().includes(search) ||
          spell.riotId.toLowerCase().includes(search) ||
          spell.spellId.toString() === search
        );
      })
    : spells;

  return {
    data,
    meta: {
      count: data.length,
      locale,
      version,
      source: 'riot-data-dragon'
    }
  };
});

server.get('/augments', async () => ({
  data: listAugments(),
  meta: {
    count: listAugments().length,
    source: 'community-seed'
  }
}));

server.post('/builds', async (request, reply) => {
  try {
    const build = createBuild(request.body as BuildInput);

    return reply.status(201).send({
      data: build
    });
  } catch (error) {
    return reply.status(400).send({
      error: error instanceof Error ? error.message : 'Invalid build payload'
    });
  }
});

server.get('/builds', async (request) => {
  const query = request.query as {
    champion?: string;
    search?: string;
    sort?: string;
    limit?: string;
  };
  const data = listBuilds({
    champion: query.champion,
    search: query.search,
    sort: query.sort,
    limit: parsePositiveInteger(query.limit, 50)
  });

  return {
    data,
    meta: {
      count: data.length,
      source: 'community-builds'
    }
  };
});

server.get('/builds/:id', async (request, reply) => {
  const { id } = request.params as { id: string };
  const build = getBuild(id);

  if (!build) {
    return reply.status(404).send({
      error: 'Build not found',
      id
    });
  }

  return {
    data: {
      ...build,
      comments: listComments(id)
    }
  };
});

server.post('/builds/:id/vote', async (request, reply) => {
  const { id } = request.params as { id: string };
  const body = request.body as {
    value?: number;
    voterId?: string;
  };

  if (![1, 0, -1].includes(Number(body.value))) {
    return reply.status(400).send({
      error: 'Vote value must be 1, 0, or -1'
    });
  }

  const build = voteBuild(
    id,
    typeof body.voterId === 'string' ? body.voterId : request.ip,
    Number(body.value) as VoteValue
  );

  if (!build) {
    return reply.status(404).send({
      error: 'Build not found',
      id
    });
  }

  return {
    data: build
  };
});

server.get('/builds/:id/comments', async (request, reply) => {
  const { id } = request.params as { id: string };

  if (!getBuild(id)) {
    return reply.status(404).send({
      error: 'Build not found',
      id
    });
  }

  const data = listComments(id);

  return {
    data,
    meta: {
      count: data.length,
      source: 'community-comments'
    }
  };
});

server.post('/builds/:id/comments', async (request, reply) => {
  const { id } = request.params as { id: string };

  try {
    const comment = addComment(
      id,
      request.body as {
        authorName?: string;
        content?: string;
      }
    );

    if (!comment) {
      return reply.status(404).send({
        error: 'Build not found',
        id
      });
    }

    return reply.status(201).send({
      data: comment
    });
  } catch (error) {
    return reply.status(400).send({
      error: error instanceof Error ? error.message : 'Invalid comment payload'
    });
  }
});

server.get('/summoner/:riotId', async (request) => {
  const { riotId } = request.params as { riotId: string };
  return { riotId, source: 'stub' };
});

server.get('/leaderboard', async () => ({
  data: listBuilds({ sort: 'top', limit: 25 }),
  source: 'community-builds'
}));

const port = Number(process.env.API_PORT ?? 3001);
const host = process.env.HOST ?? '0.0.0.0';

await server.listen({ port, host });
