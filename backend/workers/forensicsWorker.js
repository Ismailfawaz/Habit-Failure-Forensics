const Redis = require('ioredis');
const supabase = require('../services/supabase');
const aiService = require('../services/ai');

const QUEUE_NAME = 'forensics:queue';

async function startWorker() {
  if (!process.env.REDIS_URL || !supabase || !aiService) {
    console.warn('⚠ Forensics worker disabled: Missing REDIS_URL or AI service.');
    return;
  }

  const redis = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 3, retryStrategy: (times) => Math.min(times * 500, 3000) });
  redis.on('error', (err) => console.warn('[Worker Redis] Connection error:', err.message));
  console.log('✓ Forensics worker listening to Redis queue...');

  // Simple blocking pop loop
  while (true) {
    try {
      // Wait for a job to appear in the list
      const [, failureId] = await redis.blpop(QUEUE_NAME, 0);
      console.log(`[Worker] Picked up failure job: ${failureId}`);

      // 1. Fetch the failure snapshot
      const { data: failure, error: fErr } = await supabase
        .from('failures')
        .select('*')
        .eq('id', failureId)
        .single();

      if (fErr || !failure) {
        console.error(`[Worker] Failure not found: ${failureId}`);
        continue;
      }

      try {
        // 2. Call the Dual-AI orchestrator passing the snapshot and trigger type
        // Note: we use snapshot.habit and snapshot.logs to preserve the immutable state at failure time
        const diagnosis = await aiService.analyzeHabitFailure(failure.snapshot.habit, failure.snapshot.logs, failure.trigger_type);

        // 3. Update the failure record with AI insights
        await supabase.from('failures')
          .update({
            failure_mode: diagnosis.failure_mode,
            archetype: diagnosis.archetype,
            confidence: diagnosis.confidence,
            explanation: diagnosis.explanation,
            why_this_diagnosis: diagnosis.why_this_diagnosis
          })
          .eq('id', failureId);

        // 4. Save the redesign proposal
        await supabase.from('redesign_proposals')
          .insert([{
            failure_id: failureId,
            habit_id: failure.habit_id,
            new_cue: diagnosis.redesign_plan.new_cue,
            micro_habit: diagnosis.redesign_plan.micro_habit,
            reward: diagnosis.redesign_plan.reward
          }]);

        // 5. Mark habit forensics status as analyzed
        await supabase.from('habits')
          .update({ forensics_status: 'analyzed' })
          .eq('id', failure.habit_id);

        console.log(`[Worker] Successfully processed failure job: ${failureId}`);
      } catch (analysisErr) {
        console.error(`[Worker] Analysis error for failure ${failureId}:`, analysisErr.message);
        // Reset the habit's forensics_status to 'idle' so it doesn't get stuck in 'pending' forever
        await supabase.from('habits')
          .update({ forensics_status: 'idle' })
          .eq('id', failure.habit_id);
      }

    } catch (err) {
      console.error(`[Worker] Job error:`, err.message);
      // If redis or network is down, wait before retrying to prevent an infinite tight loop
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
}

module.exports = { startWorker, QUEUE_NAME };
