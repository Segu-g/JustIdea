import { createRoot } from 'react-dom/client';
import { Run } from './views/Run';
import { Setup } from './views/Setup';
import { Display } from './views/Display';
import './style.css';

// ?view=run(進行・既定) / setup(設定) / display(表示)
const v = new URLSearchParams(location.search).get('view');
const View = v === 'display' ? Display : v === 'setup' ? Setup : Run;
document.body.dataset.view = v === 'display' ? 'display' : v === 'setup' ? 'setup' : 'run';
createRoot(document.getElementById('root')!).render(<View />);
