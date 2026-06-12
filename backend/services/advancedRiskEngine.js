const supabase = require('./supabase');
const Redis = require('ioredis');
const { QUEUE_NAME } = require('../workers/forensicsWorker');
const pushService = require('./pushService');

let redis;
if (process.env.REDIS_URL) {
  redis = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 3, retryStrategy: (times) => Math.min(times * 500, 3000) });
  redis.on('error', (err) => console.warn('[RiskEngine Redis] Connection error:', err.message));
}

/**
 * Creates a failure record and queues it for AI analysis.
 */
async function createFailureAndQueue(habit, triggerType, riskScore = 0) {
    // 1. Fetch recent logs for the snapshot
    const { data: logs } = await supabase
        .from('habit_logs')
        .select('*')
        .eq('habit_id', habit.id)
        .order('date', { ascending: false })
        .limit(30);

    // 2. Create the failure record with an immutable snapshot
    const { data: failure, error } = await supabase
        .from('failures')
        .insert([{
            habit_id: habit.id,
            trigger_type: triggerType,
            risk_score: riskScore,
            snapshot: { habit, logs: logs || [] }
        }])
        .select()
        .single();

    if (error) throw error;

    // 3. Update habit status
    await supabase.from('habits').update({ risk_status: 'failed', forensics_status: 'pending' }).eq('id', habit.id);

    // 4. Push the failure ID to Redis
    if (redis) {
        await redis.lpush(QUEUE_NAME, failure.id);
    }

    return failure;
}

/**
 * Auto-fills missing logs for all active habits from their creation date up to yesterday.
 * If a habit is paused, it fills missing days as 'skipped' to preserve streaks.
 * Otherwise, it fills them as 'missed'.
 */
async function autoFillMissingLogs() {
    console.log('[Auto-Fill] Checking for missing logs...');
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    const { data: habits, error: hErr } = await supabase.from('habits').select('*').eq('active', true);
    if (hErr) return console.error('Error fetching habits for auto-fill:', hErr);

    let insertedCount = 0;

    for (const habit of habits) {
        // Find dates that need filling (from creation to yesterday)
        const createdDate = new Date(habit.created_at);
        // Start from the day after creation, or the day of creation?
        // User requested: "Only the days after habit creation to be considered"
        let currentDay = new Date(createdDate);
        currentDay.setDate(currentDay.getDate() + 1); // Start from day AFTER creation
        
        const datesToFill = [];
        while (currentDay <= yesterday) {
            datesToFill.push(currentDay.toISOString().split('T')[0]);
            currentDay.setDate(currentDay.getDate() + 1);
        }

        if (datesToFill.length === 0) continue;

        // Fetch existing logs for this habit in that range
        const { data: existingLogs } = await supabase
            .from('habit_logs')
            .select('date')
            .eq('habit_id', habit.id)
            .gte('date', datesToFill[0])
            .lte('date', yesterdayStr);

        const existingDates = new Set(existingLogs?.map(l => l.date) || []);
        
        const missingDates = datesToFill.filter(d => !existingDates.has(d));
        
        if (missingDates.length > 0) {
            const fillStatus = habit.is_paused ? 'skipped' : 'missed';
            const logsToInsert = missingDates.map(date => ({
                habit_id: habit.id,
                date: date,
                status: fillStatus,
                note: habit.is_paused ? 'Auto-filled (Paused)' : 'Auto-filled (No data)'
            }));

            const { error: insErr } = await supabase.from('habit_logs').upsert(logsToInsert, { onConflict: 'habit_id, date' });
            if (!insErr) {
                insertedCount += logsToInsert.length;
            } else {
                console.error(`Error backfilling logs for habit ${habit.id}:`, insErr);
            }
        }
    }
    
    console.log(`[Auto-Fill] Completed. Inserted ${insertedCount} missing logs.`);
}

/**
 * Executes the Advanced 4-Signal Risk Engine script.
 * Calculates risk scores, enforces the Hard Rule, sets statuses,
 * queues pre-failure alerts, and creates failure snapshots for forensics.
 */
