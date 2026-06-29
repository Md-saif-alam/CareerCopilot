import cron from 'node-cron';
import { checkAndScheduleReminders } from './agents/interviewSchedulerAgent.js';

// Run interview scheduler scans every 15 minutes
cron.schedule('*/15 * * * *', async () => {
  console.log('[Scheduler] Executing interview reminders check...');
  await checkAndScheduleReminders();
});

console.log('[Scheduler] Job Scheduler initialized successfully.');
