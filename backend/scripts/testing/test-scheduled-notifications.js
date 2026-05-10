require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const supabase = require('../../services/supabase');
const { processScheduledNotifications } = require('../../services/notificationScheduler');

async function test() {
  console.log('Testing Scheduled Notifications...');

  if (!supabase) {
    console.error('Supabase client not initialized');
    process.exit(1);
  }

  // 1. Check if the table exists (this will fail if migration hasn't run)
  const { error: checkErr } = await supabase.from('scheduled_notifications').select('id').limit(1);
  
  if (checkErr && checkErr.code === '42P01') {
    console.error('❌ Table "scheduled_notifications" does not exist.');
    console.error('Please make sure you have run the migration script in your Supabase dashboard:');
    console.error('supabase/migrations/20260510000000_scheduled_notifications.sql');
    process.exit(1);
  }

  // 2. Insert a dummy notification for 1 minute ago
  const sendAt = new Date();
  sendAt.setMinutes(sendAt.getMinutes() - 1);

  // We need a valid user and habit to insert
  const { data: habits } = await supabase.from('habits').select('id, user_id').limit(1);
  if (!habits || habits.length === 0) {
    console.log('No habits found to test with.');
    process.exit(0);
  }

  const testHabit = habits[0];

  const { data: notification, error: insertErr } = await supabase
    .from('scheduled_notifications')
    .insert([{
      user_id: testHabit.user_id,
      habit_id: testHabit.id,
      title: 'Test Scheduled Notification',
      body: 'This is a test to verify the notification scheduler.',
      send_at: sendAt.toISOString(),
      sent: false
    }])
    .select()
    .single();

  if (insertErr) {
    console.error('Failed to insert test notification:', insertErr);
    process.exit(1);
  }

  console.log('✅ Inserted test scheduled notification:', notification.id);

  // 3. Run the scheduler manually
  console.log('Running scheduler...');
  await processScheduledNotifications();

  // 4. Verify it was marked as sent
  const { data: updated, error: verifyErr } = await supabase
    .from('scheduled_notifications')
    .select('sent')
    .eq('id', notification.id)
    .single();

  if (verifyErr) {
    console.error('Failed to verify notification status:', verifyErr);
    process.exit(1);
  }

  if (updated.sent) {
    console.log('✅ Success! The notification was processed and marked as sent.');
  } else {
    console.error('❌ Failure. The notification was not marked as sent.');
  }

  // Clean up
  await supabase.from('scheduled_notifications').delete().eq('id', notification.id);
  console.log('Cleaned up test data.');
  process.exit(0);
}

test();
