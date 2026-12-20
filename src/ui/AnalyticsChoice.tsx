import { useState, useSyncExternalStore } from 'react';
import { analyticsChoice, chooseAnalytics } from '../platform/webAnalytics';

function subscribe(update: () => void) {
  window.addEventListener('analyticschange', update);
  return () => window.removeEventListener('analyticschange', update);
}

export function AnalyticsChoice({ site = false }: { site?: boolean }) {
  const choice = useSyncExternalStore(subscribe, analyticsChoice);
  const [editing, setEditing] = useState(false);
  const change = (allow: boolean) => {
    chooseAnalytics(allow);
    setEditing(false);
  };
  const enabled = choice === 'on';
  if (!editing && (!site || choice !== null)) {
    return <button className={site ? 'analytics-settings' : 'advanced-controls-setting'} onClick={() => setEditing(true)}>
      Analytics settings · {enabled ? 'On' : 'Off'}
    </button>;
  }
  return <div role="group" aria-label="Optional analytics" className="analytics-choice">
    <p>Allow Google Analytics cookies to measure visits, download clicks and feature use on this site and in the browser app? <a href="/privacy/#analytics" target="_blank" rel="noreferrer">Privacy policy</a></p>
    <button onClick={() => change(false)}>{enabled ? 'Turn off' : 'No thanks'}</button>
    <button onClick={() => change(true)}>Allow analytics</button>
  </div>;
}
