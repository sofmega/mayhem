import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { getChampions } from './dataDragon.js';

const server = Fastify({ logger: true });

await server.register(cors, {
  origin: true
});

server.get('/health', async () => ({ status: 'ok' }));

server.get('/champions', async (request) => {
  const query = request.query as {
    locale?: string;
    search?: string;
  };

  const { champions, version, locale } = await getChampions(query.locale);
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

server.get('/champions/stats', async () => ({
  data: [],
  source: 'stub'
}));

server.get('/champions/:slug', async (request) => {
  const { slug } = request.params as { slug: string };
  return { slug, source: 'stub' };
});

server.get('/summoner/:riotId', async (request) => {
  const { riotId } = request.params as { riotId: string };
  return { riotId, source: 'stub' };
});

server.get('/leaderboard', async () => ({
  data: [],
  source: 'stub'
}));

const port = Number(process.env.API_PORT ?? 3001);
const host = process.env.HOST ?? '0.0.0.0';

await server.listen({ port, host });
