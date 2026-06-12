const express = require('express');
const router = express.Router();
const supabase = require('../services/supabase');
const { requireAuth } = require('../middleware/auth');
const { suggestHabitDetails } = require('../services/ai');

router.use(requireAuth);

// Get all habits for user
router.get('/', async (req, res) => {
  const { data, error } = await supabase
    .from('habits')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

// Create new habit
router.post('/', async (req, res) => {
  const newHabit = { ...req.body, user_id: req.user.id };

  const { data, error } = await supabase
    .from('habits')
    .insert([newHabit])
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  return res.status(201).json(data);
});

// Suggest habit details using AI
router.post('/suggest', async (req, res) => {
  const { name, goal } = req.body;
  if (!name) return res.status(400).json({ error: 'Habit name is required for suggestions' });
  
  try {
    const suggestions = await suggestHabitDetails(name, goal);
    return res.json(suggestions || {});
  } catch (err) {
    console.error('AI suggestion failed:', err);
    return res.status(500).json({ error: 'AI suggestion failed' });
  }
});

// Get habit by ID
router.get('/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('habits')
    .select('*')
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .single();
  if (error) return res.status(404).json({ error: 'Habit not found' });
  return res.json(data);
});

// Check-in (log habit)
router.post('/:id/checkin', async (req, res) => {
  const { status, note, date } = req.body;

  const { data: habit } = await supabase
    .from('habits')
    .select('id, name, peak_streak')
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .single();
  if (!habit) return res.status(404).json({ error: 'Habit not found' });

  const requestDateStr = date || new Date().toISOString().split('T')[0];
  
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const yesterday = new Date(now);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  if (requestDateStr !== todayStr && requestDateStr !== yesterdayStr) {
    return res.status(400).json({ error: 'Check-ins are only allowed for today or yesterday (24hr grace period).' });
  }

  const newLog = {
    habit_id: habit.id,
    date: date || new Date().toISOString().split('T')[0],
    status,
    note
  };
  const { data, error } = await supabase
    .from('habit_logs')
    .upsert([newLog], { onConflict: 'habit_id, date' })
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });

  // Calculate streak and check for milestones
  let milestone = null;
  if (status === 'completed') {
    const { data: allLogs } = await supabase
      .from('habit_logs')
      .select('date, status')
      .eq('habit_id', habit.id)
      .order('date', { ascending: false });

    let currentStreak = 0;
    if (allLogs && allLogs.length > 0) {
      let expectedDate = new Date(allLogs[0].date);
      for (const log of allLogs) {
        const logDate = new Date(log.date);
        const diffDays = Math.round((expectedDate - logDate) / (1000 * 60 * 60 * 24));
        
        if (diffDays > 0) {
           break; // Streak broken by missing days
        }
        
        if (log.status === 'completed') {
            currentStreak++;
            expectedDate.setUTCDate(expectedDate.getUTCDate() - 1);
        } else if (log.status === 'skipped') {
            expectedDate.setUTCDate(expectedDate.getUTCDate() - 1);
        } else if (log.status === 'missed') {
            break;
        }
      }
    }

    // Update streak and reset risk status on habit record
    const updateFields = {
      current_streak: currentStreak,
      risk_status: 'healthy',
      forensics_status: 'idle' // Use 'idle' instead of null to prevent not-null constraint errors
    };
    if (currentStreak > (habit.peak_streak || 0)) {
      updateFields.peak_streak = currentStreak;
    }
    const { error: updateError } = await supabase.from('habits').update(updateFields).eq('id', habit.id);
    if (updateError) {
      console.error('Failed to update habit stats:', updateError);
    }

    const MILESTONES = [7, 15, 30];
    if (MILESTONES.includes(currentStreak)) {
      milestone = { streak: currentStreak, habitName: habit.name || 'your habit' };
    }
  }

  return res.status(201).json({ log: data, milestone });
});

// Get today's check-in status for all user's habits
router.get('/logs/today', async (req, res) => {
  const today = new Date().toISOString().split('T')[0];

  // First get all user's habit IDs
  const { data: habits } = await supabase
    .from('habits')
    .select('id')
    .eq('user_id', req.user.id);

  if (!habits || habits.length === 0) return res.json({});

  const habitIds = habits.map(h => h.id);

  const { data: logs, error } = await supabase
    .from('habit_logs')
    .select('habit_id, status')
    .in('habit_id', habitIds)
    .eq('date', today);

  if (error) return res.status(500).json({ error: error.message });

  // Build a map: { habitId: status }
  const todayMap = {};
  for (const log of logs) {
    todayMap[log.habit_id] = log.status;
  }
  return res.json(todayMap);
});


// Get logs for habit
router.get('/:id/logs', async (req, res) => {
  const { data, error } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('habit_id', req.params.id)
    .order('date', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

// Update habit
router.patch('/:id', async (req, res) => {
  const allowed = ['name', 'goal', 'cue', 'micro_habit', 'reward', 'identity_statement', 'environment_context', 'schedule', 'active'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'No valid fields to update' });
  }

  const { data, error } = await supabase
    .from('habits')
    .update(updates)
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

// Delete habit (cascades to logs, failures, proposals via DB constraints)
router.delete('/:id', async (req, res) => {
  const { error } = await supabase
    .from('habits')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user.id);
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ message: 'Habit deleted' });
});

// Toggle pause status for a habit
router.patch('/:id/pause', async (req, res) => {
  const { is_paused } = req.body;

  const { data, error } = await supabase
    .from('habits')
    .update({ is_paused })
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

// Global Vacation Mode: Pause/Resume all active habits
router.post('/vacation', async (req, res) => {
  const { pause } = req.body;

  // We update all habits for this user that are active
  const { data, error } = await supabase
    .from('habits')
    .update({ is_paused: pause })
    .eq('user_id', req.user.id)
    .eq('active', true)
    .select();
  
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ message: `Vacation mode ${pause ? 'enabled' : 'disabled'}`, updated: data.length });
});

module.exports = router;