async function runNightlyEvaluation() {
  console.log('[Nightly Evaluation] 02:00 UTC ChronJob started.');
  
  if (!supabase) return { error: 'Supabase client not initialized' };

  // Step 1: Auto-fill missing logs up to yesterday
  await autoFillMissingLogs();

  let stats = {
    processed: 0,
    healthy: 0,
    atRisk: 0,
    preFailureAlerts: 0,
    failuresCreated: 0,
    errors: []
  };

  const BATCH_SIZE = 100;
  let lastId = null;
  let hasMore = true;
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const todayCutoff = todayStr;

  try {
    while (hasMore) {
      let query = supabase
        .from('habits')
        .select('*')
        .eq('active', true)
        .eq('is_paused', false)
        .order('id')
        .limit(BATCH_SIZE);
      
      if (lastId) {
        query = query.gt('id', lastId);
      }

      const { data: habits, error: hErr } = await query;
      if (hErr) throw hErr;

      if (habits.length === 0) {
        hasMore = false;
        break;
      }

      for (const habit of habits) {
        lastId = habit.id;
        stats.processed++;

        try {
          const { data: rawLogs, error: lErr } = await supabase
            .from('habit_logs')
            .select('*')
            .eq('habit_id', habit.id)
            .order('date', { ascending: false });

          if (lErr) throw lErr;

          // Ensure we only process up to today to prevent future log contamination
          const logs = rawLogs.filter(l => l.date <= todayCutoff);
          const createdDate = new Date(habit.created_at);
          const daysSinceCreation = Math.ceil((today - createdDate) / (1000 * 60 * 60 * 24));
          const isNewHabit = daysSinceCreation < 14;

          // === SIGNAL 1: Consecutive Misses (Max 40) ===
          let consecutiveBad = 0;
          for (const log of logs) {
            if (log.status === 'missed') {
                consecutiveBad++;
            } else if (log.status === 'completed') {
                break;
            }
            // If 'skipped', it's neutral, we just continue looking further back without incrementing consecutiveBad or breaking.
          }
          
          let s1Score = 0;
          if (consecutiveBad === 1) s1Score = 13;
          else if (consecutiveBad === 2) s1Score = 27;
          else if (consecutiveBad >= 3) s1Score = 40;

          // === SIGNAL 2: Streak Drop from Peak (Max 30) ===
          let s2Score = 0;
          const ninetyDaysAgo = new Date(today);
          ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
          const ninetyStr = ninetyDaysAgo.toISOString().split('T')[0];
          
          const logs90 = logs.filter(l => l.date >= ninetyStr);
          let peak90 = 0;
          let tempS = 0;
          for (let i = logs90.length - 1; i >= 0; i--) { // Traverse oldest to newest
              if (logs90[i].status === 'completed') {
                  tempS++;
                  if (tempS > peak90) peak90 = tempS;
              } else if (logs90[i].status === 'missed') {
                  tempS = 0;
              }
              // If 'skipped', it is neutral and does not break the streak
          }

          if (consecutiveBad > 0) { // Current streak is 0
            if (peak90 >= 3 && peak90 <= 6) s2Score = 10;
            else if (peak90 >= 7 && peak90 <= 13) s2Score = 20;
            else if (peak90 >= 14) s2Score = 30;
          }

          // === SIGNAL 3: Day-of-week Pattern (Max 20) ===
          let s3Score = 0;
          if (!isNewHabit && daysSinceCreation >= 28) {
            const currentDayOfWeek = today.getDay(); 
            let targetWeekdayLogs = logs.filter(l => new Date(l.date).getDay() === currentDayOfWeek);
            targetWeekdayLogs = targetWeekdayLogs.slice(0, 4); 
            
            let missedOccurrences = targetWeekdayLogs.filter(l => l.status !== 'completed').length;
            
            if (missedOccurrences === 2) s3Score = 10;
            else if (missedOccurrences === 3) s3Score = 15;
            else if (missedOccurrences === 4) s3Score = 20;

            if (missedOccurrences >= 2 && habit.schedule && habit.schedule.time) {
                const [hours, minutes] = habit.schedule.time.split(':');
                const sendAt = new Date(today);
                sendAt.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);

                if (sendAt > new Date()) {
                    try {
                        const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][currentDayOfWeek];
                        await supabase.from('scheduled_notifications').insert([{
                            user_id: habit.user_id,
                            habit_id: habit.id,
                            title: "Pattern Detected 👀",
                            body: `We noticed you often miss "${habit.name}" on ${dayName}s. You've got this today!`,
                            send_at: sendAt.toISOString()
                        }]);
                    } catch (e) {
                        console.error(`Error scheduling notification for habit ${habit.id}:`, e);
                    }
                }
            }
          }

          // === SIGNAL 4: Skip rate trend (Max 10) ===
          let s4Score = 0;
          if (!isNewHabit && logs.length > 0) {
            const current14 = logs.slice(0, Math.min(14, logs.length));
            const skips14 = current14.filter(l => l.status === 'skipped').length;
            const currentRate = skips14 / current14.length;

            const prev14 = logs.slice(14, Math.min(28, logs.length));
            let prevRate = 0;
            if (prev14.length > 0) {
               const skipsPrev14 = prev14.filter(l => l.status === 'skipped').length;
               prevRate = skipsPrev14 / prev14.length;
            }

            if (currentRate > prevRate + 0.1) s4Score = 10;
            else if (currentRate > prevRate) s4Score = 5;
          }

          // === EVALUATION & ACTION ===
          let totalScore = Math.min(s1Score + s2Score + s3Score + s4Score, 100);
          
          let finalTrigger = null;
          let hardRuleFired = false;
          
          if (consecutiveBad >= 3) {
             const { data: recentHistory } = await supabase
               .from('habit_logs')
               .select('status')
               .eq('habit_id', habit.id)
               .order('date', { ascending: false })
               .range(consecutiveBad, consecutiveBad + 6);
             
             const priorStreak = recentHistory?.filter(l => l.status === 'completed').length || 0;
             if (priorStreak >= 7) {
                 hardRuleFired = true;
             }
          }

          if (hardRuleFired) finalTrigger = 'hard_rule';
          else if (totalScore === 100) finalTrigger = 'high_risk';
          else if (totalScore >= 70) finalTrigger = 'medium_risk';

          if (finalTrigger) {
            console.log(`⚠️ Triggering analysis for ${habit.name} (Type: ${finalTrigger}, Score: ${totalScore})`);
            await createFailureAndQueue(habit, finalTrigger, totalScore);
            stats.failuresCreated++;
          } else if (totalScore >= 40) {
            await supabase.from('habits').update({ risk_status: 'at-risk' }).eq('id', habit.id);
            await pushService.notifyUser(habit.user_id, {
               title: "Don't break the chain! 🔗",
               body: `Your "${habit.name}" habit is starting to slip. You've got this!`,
               url: `/habit/${habit.id}`
            });
            stats.atRisk++;
            stats.preFailureAlerts++;
          } else {
            await supabase.from('habits').update({ risk_status: 'healthy' }).eq('id', habit.id);
            stats.healthy++;
          }

        } catch (habitError) {
          console.error(`Error evaluating habit ${habit.id}:`, habitError);
          stats.errors.push({ id: habit.id, error: habitError.message });
        }
      }
    }

    console.log('✅ Nightly Evaluation finished.', stats);
    return stats;
  } catch (err) {
    console.error('Fatal error in risk engine:', err);
    throw err;
  }
}

/**
 * Manually trigger analysis for a specific habit (e.g. from UI)
 */
async function triggerManualAnalysis(habitId) {
    const { data: habit } = await supabase.from('habits').select('*').eq('id', habitId).single();
    if (!habit) throw new Error('Habit not found');

    const failure = await createFailureAndQueue(habit, 'manual_trigger', 0);
    return failure;
}

module.exports = { runNightlyEvaluation, triggerManualAnalysis };
