require('dotenv').config();
const supabase = require('./services/supabase');

async function check() {
  const { data, error } = await supabase.from('habits').select('id, name, active, risk_status');
  console.log('All habits:', JSON.stringify(data, null, 2));
  if (error) console.log('Error:', error.message);
  
  const { data: users } = await supabase.auth.admin.listUsers();
  console.log('Users:', users?.users?.map(u => ({ id: u.id, email: u.email })));
  process.exit(0);
}
check();
