import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { AuthProvider } from './auth/AuthProvider';
import { queryClient } from './lib/queryClient';
import { initOfflineSync } from './offline/queue';
import './styles/globals.css';

// PWA (Wave 5 — Phase 12): register the service worker (autoUpdate) so the app
// installs + loads offline, then wire the offline write-queue to flush queued
// crew writes (mark-done / clock / photos) when connectivity returns.
registerSW({ immediate: true });
initOfflineSync();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
