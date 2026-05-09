require('dotenv').config();
const supabase = require('./services/supabase');

async function seedFailure() {
  console.log('Seeding failure pattern...');
  if (!supabase) throw new Error('Supabase client not initialized');

  // Get the first habit
  const { data: habits, error: hErr } = await supabase.from('habits').select('id').limit(1);
  if (hErr || !habits.length) throw new Error('No habits found to seed failure for');
  
  const habitId = habits[0].id;
  const today = new Date();
  
  // Seed 4 consecutive misses leading up to today
  const logs = [];
  for (let i = 0; i < 4; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    logs.push({
      habit_id: habitId,
      date: date.toISOString().split('T')[0],
      status: 'missed',
      note: 'Simulated failure for risk engine test'
    });
  }

  // Upsert the logs
  const { error: lErr } = await supabase.from('habit_logs').upsert(logs, { onConflict: 'habit_id, date' });
  if (lErr) throw lErr;

  console.log(`Successfully seeded failure logs for habit ${habitId}.`);
  console.log('You should now run: node test-cron.js');
  process.exit(0);
}

seedFailure().catch(console.error);
