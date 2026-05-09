require('dotenv').config();
const { notifyUser } = require('./services/pushService');
const supabase = require('./services/supabase');

async function testPush() {
  console.log('Fetching users to send a test notification...');
  
  // Get the first user ID from the database
  const { data: users, error } = await supabase.auth.admin.listUsers();
  
  if (error || !users?.users?.length) {
    console.error('Failed to fetch users or no users exist.', error?.message);
    process.exit(1);
  }

  // We'll test with the first user found
  const testUser = users.users[0];
  console.log(`Sending test push to user: ${testUser.email} (${testUser.id})`);

  const testPayload = {
    title: '🔔 Test Notification',
    body: 'Your Web Push integration is working perfectly!',
    url: '/'
  };

  await notifyUser(testUser.id, testPayload);
  
  console.log('Test complete. If the user was subscribed on the frontend, they should have received a popup.');
  process.exit(0);
}

testPush();
