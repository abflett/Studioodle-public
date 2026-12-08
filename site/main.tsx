import { version } from '../package.json';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Monitor, Moon, Sun } from 'lucide-react';
import { websiteLinks, news } from '@studioodle-site-content';
import { applyTheme, readTheme, saveTheme, type ThemePreference } from '../src/ui/theme';
import './website.css';
import darkHeroArtwork from '@studioodle-brand-art/site-beach-editor.webp';
import lightHeroArtwork from '@studioodle-brand-art/site-beach-editor-light.webp';
import '@fontsource-variable/nunito';

const downloads = [
  { label: 'Get it from Microsoft Store', url: websiteLinks.microsoftStore },
  { label: 'Windows installer (.exe, unsigned)', url: websiteLinks.windows },
  { label: 'Download Android APK', url: websiteLinks.android },
  { label: 'Google Play', url: websiteLinks.googlePlay },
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
          <div className="download-options"><a className="launch" href="./app/">Launch Studioodle <span aria-hidden="true">&#8599;</span></a>{downloads.map(item => <a className="download" key={item.label} href={item.url}>{item.label}</a>)}</div>
          {websiteLinks.android && <details className="android-install">
            <summary>How to install the Android APK</summary>
            <p>This publisher-signed download is for 64-bit ARM phones and tablets running Android 7.0 or later.</p>
            <ol>
              <li>Tap <strong>Download Android APK</strong> above, then open the downloaded file from your browser or the Downloads folder.</li>
              <li>If Android asks for permission, tap <strong>Settings</strong> and turn on <strong>Allow from this source</strong> for the browser or file manager that opened the APK.</li>
              <li>Go back to the installer and tap <strong>Install</strong>.</li>
              <li>After the install attempt, search device Settings for <strong>Install unknown apps</strong>. Select the same browser or file manager and turn <strong>Allow from this source</strong> back off if you enabled it.</li>
            </ol>
            <p><strong>Android 7:</strong> Choose the one-time install option if offered. Otherwise, temporarily enable <strong>Unknown sources</strong> under <strong>Settings → Security</strong> and restore it after the install attempt.</p>
            <p><strong>Samsung Galaxy:</strong> If the message names Auto Blocker, go to <strong>Settings → Security and privacy → Auto Blocker</strong>. If it was on, you can turn it off for the install and turn it back on immediately afterward.</p>
            <p>Keep Google Play Protect on. If you see a Play Protect warning or an unverified-developer block, or your school or workplace manages the tablet and blocks installs, you can <a href="./app/">use Studioodle in your browser</a>.</p>
          </details>}
          <p className="small-note">Free to create. No account needed.<br />Pictures stay in this browser on this device.<br />Open Install &amp; updates in the app for offline use. On iPhone/iPad, use Share, then Add to Home Screen in Safari.</p>
          {!downloads.length && <p className="availability">Prefer an installed app? Downloads and store links are on their way.</p>}
        </div>
      </section>
      <section className="news-section" id="news" aria-labelledby="news-title"><div className="section-heading"><p className="eyebrow">From the studio</p><h2 id="news-title">The latest doodles.</h2></div>{news.map(post => <article key={post.date + post.title}><time dateTime={post.date}>{new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(post.date))}</time><div><h3>{post.title}</h3>{post.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div></article>)}</section>
      {websiteLinks.donate && <aside className="support"><h2>Keep the creativity going.</h2><p>If Studioodle brightens your day, you can help support its development and hosting.</p><a className="download" href={websiteLinks.donate}>Support Studioodle</a></aside>}
    </main><footer><p>Studioodle. A little imagination goes a long way.</p><div><p>Studioodle {version}{version.startsWith('0.') ? ' Beta' : ''}. All rights reserved.</p><a href="./privacy/">Privacy policy</a><span aria-hidden="true"> &#183; </span><a href="./licenses/ARTWORK-TERMS.txt">Artwork terms</a><span aria-hidden="true"> &#183; </span><a href="./licenses/THIRD-PARTY-NOTICES.txt">Third-party notices</a></div></footer>
  </>;
}

applyTheme(readTheme());
createRoot(document.getElementById('root')!).render(<Website />);
