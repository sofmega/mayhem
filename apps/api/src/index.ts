import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';

const server = Fastify({ logger: true });

await server.register(cors, {
  origin: true
});

server.get('/health', async () => ({ status: 'ok' }));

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
