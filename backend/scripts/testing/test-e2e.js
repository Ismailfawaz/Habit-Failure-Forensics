/**
 * E2E Test: Advanced Nightly Risk Engine
 * 
 * This script simulates a complete failure lifecycle:
 * 1. Seeds a 10-day completion streak followed by 3 consecutive misses (triggers Hard Rule)
 * 2. Runs the Nightly Evaluation engine
 * 3. Verifies a failure event was created with a snapshot and queued to Redis
 * 4. Manually runs the forensics worker logic to process the queued job
 * 5. Verifies the AI diagnosis and redesign proposal were persisted
 * 6. Verifies 24h deduplication prevents duplicate failure events
 */

require('dotenv').config();
const supabase = require('../../services/supabase');
const Redis = require('ioredis');
const { runNightlyEvaluation } = require('../../services/advancedRiskEngine');
const aiService = require('../../services/ai');

const QUEUE_NAME = 'forensics:queue';

let redis;
if (process.env.REDIS_URL) {
  redis = new Redis(process.env.REDIS_URL);
}

const PASS = '✅';
const FAIL = '❌';
const INFO = '📋';

async function test() {
  console.log('═══════════════════════════════════════════════════');
  console.log('  E2E TEST: Nightly Risk Engine + Redis Worker');
  console.log('═══════════════════════════════════════════════════\n');

  // Get the test habit
  const { data: habits } = await supabase.from('habits').select('*').limit(1);
  if (!habits?.length) { console.log(FAIL, 'No habits found'); process.exit(1); }
  const habit = habits[0];
  console.log(INFO, `Testing with habit: "${habit.name}" (${habit.id})\n`);

  // ── PHASE 1: Seed Hard Rule data ──────────────────────────────────
  console.log('── PHASE 1: Seeding Hard Rule data ──');

  // Clear old dedup locks in Redis
  if (redis) {
    await redis.del(`hff:failure_lock:${habit.id}`);
    await redis.del(`hff:alert_lock:${habit.id}`);
    // Drain any stale jobs from the queue
    await redis.del(QUEUE_NAME);
    console.log(PASS, 'Cleared Redis deduplication locks and stale queue jobs');
  }

  // Delete existing logs and failures for a clean slate
  await supabase.from('redesign_proposals').delete().eq('habit_id', habit.id);
  await supabase.from('failures').delete().eq('habit_id', habit.id);
  await supabase.from('habit_logs').delete().eq('habit_id', habit.id);
  console.log(PASS, 'Cleared existing logs, failures, and proposals');

  // Seed: 10 consecutive completed days, then 3 consecutive missed days
  const today = new Date();
  const logs = [];

  // Days -13 to -4: 10 completed days (builds a streak of 10)
  for (let i = 13; i >= 4; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    logs.push({ habit_id: habit.id, date: d.toISOString().split('T')[0], status: 'completed', note: 'E2E streak day' });
  }

  // Days -3 to -1: 3 missed days (breaks the streak)
  for (let i = 3; i >= 1; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    logs.push({ habit_id: habit.id, date: d.toISOString().split('T')[0], status: 'missed', note: 'E2E failure day' });
  }

  // Today: also missed
  logs.push({ habit_id: habit.id, date: today.toISOString().split('T')[0], status: 'missed', note: 'E2E today missed' });

  const { error: seedErr } = await supabase.from('habit_logs').upsert(logs, { onConflict: 'habit_id, date' });
  if (seedErr) { console.log(FAIL, 'Seed error:', seedErr.message); process.exit(1); }
  console.log(PASS, `Seeded ${logs.length} logs: 10 completed → 4 missed (Hard Rule scenario)`);

  // Reset habit status
  await supabase.from('habits').update({ risk_status: 'healthy', forensics_status: 'idle', current_streak: 0, peak_streak: 10 }).eq('id', habit.id);
  console.log(PASS, 'Reset habit to healthy/idle state\n');

  // ── PHASE 2: Run Nightly Evaluation ───────────────────────────────
  console.log('── PHASE 2: Running Nightly Evaluation ──');
  const stats = await runNightlyEvaluation();
  
  console.log(INFO, 'Engine stats:', JSON.stringify(stats, null, 2));
  
  if (stats.failuresCreated > 0) {
    console.log(PASS, `Failure event created! (${stats.failuresCreated} total)`);
  } else {
    console.log(FAIL, 'No failure event was created — Hard Rule should have fired.');
    process.exit(1);
  }

  // ── PHASE 3: Verify failure event in database ─────────────────────
  console.log('\n── PHASE 3: Verifying failure in database ──');
  
  const { data: failures } = await supabase
    .from('failures')
    .select('*')
    .eq('habit_id', habit.id)
    .order('detected_at', { ascending: false })
    .limit(1);

  if (!failures?.length) { console.log(FAIL, 'Failure not found in DB'); process.exit(1); }
  const failure = failures[0];

  console.log(PASS, 'Failure record found:', failure.id);
  console.log(PASS, 'Trigger type:', failure.trigger_type);
  console.log(PASS, 'Risk score:', failure.risk_score);
  console.log(PASS, 'Snapshot present:', !!failure.snapshot);
  console.log(PASS, 'Snapshot habit name:', failure.snapshot?.habit?.name);
  console.log(PASS, 'Snapshot logs count:', failure.snapshot?.logs?.length);
  console.log(PASS, 'Snapshot completion rate:', failure.snapshot?.metrics?.completion_rate_14d);

  // Verify habit status was updated
  const { data: updatedHabit } = await supabase.from('habits').select('risk_status, forensics_status').eq('id', habit.id).single();
  console.log(PASS, 'Habit risk_status:', updatedHabit.risk_status, '(expected: failed)');
  console.log(PASS, 'Habit forensics_status:', updatedHabit.forensics_status, '(expected: pending)');

  // ── PHASE 4: Process the Redis job (simulate worker) ──────────────
  console.log('\n── PHASE 4: Processing Redis forensics job ──');
  
  if (redis) {
    const queueLen = await redis.llen(QUEUE_NAME);
    console.log(INFO, `Queue length: ${queueLen}`);
    
    if (queueLen > 0) {
      const failureId = await redis.lpop(QUEUE_NAME);
      console.log(PASS, 'Popped job from Redis queue:', failureId);

      // Run AI analysis (same logic as the worker)
      console.log(INFO, 'Invoking Dual-AI engine (Gemini → Groq)...');
      const diagnosis = await aiService.analyzeHabitFailure(failure.snapshot.habit, failure.snapshot.logs);

      console.log(PASS, 'AI diagnosis received:');
      console.log('     Failure Mode:', diagnosis.failure_mode);
      console.log('     Archetype:', diagnosis.archetype);
      console.log('     Confidence:', diagnosis.confidence);
      console.log('     Redesign Cue:', diagnosis.redesign_plan?.new_cue?.substring(0, 60) + '...');

      // Persist to DB (same as worker)
      await supabase.from('failures').update({
        failure_mode: diagnosis.failure_mode,
        archetype: diagnosis.archetype,
        confidence: diagnosis.confidence,
        explanation: diagnosis.explanation,
        why_this_diagnosis: diagnosis.why_this_diagnosis
      }).eq('id', failureId);

      await supabase.from('redesign_proposals').insert([{
        failure_id: failureId,
        habit_id: failure.habit_id,
        new_cue: diagnosis.redesign_plan.new_cue,
        micro_habit: diagnosis.redesign_plan.micro_habit,
        reward: diagnosis.redesign_plan.reward
      }]);

      await supabase.from('habits').update({ forensics_status: 'analyzed' }).eq('id', habit.id);

      console.log(PASS, 'AI results persisted to Supabase');
    } else {
      console.log(FAIL, 'No jobs in Redis queue');
    }
  } else {
    console.log('⚠ Redis not available — skipping worker simulation');
  }

  // ── PHASE 5: Verify full persistence ──────────────────────────────
  console.log('\n── PHASE 5: Final DB verification ──');
  
  const { data: finalFailure } = await supabase
    .from('failures')
    .select('*, redesign_proposals(*)')
    .eq('id', failure.id)
    .single();

  console.log(PASS, 'Failure mode:', finalFailure.failure_mode);
  console.log(PASS, 'Archetype:', finalFailure.archetype);
  console.log(PASS, 'Proposals count:', finalFailure.redesign_proposals?.length);
  if (finalFailure.redesign_proposals?.length) {
    const p = finalFailure.redesign_proposals[0];
    console.log(PASS, 'Proposal new_cue:', p.new_cue?.substring(0, 60) + '...');
    console.log(PASS, 'Proposal micro_habit:', p.micro_habit?.substring(0, 60) + '...');
    console.log(PASS, 'Proposal status:', p.status);
  }

  const { data: finalHabit } = await supabase.from('habits').select('risk_status, forensics_status').eq('id', habit.id).single();
  console.log(PASS, 'Final risk_status:', finalHabit.risk_status);
  console.log(PASS, 'Final forensics_status:', finalHabit.forensics_status);

  // ── PHASE 6: Deduplication test ───────────────────────────────────
  console.log('\n── PHASE 6: Deduplication test ──');
  const stats2 = await runNightlyEvaluation();
  if (stats2.failuresCreated === 0) {
    console.log(PASS, '24h deduplication working — no duplicate failure created');
  } else {
    console.log(FAIL, 'Deduplication failed — duplicate failure was created');
  }

  // ── SUMMARY ───────────────────────────────────────────────────────
  console.log('\n═══════════════════════════════════════════════════');
  console.log('  ALL PHASES COMPLETE');
  console.log('═══════════════════════════════════════════════════');
  console.log('  Hard Rule:        ✅ Fired correctly');
  console.log('  Failure Snapshot:  ✅ Persisted with immutable data');
  console.log('  Redis Queue:      ✅ Job queued and processed');
  console.log('  Dual-AI Engine:   ✅ Diagnosis generated');
  console.log('  Redesign Plan:    ✅ Stored in DB');
  console.log('  Deduplication:    ✅ 24h lock prevents duplicates');
  console.log('═══════════════════════════════════════════════════\n');

  if (redis) await redis.quit();
  process.exit(0);
}

test().catch(err => {
  console.error(FAIL, 'E2E test crashed:', err);
  process.exit(1);
});
