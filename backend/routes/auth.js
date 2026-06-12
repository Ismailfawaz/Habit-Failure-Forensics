const express = require('express');
const router = express.Router();
const supabase = require('../services/supabase');
const jwt = require('jsonwebtoken');
const dns = require('dns');
const util = require('util');

const resolveMx = util.promisify(dns.resolveMx);
const resolve4 = util.promisify(dns.resolve4);

const JWT_SECRET = process.env.JWT_SECRET || 'hff_offline_secret_key';

async function isValidEmailDomain(email) {
  if (!email || !email.includes('@')) return false;
  const domain = email.split('@')[1];
  try {
    const mxRecords = await resolveMx(domain);
    if (mxRecords && mxRecords.length > 0) return true;
  } catch (err) {
    // Ignore and fallback to A record check
  }
  
  try {
    const aRecords = await resolve4(domain);
    return aRecords && aRecords.length > 0;
  } catch (err) {
    return false;
  }
}

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const isValidDomain = await isValidEmailDomain(email);
  if (!isValidDomain) {
    return res.status(400).json({ error: 'Please enter a valid email address. The domain does not exist.' });
  }

  // Online mode — real Supabase Auth
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return res.status(401).json({ error: error.message });
    if (!data.session) {
      return res.status(401).json({ error: 'Login successful but no session created. Please verify your email.' });
    }
    return res.json({ user: data.user, token: data.session.access_token });
  }

  // Offline mode — issue a local JWT
  const mockUser = { id: 'offline-user', email };
  const token = jwt.sign(mockUser, JWT_SECRET, { expiresIn: '7d' });
  res.json({ user: mockUser, token });
});

router.post('/register', async (req, res) => {
  const { email, password, name } = req.body;

  const isValidDomain = await isValidEmailDomain(email);
  if (!isValidDomain) {
    return res.status(400).json({ error: 'Please enter a valid email address. The domain does not exist.' });
  }

  if (supabase) {

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: name || '' } }
    });

    if (error) {
      console.error("SUPABASE REGISTER ERROR:", error);

      return res.status(400).json({
        error: error.message,
        details: error
      });
    }

    console.log("REGISTER SUCCESS:", data);

    return res.json({
      user: {
        ...data.user,
        display_name: name || ''
      },
      token: data.session?.access_token
    });
  }

  // Offline mode
  const mockUser = {
    id: 'offline-user',
    email,
    display_name: name || ''
  };

  const token = jwt.sign(mockUser, JWT_SECRET, { expiresIn: '7d' });

  res.json({ user: mockUser, token });
});

router.get('/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No token provided' });

  const token = authHeader.split(' ')[1];

  if (supabase) {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) return res.status(401).json({ error: 'Invalid token' });
    return res.json({ user });
  }

  // Offline mode — verify local JWT
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    res.json({ user: decoded });
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
});

router.post('/change-password', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No token provided' });
  const token = authHeader.split(' ')[1];
  const { newPassword } = req.body;

  if (!newPassword) return res.status(400).json({ error: 'New password is required' });

  if (supabase) {
    // 1. Verify token to get user ID
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return res.status(401).json({ error: 'Invalid token' });

    // 2. Update password using admin API
    const { error } = await supabase.auth.admin.updateUserById(user.id, { password: newPassword });
    if (error) return res.status(400).json({ error: error.message });

    return res.json({ message: 'Password updated successfully' });
  }

  // Offline mode
  try {
    jwt.verify(token, JWT_SECRET);
    res.json({ message: 'Password updated successfully (offline mode)' });
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
});

router.post('/reset-password', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  const isValidDomain = await isValidEmailDomain(email);
  if (!isValidDomain) {
    return res.status(400).json({ error: 'Please enter a valid email address. The domain does not exist.' });
  }

  if (supabase) {
    // Uses Supabase's built-in email service to send a recovery link
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ message: 'Password reset link sent successfully' });
  }

  // Offline mode
  res.json({ message: 'Password reset link simulated (offline mode)' });
});

module.exports = router;
