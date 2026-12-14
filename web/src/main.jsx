import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './Demo';
import './index.css';
import { registerServiceWorker } from './lib/registerServiceWorker';
import { initializeLanguage } from './lib/i18n';

registerServiceWorker();

initializeLanguage().finally(() => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
));
