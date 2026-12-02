// Run once: npx tsx scripts/register-cron.ts  (registers the daily trial-reminder job for the preview)
import { totalum } from 'totalum-sdk';

const url = process.env.NEXT_PUBLIC_APP_URL;
if (!url) throw new Error('NEXT_PUBLIC_APP_URL missing');
const jobs = await totalum.cron.list();
if (!jobs.some((j) => j.name === 'avisos-prueba')) {
  const job = await totalum.cron.create({ name: 'avisos-prueba', env: 'dev', schedule: '0 9 * * *', timezone: 'Europe/Madrid', request: { method: 'POST', url: `${url}/api/cron/avisos` } });
  console.log('created', job.id);
} else console.log('already exists');
