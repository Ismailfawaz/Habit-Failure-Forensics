import React, { useState, useEffect } from 'react';
import { Bell, BellRing, Loader2 } from 'lucide-react';
import api from '../services/api';
import clsx from 'clsx';

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY;

// Utility function to convert base64 to Uint8Array
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const NotificationToggle = () => {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      setIsSupported(true);
      checkSubscription();
    } else {
      setLoading(false);
    }
  }, []);

  const checkSubscription = async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        setIsSubscribed(true);
      }
    } catch (err) {
      console.error('Service Worker registration failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const subscribeUser = async () => {
    setLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        throw new Error('Permission not granted for Notification');
      }

      const registration = await navigator.serviceWorker.ready;
      const convertedVapidKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertedVapidKey
      });

      // Send to backend
      await api.post('/notifications/subscribe', { subscription });
      setIsSubscribed(true);
    } catch (err) {
      console.error('Failed to subscribe the user: ', err);
      alert('Failed to enable notifications. Please check browser permissions.');
    } finally {
      setLoading(false);
    }
  };

  if (!isSupported) return null;

  return (
    <button
      onClick={isSubscribed ? null : subscribeUser}
      disabled={loading || isSubscribed}
      className={clsx(
        "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all border",
        isSubscribed 
          ? "bg-success/10 text-success border-success/20 cursor-default"
          : "bg-surface hover:bg-surface/80 border-white/10 hover:border-white/20 text-muted hover:text-text"
      )}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : isSubscribed ? (
        <BellRing className="w-4 h-4" />
      ) : (
        <Bell className="w-4 h-4" />
      )}
      {loading ? 'Checking...' : isSubscribed ? 'Alerts Enabled' : 'Enable Push Alerts'}
    </button>
  );
};

export default NotificationToggle;
