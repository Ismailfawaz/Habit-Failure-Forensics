const webpush = require('web-push');
const supabase = require('./supabase');

webpush.setVapidDetails(
  'mailto:admin@habitfailureforensics.com',
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

async function notifyUser(userId, payload) {
  if (!supabase) return;

  try {
    const { data: subscriptions, error } = await supabase
      .from('push_subscriptions')
      .select('*')
      .eq('user_id', userId);

    if (error) {
      console.error('[PushService] Error fetching subscriptions:', error.message);
      return;
    }

    if (!subscriptions || subscriptions.length === 0) {
      console.log(`[PushService] No subscriptions found for user ${userId}`);
      return;
    }

    const payloadString = JSON.stringify(payload);

    const promises = subscriptions.map(async (sub) => {
      const pushSubscription = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth
        }
      };

      try {
        await webpush.sendNotification(pushSubscription, payloadString);
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          // Subscription has expired or is no longer valid
          console.log('[PushService] Removing expired subscription', sub.id);
          await supabase.from('push_subscriptions').delete().eq('id', sub.id);
        } else {
          console.error('[PushService] Error sending notification:', err);
        }
      }
    });

    await Promise.all(promises);
    console.log(`[PushService] Sent notifications to ${subscriptions.length} devices for user ${userId}`);

  } catch (err) {
    console.error('[PushService] Unexpected error:', err.message);
  }
}

module.exports = { notifyUser };
