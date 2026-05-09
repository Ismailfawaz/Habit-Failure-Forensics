const supabase = require('../services/supabase');

const requireAuth = async (req, res, next) => {
  if (!supabase) {
    if (process.env.NODE_ENV === 'production') return res.status(503).json({ error: 'Database connection failed' });
    // Offline mode — inject a mock user so the app can still be explored
    req.user = { id: 'offline-user', email: 'offline@local.dev' };
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No token provided' });
  
  const token = authHeader.split(' ')[1];
  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  req.user = user;
  next();
};

module.exports = { requireAuth };
