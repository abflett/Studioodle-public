import { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Sprout } from 'lucide-react';
import { analyticsChoice, chooseAnalytics } from '../platform/webAnalytics';

function subscribe(update: () => void) {
  window.addEventListener('analyticschange', update);
  return () => window.removeEventListener('analyticschange', update);
}

export function AnalyticsChoice({ site = false }: { site?: boolean }) {
  const choice = useSyncExternalStore(subscribe, analyticsChoice);
  const [editing, setEditing] = useState(site && import.meta.env.DEV);
  const change = (allow: boolean) => {
    chooseAnalytics(allow);
    setEditing(false);
  };
  const enabled = choice === 'on';
  const open = editing || (site && choice === null);
  const banner = site && document.getElementById('analytics-banner');
  const settings = <button className={site ? 'analytics-settings' : 'advanced-controls-setting'} onClick={() => {
    setEditing(true);
    if (banner) window.scrollTo({ top: 0, behavior: 'instant' });
  }}>Analytics settings · {enabled ? 'On' : 'Off'}</button>;
  const prompt = <div role="group" aria-label="Optional analytics" className="analytics-choice">
    <div>
      <strong><Sprout aria-hidden="true" size={22} /> Help Studioodle grow!</strong>
      <p>Which tools are a hit? Which languages should we add next? Allow analytics cookies to help us decide. Your artwork stays private. <a href="/privacy/#analytics" target="_blank" rel="noreferrer">Learn more</a></p>
    </div>
    <div className="analytics-actions">
      <button onClick={() => change(false)}>{enabled ? 'Turn off' : 'No thanks'}</button>
      <button onClick={() => change(true)}>Allow analytics</button>
    </div>
  </div>;
  if (!banner) return open ? prompt : settings;
  return <>
    {createPortal(<div className="analytics-strip" inert={!open}>
      <div>{prompt}</div>
    </div>, banner)}
    {!open && settings}
  </>;
}
