import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

// The Android app has its own offline page, and a service worker would bypass its native bridge.
if (import.meta.env.PROD && 'serviceWorker' in navigator && !window.Capacitor?.isNativePlatform?.())
  navigator.serviceWorker.register('/sw.js').catch(error => console.warn('Offline page is unavailable', error));

createRoot(document.getElementById('root')).render(<App />);
