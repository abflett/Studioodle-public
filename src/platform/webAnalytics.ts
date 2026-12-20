export const analyticsEnabled = !!import.meta.env.STUDIOODLE_GTM;
const preference = 'studioodle.analytics.v1';
const destination = import.meta.env.STUDIOODLE_GA;
type EventName = 'android_apk_click' | 'windows_installer_click' | 'microsoft_store_click' | 'browser_launch_click'
  | 'editor_open' | 'picture_export_png' | 'picture_export_svg' | 'picture_export_pdf';

export function analyticsChoice() {
  try { return localStorage.getItem(preference); } catch { return 'off'; }
}

let frame: HTMLIFrameElement | undefined;
let send: ((...args: unknown[]) => void) | undefined;
const pending: EventName[] = [];

export function measure(event: EventName) {
  if (send) send('event', event, { send_to: destination });
  else if (frame && pending.length < 10) pending.push(event);
}

function sync() {
  if (!import.meta.env.PROD) return;
  if (analyticsChoice() !== 'on' || !navigator.onLine) {
    send = undefined;
    pending.length = 0;
    frame?.remove();
    frame = undefined;
    return;
  }
  if (frame) return;
  // Keep automatic form and link listeners away from the drawing interface.
  frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;left:-400px;top:0;width:300px;height:150px;visibility:hidden;pointer-events:none';
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  frame.title = 'Google Analytics';
  frame.referrerPolicy = 'no-referrer';
  frame.src = '/analytics.html';
  frame.onload = loadTag;
  document.body.append(frame);
}

function loadTag() {
  const target = frame?.contentWindow as (Window & { gtag: (...args: unknown[]) => void }) | null;
  if (!target) return;
  send = target.gtag;
  if (!send) return;
  send('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  send('set', {
    page_location: location.origin + (location.pathname.startsWith('/app/') ? '/app/' : '/'),
    page_title: document.title,
    page_referrer: '',
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  send('js', new Date());
  send('config', destination, { cookie_domain: location.hostname });
  for (const event of pending.splice(0)) measure(event);
  const script = target.document.createElement('script');
  script.async = true;
  script.referrerPolicy = 'no-referrer';
  script.src = 'https://www.googletagmanager.com/gtm.js?id=' + import.meta.env.STUDIOODLE_GTM;
  script.onerror = () => {
    if (frame?.contentWindow === target) {
      frame.remove();
      frame = undefined;
      send = undefined;
    }
  };
  target.document.head.append(script);
}

export function chooseAnalytics(allow: boolean) {
  try { localStorage.setItem(preference, allow ? 'on' : 'off'); } catch { return; }
  sync();
  if (import.meta.env.PROD && !allow) {
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.trim().split('=')[0];
      if (name === '_ga' || name === '_ga_' + destination.slice(2)) {
        document.cookie = name + '=; Max-Age=0; Path=/';
        document.cookie = name + '=; Max-Age=0; Path=/; Domain=' + location.hostname;
      }
    }
  }
  window.dispatchEvent(new Event('analyticschange'));
}

export function startAnalytics() {
  window.addEventListener('storage', event => {
    if (event.key === preference || event.key === null) {
      sync();
      window.dispatchEvent(new Event('analyticschange'));
    }
  });
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  window.addEventListener('pageshow', sync);
  sync();
}
