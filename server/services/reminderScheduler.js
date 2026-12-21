const { runReminderCheck } = require('./whatsappService');

let scheduledTask = null;

function startReminderScheduler() {
  if (scheduledTask) return scheduledTask;

  let cron;
  try {
    cron = require('node-cron');
  } catch {
    console.warn(
      'ℹ️ node-cron is not installed yet; automated 24-hour WhatsApp reminder scheduler is disabled until npm install node-cron.'
    );
    return null;
  }

  const schedule = process.env.WHATSAPP_CRON_SCHEDULE || '*/20 * * * *';
  if (!cron.validate(schedule)) {
    console.warn(`Invalid WHATSAPP_CRON_SCHEDULE "${schedule}", falling back to */20 * * * *`);
  }

  const expr = cron.validate(schedule) ? schedule : '*/20 * * * *';

  scheduledTask = cron.schedule(expr, async () => {
    try {
      const result = await runReminderCheck({ force: false });
      if (!result.skipped) {
        console.log(
          `📨 WhatsApp Reminder Cron: processed=${result.processed}, sent=${result.sentCount}, failed=${result.failedCount}`
        );
      }
    } catch (err) {
      console.error('WhatsApp Reminder Cron error:', err.message);
    }
  });

  console.log(`⏰ WhatsApp 24-hour reminder cron scheduled (${expr})`);
  return scheduledTask;
}

module.exports = { startReminderScheduler };
