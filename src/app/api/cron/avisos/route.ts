import { cronJob } from '@/lib/cron-job';
import { sendTrialReminders } from '@/lib/billing';

// Daily: trial reminders (3 days, 1 day, last day) and a safety-net sync of trials that already ended.
export const POST = (req: Request) => cronJob(req, 'avisos de prueba', () => sendTrialReminders());
