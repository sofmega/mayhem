import { Queue, Worker, type Job } from 'bullmq';

const connection = {
  url: process.env.REDIS_URL ?? 'redis://localhost:6379'
};

export const aramQueue = new Queue('aram-matches', { connection });

export function createWorker(processor: (job: Job) => Promise<unknown>) {
  return new Worker('aram-matches', processor, {
    connection,
    concurrency: 1,
    limiter: {
      max: 18,
      duration: 1000
    }
  });
}
