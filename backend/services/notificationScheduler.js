const supabase = require('./supabase');
const pushService = require('./pushService');

async function processScheduledNotifications() {
  if (!supabase) return;

  try {
    const now = new Date().toISOString();
    
    // Find notifications that are due to be sent
    const { data: notifications, error } = await supabase
      .from('scheduled_notifications')
      .select('*')
      .eq('sent', false)
      .lte('send_at', now);

    if (error) {
      console.error('[Notification Scheduler] Error fetching notifications:', error.message);
      return;
    }

    if (!notifications || notifications.length === 0) {
      return; // Nothing to send
    }

    console.log(`[Notification Scheduler] Found ${notifications.length} scheduled notifications to send.`);

    for (const notification of notifications) {
      try {
        // Send push notification
        await pushService.notifyUser(notification.user_id, {
          title: notification.title,
          body: notification.body,
          url: `/habit/${notification.habit_id}`
        });

        // Mark as sent
        await supabase
          .from('scheduled_notifications')
          .update({ sent: true })
          .eq('id', notification.id);
          
      } catch (err) {
        console.error(`[Notification Scheduler] Failed to process notification ${notification.id}:`, err.message);
      }
    }
  } catch (err) {
    console.error('[Notification Scheduler] Unexpected error:', err.message);
  }
}

module.exports = { processScheduledNotifications };
