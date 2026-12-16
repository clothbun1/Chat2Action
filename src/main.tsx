import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({immediate: true});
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
