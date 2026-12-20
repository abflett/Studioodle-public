import { useEffect, useState, useSyncExternalStore, useRef } from 'react';
import { pictureSaves } from '../app/pictures';
import { analyticsEnabled, measure } from '../platform/webAnalytics';
import { prepareStickers } from '../editor/vectorStickers';
import { RotateCcw, Play } from 'lucide-react';
import { startupTaskCount, prepareSplashBackdrop, prepareStudio } from '../app/startup';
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
  | { phase: 'ready'; module: EditorModule }
  | { phase: 'error' };

const splashHoldDuration = 2000;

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
  const [splashDeadline, setSplashDeadline] = useState<number>();
  const [attempt, setAttempt] = useState(0);
  const [choice, setChoice] = useState<EditorSetup | null>(null);
  const [returnPictureId, setReturnPictureId] = useState<string>();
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
    let readyTimer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      const studio = prepareStudio((completed, total) => {
        if (active) setStartup({ phase: 'loading', completed, total });
      });
      const splashHold = prepareSplashBackdrop().then(() => new Promise<void>(resolve => {
        if (active) {
          setSplashDeadline(performance.now() + splashHoldDuration);
          readyTimer = setTimeout(resolve, splashHoldDuration);
        } else {
          resolve();
        }
      }));
      void Promise.all([studio, splashHold]).then(([module]) => {
        if (!active) return;
        setStartup({ phase: 'ready', module });
      }).catch(() => {
        if (active) {
          clearTimeout(readyTimer);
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
          <span className="sr-only" role="status">{failed ? 'Unable to load. Check your connection and try again.' : startup.completed === startup.total ? 'Studioodle is ready and will open shortly.' : 'Getting your studio ready.'}</span>
          {!failed && <SplashProgress completed={startup.completed} total={startup.total} deadline={splashDeadline} holdDuration={splashHoldDuration} />}
          <p className="splash-credit">Designed by Adam Flett</p>
          {failed && <button className="icon-button" aria-label="Try loading again" onClick={() => {
            setStartup({ phase: 'loading', completed: 0, total: startupTaskCount });
            setSplashDeadline(undefined);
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
    return <><Editor settings={settings} setup={choice} onBack={() => { setReturnPictureId(choice.id); setChoice(null); }} />{saveNotice}</>;
  }

  return <><SelectionScreen initialPictureId={returnPictureId} opening={opening} openingError={openError} settings={settings} onSettingsChange={changeSettings} onExit={exitStudio} onOpen={(setup) => {
    if (openPending.current) return;
    const request=++openRequest.current;openPending.current=true;
    setOpening(true); setOpenError(false);
    void prepareStickers(setup.document?.surfaces.map(surface => surface.kind) ?? []).then(() => {
      if (request !== openRequest.current) return;
      if (analyticsEnabled) measure('editor_open');
      setChoice({
        ...setup, id: setup.id ?? crypto.randomUUID(),
        createdAt: setup.createdAt ?? (setup.id && 'updatedAt' in setup && typeof setup.updatedAt === 'number' ? setup.updatedAt : Date.now()),
      });
    }).catch(() => { if(request===openRequest.current)setOpenError(true); }).finally(() => { if(request===openRequest.current){openPending.current=false;setOpening(false);} });
  }} theme={theme} onThemeChange={changeTheme} />
  {openError && <button className="save-notice" onClick={() => setOpenError(false)}>Could not load this picture. Tap to dismiss.</button>}{saveNotice}</>;
}
