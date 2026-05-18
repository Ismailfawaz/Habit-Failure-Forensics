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
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex w-64 flex-col border-r border-black/5 dark:border-white/5 bg-surface/30">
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
      <main className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">
        <header className="h-16 md:h-20 border-b border-black/5 dark:border-white/5 flex items-center justify-between px-4 md:px-8">
          <h1 className="text-lg md:text-xl font-medium tracking-tight">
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
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface/90 backdrop-blur-md border-t border-black/5 dark:border-white/5 z-50 flex items-center justify-around px-2 pb-safe pt-2">
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-all ${
              location.pathname === item.path
                ? 'text-secondary font-medium'
                : 'text-muted hover:text-text'
            }`}
          >
            <item.icon className="w-5 h-5" />
            <span className="text-[10px]">{item.label}</span>
          </Link>
        ))}
        <button
          onClick={logout}
          className="flex flex-col items-center gap-1 p-2 text-muted hover:text-accent rounded-xl transition-all"
        >
          <LogOut className="w-5 h-5" />
          <span className="text-[10px]">Sign Out</span>
        </button>
      </nav>
    </div>
  );
};

export default Layout;
