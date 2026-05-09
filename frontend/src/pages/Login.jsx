import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2, ArrowLeft, MailCheck } from 'lucide-react';
import GridScan from '../components/GridScan';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [view, setView] = useState('auth'); // 'auth' | 'forgot' | 'reset-sent'
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login, register, resetPassword } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const success = isRegister
        ? await register(email, password, name)
        : await login(email, password);

      if (success) {
        navigate('/');
      } else {
        setError(isRegister ? 'Registration failed. Try a different email.' : 'Invalid email or password.');
      }
    } catch (err) {
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await resetPassword(email);
      if (res.success) {
        setView('reset-sent');
      } else {
        setError(res.error);
      }
    } catch (err) {
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const goBackToAuth = () => {
    setView('auth');
    setError('');
    setPassword('');
  };

  return (
    <div className="dark min-h-screen flex items-center justify-center bg-black px-4 relative overflow-hidden">
      {/* GridScan Background */}
      <div className="fixed inset-0 z-0">
        <GridScan
          sensitivity={0.55}
          lineThickness={1}
          linesColor="#1e1b4b"
          gridScale={0.1}
          scanColor="#06B6D4"
          scanOpacity={0.35}
          enablePost
          bloomIntensity={0.6}
          chromaticAberration={0.002}
          noiseIntensity={0.01}
          scanDuration={3.0}
          scanDelay={1.5}
        />
      </div>

      <div className="max-w-sm w-full space-y-8 relative z-10 text-white">
        <div className="flex flex-col items-center">
          <h2 className="text-4xl font-bold bg-gradient-to-r from-cyan-400 to-indigo-400 bg-clip-text text-transparent">
            Habit Forensics
          </h2>
          <p className="text-gray-400 mt-2 text-sm">
            {view === 'forgot' && 'Reset your password'}
            {view === 'reset-sent' && 'Check your inbox'}
            {view === 'auth' && (isRegister ? 'Create your account to start tracking' : 'Diagnose and redesign your habits')}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center">
            {error}
          </div>
        )}

        {/* ── Reset Sent Confirmation ── */}
        {view === 'reset-sent' && (
          <div className="space-y-6 text-center animate-in">
            <div className="flex justify-center">
              <MailCheck className="w-12 h-12 text-emerald-400" />
            </div>
            <div className="space-y-2">
              <p className="text-white font-medium">Password reset link sent!</p>
              <p className="text-sm text-gray-400">
                We've sent a reset link to <span className="font-semibold text-white">{email}</span>.
              </p>
            </div>
            <button type="button" onClick={goBackToAuth} className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium transition-all active:scale-[0.98] border border-white/10">
              Back to Sign In
            </button>
          </div>
        )}

        {/* ── Forgot Password Form ── */}
        {view === 'forgot' && (
          <form className="space-y-6 animate-in" onSubmit={handleForgotPassword}>
            <div>
              <input id="reset-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent border-b border-white/20 focus:border-cyan-400 py-3 text-white placeholder-gray-500 outline-none transition-colors"
                placeholder="Email address" />
              <p className="text-xs text-gray-500 mt-2">Enter your email and we'll send a reset link.</p>
            </div>
            <button type="submit" disabled={submitting} className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-medium transition-all active:scale-[0.98] disabled:opacity-50">
              {submitting ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Send Reset Link'}
            </button>
            <div className="text-center">
              <button type="button" onClick={goBackToAuth} className="text-sm text-gray-500 hover:text-cyan-400 transition-colors inline-flex items-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
              </button>
            </div>
          </form>
        )}

        {/* ── Login / Register Form ── */}
        {view === 'auth' && (
          <>
            <form className="space-y-5" onSubmit={handleSubmit}>
              {isRegister && (
                <input id="name" type="text" required value={name} onChange={(e) => setName(e.target.value)}
                  className="w-full bg-transparent border-b border-white/20 focus:border-cyan-400 py-3 text-white placeholder-gray-500 outline-none transition-colors"
                  placeholder="Your name" />
              )}
              <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent border-b border-white/20 focus:border-cyan-400 py-3 text-white placeholder-gray-500 outline-none transition-colors"
                placeholder="Email address" />
              <input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-transparent border-b border-white/20 focus:border-cyan-400 py-3 text-white placeholder-gray-500 outline-none transition-colors"
                placeholder="Password" />
              {!isRegister && (
                <div className="text-right">
                  <button type="button" onClick={() => { setView('forgot'); setError(''); }} className="text-xs text-gray-500 hover:text-cyan-400 transition-colors">
                    Forgot Password?
                  </button>
                </div>
              )}
              <button type="submit" disabled={submitting} className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-medium transition-all active:scale-[0.98] disabled:opacity-50">
                {submitting ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : isRegister ? 'Create Account' : 'Sign In'}
              </button>
            </form>

            <div className="text-center">
              <button type="button" onClick={() => { setIsRegister(!isRegister); setError(''); }} className="text-sm text-gray-500 hover:text-cyan-400 transition-colors">
                {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Register"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Login;

