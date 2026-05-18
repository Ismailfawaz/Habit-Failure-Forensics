import React, { useState } from 'react';
import NotificationToggle from '../components/NotificationToggle';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { User, Bell, Palette, Sun, Moon, Monitor, ShieldCheck } from 'lucide-react';

const Settings = () => {
  const { user, changePassword } = useAuth();
  const { theme, setTheme } = useTheme();

  const [newPassword, setNewPassword] = useState('');
  const [isChangingPwd, setIsChangingPwd] = useState(false);
  const [pwdStatus, setPwdStatus] = useState(null);

  const themeOptions = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setPwdStatus({ type: 'error', msg: 'Password must be at least 6 characters.' });
      return;
    }
    setIsChangingPwd(true);
    setPwdStatus(null);
    const res = await changePassword(newPassword);
    setIsChangingPwd(false);
    if (res.success) {
      setPwdStatus({ type: 'success', msg: 'Password updated successfully!' });
      setNewPassword('');
    } else {
      setPwdStatus({ type: 'error', msg: res.error });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Account Section */}
        <div className="glass-panel p-6 md:col-span-2 space-y-6">
          <div className="flex items-center gap-3 border-b border-black/5 dark:border-white/5 pb-4">
            <User className="w-5 h-5 text-primary" />
            <h3 className="text-lg font-semibold">Account Details</h3>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-muted mb-1">Email Address</label>
              <input 
                type="email" 
                value={user?.email || ''} 
                readOnly 
                className="input-field opacity-70 cursor-not-allowed" 
              />
              <p className="text-xs text-muted mt-2">Your email address is managed by your authentication provider.</p>
            </div>
          </div>
        </div>

        {/* Notifications Section */}
        <div className="glass-panel p-6 space-y-6">
          <div className="flex items-center gap-3 border-b border-black/5 dark:border-white/5 pb-4">
            <Bell className="w-5 h-5 text-secondary" />
            <h3 className="text-lg font-semibold">Notifications</h3>
          </div>
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Manage your push notification preferences for habit reminders and forensic alerts.
            </p>
            <div className="pt-2">
              <NotificationToggle />
            </div>
          </div>
        </div>

        {/* Appearance Section */}
        <div className="glass-panel p-6 md:col-span-3 space-y-6">
          <div className="flex items-center gap-3 border-b border-black/5 dark:border-white/5 pb-4">
            <Palette className="w-5 h-5 text-indigo-500" />
            <h3 className="text-lg font-semibold">Appearance</h3>
          </div>
          <div className="space-y-4 max-w-2xl">
            <p className="text-sm text-muted">Customize the look and feel of the application.</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              {themeOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setTheme(opt.value)}
                  className={`flex flex-col items-center gap-3 p-5 rounded-2xl border transition-all ${
                    theme === opt.value
                      ? 'bg-primary/10 border-primary text-primary shadow-sm'
                      : 'border-black/10 dark:border-white/10 text-muted hover:border-primary/50 hover:bg-surface/50'
                  }`}
                >
                  <opt.icon className="w-6 h-6" />
                  <span className="text-sm font-semibold">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Security Section */}
        <div className="glass-panel p-6 md:col-span-3 space-y-6">
          <div className="flex items-center gap-3 border-b border-black/5 dark:border-white/5 pb-4">
            <ShieldCheck className="w-5 h-5 text-success" />
            <h3 className="text-lg font-semibold">Security</h3>
          </div>
          <div className="space-y-4 max-w-md">
            <form onSubmit={handlePasswordChange} className="space-y-3">
              <label className="block text-sm font-medium text-muted">Change Password</label>
              <input 
                type="password" 
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="input-field"
                minLength={6}
              />
              <button 
                type="submit" 
                disabled={isChangingPwd || !newPassword}
                className="w-full py-2.5 px-4 bg-primary hover:bg-primary/90 disabled:opacity-50 text-white rounded-xl font-medium transition-all"
              >
                {isChangingPwd ? 'Updating...' : 'Update Password'}
              </button>
              {pwdStatus && (
                <p className={`text-sm mt-2 font-medium ${pwdStatus.type === 'error' ? 'text-accent' : 'text-success'}`}>
                  {pwdStatus.msg}
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
