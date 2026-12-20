export const analyticsEnabled = !!import.meta.env.STUDIOODLE_GTM;
const preference = 'studioodle.analytics.v2';
const destination = import.meta.env.STUDIOODLE_GA;
type Screen = 'home' | 'blank_setup' | 'coloring_book' | 'gallery' | 'export' | 'settings' | 'advanced' | 'shortcuts'
  | 'editor' | 'stickers' | 'colors' | 'brush' | 'custom_color' | 'bulk_export';
type EventName = `view_${Screen}` | 'android_apk_click' | 'windows_installer_click' | 'microsoft_store_click' | 'browser_launch_click'
  | 'gallery_browse' | 'gallery_delete' | 'gallery_restore' | 'gallery_zip_start'
  | 'sticker_add' | 'duplicate_available' | 'duplicate_button' | 'duplicate_shortcut' | 'delete_shortcut'
  | 'palette_select' | 'custom_color_save' | 'theme_select' | 'brush_controls_toggle' | 'fullscreen_toggle'
  | `button_${typeof toolbarButtons[keyof typeof toolbarButtons]}` | `shortcut_${typeof shortcuts[keyof typeof shortcuts]}`
  | 'editor_open' | 'picture_export_png' | 'picture_export_svg' | 'picture_export_pdf';

// Only named controls can produce events. Never forward DOM text, keys or picture data.
const toolbarButtons = {
  Brush: 'brush', Fill: 'fill', Erase: 'erase', Undo: 'undo', Stickers: 'stickers', Colors: 'colors',
  'Select and move stickers': 'select', 'Move the page': 'pan', 'View controls': 'view',
  'Zoom in': 'zoom_in', 'Zoom out': 'zoom_out', 'Fit the page': 'fit', 'Fit the sticker': 'fit',
  'Focus on this sticker': 'focus', 'Exit focus': 'exit_focus', Delete: 'delete',
  'Grow sticker by 10 percentage points': 'grow', 'Shrink sticker by 10 percentage points': 'shrink',
  'Rotate sticker left 15 degrees': 'rotate_left', 'Rotate sticker right 15 degrees': 'rotate_right',
  'Flip sticker horizontally': 'flip_horizontal', 'Flip sticker vertically': 'flip_vertical',
  'Move behind the next overlapping sticker': 'backward', 'Move in front of the next overlapping sticker': 'forward',
} as const;
const shortcuts = {
  b: 'brush', g: 'fill', e: 'erase', v: 'select', h: 'pan', s: 'stickers', c: 'colors', z: 'zoom',
  '+': 'zoom_in', '=': 'zoom_in', '-': 'zoom_out', '0': 'fit', 'mod+z': 'undo', backspace: 'undo',
  'mod+s': 'save', f: 'focus', enter: 'finish',
} as const;

export function measureShortcut(key: string) {
  if (Object.hasOwn(shortcuts, key)) measure(`shortcut_${shortcuts[key as keyof typeof shortcuts]}`);
}

function measureButton(event: MouseEvent) {
  if (!send && !frame) return;
  const button = event.target instanceof Element && event.target.closest('button:enabled');
  if (!button) return;
  if (button.closest('#editor-ribbon')) {
    const label = button.getAttribute('aria-label');
    if (label === 'Duplicate') measure('duplicate_button');
    else if (label && Object.hasOwn(toolbarButtons, label)) measure(`button_${toolbarButtons[label as keyof typeof toolbarButtons]}`);
  } else if (button.matches('.color-palette-tab')) measure('palette_select');
  else if (button.matches('.custom-color-apply')) measure('custom_color_save');
  else if (button.matches('.theme-control button, .main-settings-dialog .format-button')) measure('theme_select');
  else if (button.matches('[aria-labelledby="advanced-painting-label"]')) measure('brush_controls_toggle');
  else if (button.matches('.fullscreen-toggle')) measure('fullscreen_toggle');
}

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
  if (import.meta.env.PROD) document.addEventListener('click', measureButton, true);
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
