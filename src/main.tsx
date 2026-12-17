import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    registerSW({immediate: true});
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) =>
        Promise.all(registrations.map((registration) => registration.unregister())),
      )
      .catch(() => undefined);
    if (typeof caches !== 'undefined') {
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) => k.startsWith('chat2action-shell-') || k.startsWith('workbox-'))
              .map((k) => caches.delete(k)),
          ),
        )
        .catch(() => undefined);
    }
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary
    fallbackTitle="Chat2Action encountered an unexpected display error"
    fallbackDescription="Your pasted chats are not sent anywhere automatically. Click below to reload the workspace."
    onReset={() => window.location.reload()}
  >
    <App />
  </ErrorBoundary>,
);
