import { createRoot } from 'react-dom/client';
import { migrateStorage } from './legacy';
import { App } from './ui/App';
import { initLanguage } from './ui/platform';
import './ui/style.css';

for (const area of ['localStorage', 'sessionStorage'] as const) {
  try {
    migrateStorage(window[area]);
  } catch {
    // Storage is blocked or full. The program then starts without the old data.
  }
}
initLanguage();
createRoot(document.getElementById('root')!).render(<App />);
