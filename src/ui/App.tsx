import { useEffect, useState, useSyncExternalStore, useRef } from 'react';
import { pictureSaves } from '../app/pictures';
import { prepareStickers } from '../editor/vectorStickers';
import { RotateCcw, Play } from 'lucide-react';
import { startupTaskCount, prepareStudio } from '../app/startup';
import type { EditorModule } from '../app/startup';
import type { EditorSetup } from '../editor/setup';
import { Brand } from './Brand';
import { useAndroidDisplay } from './useAndroidDisplay';
import { SelectionScreen } from './SelectionScreen';
import { SplashProgress } from './SplashProgress';
import { readSettings, saveSettings } from './settings';
import { suspendAppMouse, useAppMouse } from './appMouse';
import { closeDesktop, isDesktop } from '../platform/desktop';
import type { AppSettings } from './settings';
import { applyTheme, readTheme, saveTheme } from './theme';
import type { ThemePreference } from './theme';

type StartupState =
  | { phase: 'loading'; completed: number; total: number }
  | { phase: 'countdown'; deadline: number }
  | { phase: 'ready'; module: EditorModule }
  | { phase: 'error' };

const minimumSplashDuration = 2000;

export function App() {
  const saveError = useSyncExternalStore(pictureSaves.subscribe, pictureSaves.hasErrors);
  const saveNotice = saveError && <div className="save-notice" role="status"><span>Could not save your latest changes. Retrying.</span><button className="icon-button" aria-label="Retry saving" title="Retry saving" onClick={() => pictureSaves.retry()}><RotateCcw aria-hidden="true" /></button></div>;
  const [settings, setSettings] = useState(readSettings);
  useAndroidDisplay(settings.cameraAwareRibbon !== false);
  useAppMouse(settings.mouseSpeed);
  const changeSettings = (next: AppSettings) => { saveSettings(next); setSettings(next); };
  const [exited, setExited] = useState(false);
  const [opening, setOpening] = useState(false);
  const openRequest = useRef(0);
  const openPending = useRef(false);
  useEffect(() => () => { openRequest.current++; }, []);
  const [openError, setOpenError] = useState(false);
  const [startup, setStartup] = useState<StartupState>({ phase: 'loading', completed: 0, total: startupTaskCount });
  const [attempt, setAttempt] = useState(0);
  const [choice, setChoice] = useState<EditorSetup | null>(null);
  const [theme, setTheme] = useState(readTheme);

  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)');
    const update = () => applyTheme(theme);
    update();
    system.addEventListener('change', update);
    return () => system.removeEventListener('change', update);
  }, [theme]);

  const changeTheme = (preference: ThemePreference) => {
    applyTheme(preference);
    saveTheme(preference);
    setTheme(preference);
  };

  useEffect(() => {
    let active = true;
    const deadline = performance.now() + minimumSplashDuration;
    let readyTimer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      void prepareStudio((completed, total) => {
        if (active) setStartup({ phase: 'loading', completed, total });
      }).then((module) => {
        if (!active) return;
        const duration = deadline - performance.now();
        if (duration <= 0) {
          setStartup({ phase: 'ready', module });
          return;
        }
        setStartup({ phase: 'countdown', deadline });
        readyTimer = setTimeout(() => {
          if (active) setStartup({ phase: 'ready', module });
        }, Math.ceil(duration));
      }).catch(() => {
        if (active) {
          setStartup({ phase: 'error' });
          active = false; // Other tasks must not overwrite the failure with progress.
        }
      });
    });
    return () => { active = false; cancelAnimationFrame(frame); clearTimeout(readyTimer); };
  }, [attempt]);

  if (startup.phase !== 'ready') {
    const failed = startup.phase === 'error';
    return (
      <main className="splash" aria-label="Studioodle">
        <div className="splash-panel">
          <Brand />
          <span className="sr-only" role="status">{failed ? 'Unable to load. Check your connection and try again.' : startup.phase === 'countdown' ? 'Studioodle is ready and will open shortly.' : 'Getting your studio ready.'}</span>
          {!failed && <SplashProgress {...startup} holdDuration={minimumSplashDuration} />}
          <p className="splash-credit">Designed by Adam Flett</p>
          {failed && <button className="icon-button" aria-label="Try loading again" onClick={() => {
            setStartup({ phase: 'loading', completed: 0, total: startupTaskCount });
            setAttempt((value) => value + 1);
          }}><RotateCcw aria-hidden="true" /></button>}
        </div>
      </main>
    );
  }

  const exitStudio = () => {
    openRequest.current++;openPending.current=false;setOpening(false);
    suspendAppMouse();
    if (isDesktop) { void closeDesktop().catch(() => setExited(true)); return; }
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    setExited(true);
    if (window.opener) window.close();
  };
  if (exited) return <main className="splash exit-screen" aria-label="Studioodle closed">
    <Brand />
    <p>You can close this tab now.</p>
    <button className="go-button" onClick={() => setExited(false)}><Play aria-hidden="true" /><span>Back to Studioodle</span></button>
  </main>;

  if (choice) {
    const Editor = startup.module.default;
    return <><Editor settings={settings} setup={choice} onBack={() => setChoice(null)} />{saveNotice}</>;
  }

  return <><SelectionScreen opening={opening} openingError={openError} settings={settings} onSettingsChange={changeSettings} onExit={exitStudio} onOpen={(setup) => {
    if (openPending.current) return;
    const request=++openRequest.current;openPending.current=true;
    setOpening(true); setOpenError(false);
    void prepareStickers(setup.document?.surfaces.map(surface => surface.kind) ?? []).then(() => {
      if(request===openRequest.current)setChoice({ ...setup, id: setup.id ?? crypto.randomUUID() });
    }).catch(() => { if(request===openRequest.current)setOpenError(true); }).finally(() => { if(request===openRequest.current){openPending.current=false;setOpening(false);} });
  }} theme={theme} onThemeChange={changeTheme} />
  {openError && <button className="save-notice" onClick={() => setOpenError(false)}>Could not load this picture. Tap to dismiss.</button>}{saveNotice}</>;
}
