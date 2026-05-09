const express = require('express');
const router = express.Router();
const supabase = require('../services/supabase');
const { requireAuth } = require('../middleware/auth');
const { triggerManualAnalysis } = require('../services/advancedRiskEngine');

router.use(requireAuth);

// Get failures and redesigns for habit
router.get('/habit/:habitId', async (req, res) => {
  const { data: failures, error } = await supabase
    .from('failures')
    .select(`*, redesign_proposals(*)`)
    .eq('habit_id', req.params.habitId)
    .order('detected_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  return res.json(failures);
});

// Manual AI Analysis — triggered by user clicking "Analyze" button
router.post('/analyze/:habitId', async (req, res) => {
  try {
    const failureEvent = await triggerManualAnalysis(req.params.habitId);
    res.json({ status: 'queued', failureId: failureEvent.id, message: 'Analysis queued successfully. Please wait.' });
  } catch (err) {
    console.error('Analysis error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Accept redesign
router.post('/:id/redesign/accept', async (req, res) => {
  // 1. Mark proposal as accepted
  const { data: proposal, error: propErr } = await supabase
    .from('redesign_proposals')
    .update({ status: 'accepted' })
    .eq('failure_id', req.params.id)
    .select()
    .single();
    
  if (propErr) return res.status(500).json({ error: propErr.message });

  // 3. Update the habit with the new cue, micro_habit, and reward
  const { error: updateErr } = await supabase
    .from('habits')
    .update({ 
      cue: proposal.new_cue,
      micro_habit: proposal.micro_habit,
      reward: proposal.reward
    })
    .eq('id', proposal.habit_id);

  if (updateErr) return res.status(500).json({ error: updateErr.message });

  return res.json({ proposal, message: 'Habit successfully restructured' });
});

// Reject redesign
router.post('/:id/redesign/reject', async (req, res) => {
  const { data, error } = await supabase
    .from('redesign_proposals')
    .update({ status: 'rejected' })
    .eq('failure_id', req.params.id)
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

module.exports = router;
