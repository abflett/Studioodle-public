import { version } from '../package.json';
import { AnalyticsChoice } from '../src/ui/AnalyticsChoice';
import { analyticsEnabled, measure, startAnalytics } from '../src/platform/webAnalytics';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Globe, Monitor, Moon, Smartphone, Sun } from 'lucide-react';
import { websiteLinks, news } from '@studioodle-site-content';
import { applyTheme, readTheme, saveTheme, type ThemePreference } from '../src/ui/theme';
import './website.css';
import darkHeroArtwork from '@studioodle-brand-art/site-beach-editor.webp';
import lightHeroArtwork from '@studioodle-brand-art/site-beach-editor-light.webp';
import '@fontsource-variable/nunito';

const downloads = [
  { label: 'Microsoft Store', url: websiteLinks.microsoftStore, Icon: Monitor },
  { label: 'Android APK', url: websiteLinks.android, Icon: Smartphone },
  { label: 'Google Play', url: websiteLinks.googlePlay, Icon: Smartphone },
].filter(item => item.url);

const themeOptions = [
  { value: 'system', label: 'System theme', Icon: Monitor },
  { value: 'light', label: 'Light theme', Icon: Sun },
  { value: 'dark', label: 'Dark theme', Icon: Moon },
] as const;

export function Website() {
  const [theme, setTheme] = useState(readTheme);

  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)');
    const update = () => applyTheme(theme);
    update();
    system.addEventListener('change', update);
    return () => system.removeEventListener('change', update);
  }, [theme]);

  function changeTheme(preference: ThemePreference) {
    applyTheme(preference);
    saveTheme(preference);
    setTheme(preference);
  }

  return <>
    <header className="site-header">
      <a className="wordmark" href="#home" aria-label="Studioodle home"><img src="./favicon.svg" alt="" />Studioodle<span>.</span></a>
      <nav aria-label="Main navigation"><a href="#news">Latest news</a>{websiteLinks.source && <a href={websiteLinks.source}>Source code</a>}</nav>
      <div className="theme-control" role="group" aria-label="Color theme">
        {themeOptions.map(({ value, label, Icon }) =>
          <button key={value} type="button" aria-label={label} title={label} aria-pressed={theme === value} onClick={() => changeTheme(value)}>
            <Icon aria-hidden="true" size={17} />
          </button>
        )}
      </div>
    </header>
    <main id="home">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy"><p className="eyebrow">A little room for imagination</p><h1 id="hero-title">Make a mark.<br />Make it <em>yours.</em></h1><p className="intro">Welcome to Studioodle. Draw, color and play with stickers in your own free drawing studio.</p></div>
        <div className="tablet">
          <img className="tablet-light" src={lightHeroArtwork} width={1856} height={1044} alt="A colored beach page in Studioodle’s light-mode editor, with the fill tool selected." />
          <img className="tablet-dark" src={darkHeroArtwork} width={1856} height={1044} alt="A colored beach page in Studioodle’s dark-mode editor, with the fill tool selected." />
        </div>
        <div className="hero-actions">
          <a className="launch" href="./app/"><Globe size={18} aria-hidden="true" />Open in browser</a>
          <p className="small-note">Free, no account needed. Your pictures stay on this device.</p>
          {downloads.length > 0 && <div className="download-options">
            {downloads.map(({ label, url, Icon }) =>
              <a className="download" key={label} href={url}><Icon size={17} aria-hidden="true" />{label}</a>
            )}
          </div>}
          {websiteLinks.windows && <a className="alternate-download" href={websiteLinks.windows}>Windows .exe <span>(unsigned)</span></a>}
          {analyticsEnabled && <AnalyticsChoice site />}
          {websiteLinks.android && <details className="install-help">
            <summary>Android install help</summary>
            <p>This publisher-signed download is for 64-bit ARM phones and tablets running Android 7.0 or later.</p>
            <ol>
              <li>Tap <strong>Android APK</strong> above, then open the downloaded file from your browser or the Downloads folder.</li>
              <li>If Android asks for permission, tap <strong>Settings</strong> and turn on <strong>Allow from this source</strong> for the browser or file manager that opened the APK.</li>
              <li>Go back to the installer and tap <strong>Install</strong>.</li>
              <li>After the install attempt, search device Settings for <strong>Install unknown apps</strong>. Select the same browser or file manager and turn <strong>Allow from this source</strong> back off if you enabled it.</li>
            </ol>
            <p><strong>Android 7:</strong> Choose the one-time install option if offered. Otherwise, temporarily enable <strong>Unknown sources</strong> under <strong>Settings → Security</strong> and restore it after the install attempt.</p>
            <p><strong>Samsung Galaxy:</strong> If the message names Auto Blocker, go to <strong>Settings → Security and privacy → Auto Blocker</strong>. If it was on, you can turn it off for the install and turn it back on immediately afterward.</p>
            <p>Keep Google Play Protect on. If you see a Play Protect warning or an unverified-developer block, or your school or workplace manages the tablet and blocks installs, you can <a href="./app/">use Studioodle in your browser</a>.</p>
          </details>}
          <details className="install-help">
            <summary>Install on iPhone or iPad</summary>
            <p><a href="./app/">Open Studioodle in Safari</a>, then tap <strong>Share</strong> and choose <strong>Add to Home Screen</strong>. Keep <strong>Open as Web App</strong> enabled if offered, then tap <strong>Add</strong>.</p>
            <p>For illustrated steps and offline status, open the globe button (<strong>Install and updates</strong>) in Studioodle.</p>
          </details>
        </div>
      </section>
      <section className="news-section" id="news" aria-labelledby="news-title"><div className="section-heading"><p className="eyebrow">From the studio</p><h2 id="news-title">The latest doodles.</h2></div>{news.map(post => <article key={post.date + post.title}><time dateTime={post.date}>{new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(post.date))}</time><div><h3>{post.title}</h3>{post.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div></article>)}</section>
      {websiteLinks.donate && <aside className="support"><h2>Keep the creativity going.</h2><p>If Studioodle brightens your day, you can help support its development and hosting.</p><a className="download" href={websiteLinks.donate}>Support Studioodle</a></aside>}
    </main><footer><p>Studioodle. A little imagination goes a long way.</p><div><p>Studioodle {version}{version.startsWith('0.') ? ' Beta' : ''}. All rights reserved.</p><a href="./privacy/">Privacy policy</a><span aria-hidden="true"> &#183; </span><a href="./licenses/ARTWORK-TERMS.txt">Artwork terms</a><span aria-hidden="true"> &#183; </span><a href="./licenses/THIRD-PARTY-NOTICES.txt">Third-party notices</a></div></footer>
  </>;
}

applyTheme(readTheme());
if (analyticsEnabled) {
  startAnalytics();
  document.addEventListener('click', event => {
    const link = event.target instanceof Element && event.target.closest('a');
    if (!link) return;
    if (link.href === websiteLinks.android) measure('android_apk_click');
    else if (link.href === websiteLinks.windows) measure('windows_installer_click');
    else if (link.href === websiteLinks.microsoftStore) measure('microsoft_store_click');
    else if (link.href === new URL('/app/', location.origin).href) measure('browser_launch_click');
  }, true);
}
createRoot(document.getElementById('root')!).render(<Website />);
