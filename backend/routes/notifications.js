const express = require('express');
const router = express.Router();
const supabase = require('../services/supabase');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.post('/subscribe', async (req, res) => {
  if (!supabase) return res.status(503).json({ error: 'Database unavailable' });

  const { subscription } = req.body;
  if (!subscription || !subscription.endpoint) {
    return res.status(400).json({ error: 'Invalid subscription object' });
  }

  const userId = req.user.id;

  try {
    const { error } = await supabase
      .from('push_subscriptions')
      .upsert({
        user_id: userId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth
      }, { onConflict: 'user_id, endpoint' });

    if (error) throw error;

    res.status(201).json({ status: 'subscribed' });
  } catch (err) {
    console.error('Subscription error:', err.message);
    res.status(500).json({ error: 'Failed to save subscription' });
  }
});

module.exports = router;
