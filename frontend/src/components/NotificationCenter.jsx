import React, { useState, useRef, useEffect } from 'react';
import { Bell, AlertTriangle, ShieldAlert } from 'lucide-react';
import clsx from 'clsx';
import { Link } from 'react-router-dom';

const NotificationCenter = () => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const [notifications, setNotifications] = useState([]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 relative text-muted hover:text-text transition-colors"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-accent rounded-full border-2 border-surface animate-pulse"></span>
        )}
      </button>

      {isOpen && (
        <div className="!absolute right-0 top-full mt-2 w-80 glass-panel border border-white/10 shadow-2xl z-50 overflow-hidden animate-in">
          <div className="flex items-center justify-between p-4 border-b border-white/5 bg-surface/50">
            <h3 className="font-semibold text-text">Notifications</h3>
            {unreadCount > 0 && (
              <button onClick={markAllRead} className="text-xs text-primary hover:text-primary/80 font-medium">
                Mark all as read
              </button>
            )}
          </div>
          
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-muted">
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>You're all caught up!</p>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {notifications.map(n => (
                  <Link 
                    key={n.id}
                    to={`/habit/${n.habitId}`}
                    onClick={() => setIsOpen(false)}
                    className={clsx(
                      "block p-4 hover:bg-white/5 transition-colors",
                      !n.read && "bg-accent/5 hover:bg-accent/10"
                    )}
                  >
                    <div className="flex gap-3">
                      <div className="mt-1">
                        {n.type === 'warning' ? (
                          <AlertTriangle className="w-5 h-5 text-accent" />
                        ) : (
                          <ShieldAlert className="w-5 h-5 text-secondary" />
                        )}
                      </div>
                      <div>
                        <p className={clsx("text-sm", !n.read ? "text-text font-medium" : "text-muted")}>
                          {n.message}
                        </p>
                        <p className="text-xs text-muted mt-1">{n.time}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationCenter;
