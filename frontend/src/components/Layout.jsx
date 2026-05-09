import React from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, LayoutDashboard, Settings } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import NotificationCenter from './NotificationCenter';

const Layout = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/' },
    { label: 'Settings', icon: Settings, path: '/settings' },
  ];

  return (
    <div className="flex bg-background min-h-screen text-text">
      {/* Sidebar */}
      <aside className="w-64 flex flex-col border-r border-black/5 dark:border-white/5 bg-surface/30">
        <div className="p-6 flex items-center gap-3">
          <img src="/icon.png" alt="HFF" className="w-8 h-8 rounded-full" />
          <span className="font-bold text-lg text-slate-500">
            Habit Forensics
          </span>
        </div>
        <nav className="flex-1 px-4 space-y-2 mt-4">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                location.pathname === item.path
                  ? 'bg-primary/20 text-secondary font-medium'
                  : 'text-muted hover:text-text hover:bg-white/5'
              }`}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="p-4 mt-auto">
          <button
            onClick={logout}
            className="flex items-center gap-3 w-full px-4 py-3 hover:bg-white/5 text-muted hover:text-accent rounded-xl transition-all"
          >
            <LogOut className="w-5 h-5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-20 border-b border-black/5 dark:border-white/5 flex items-center justify-between px-8">
          <h1 className="text-xl font-medium tracking-tight">
            {navItems.find(i => i.path === location.pathname)?.label || 'Overview'}
          </h1>
          <div className="flex items-center gap-4">
            <NotificationCenter />
            <div className="flex items-center gap-3 px-3 py-1.5 rounded-full bg-surface border border-black/5 dark:border-white/5">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-sm font-medium text-secondary">
                {user?.email?.[0].toUpperCase()}
              </div>
              <span className="text-sm font-medium text-muted hidden md:block">
                {user?.email?.split('@')[0]}
              </span>
            </div>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-8">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
