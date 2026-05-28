import 'dotenv/config';
import type { Job } from 'bullmq';
import { createWorker } from './queue.js';

createWorker(async (job: Job) => {
  return {
    jobId: job.id,
    name: job.name
  };
});
