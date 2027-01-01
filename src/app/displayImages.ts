// The browser chooses only the required painted-art variant, including display DPR.
const sourceUrls = import.meta.glob('@studioodle-assets/selection/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urls = Object.fromEntries(Object.entries(sourceUrls).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]));
export function selectionImage(name: 'easel' | 'coloring-book' | 'paper-stack' | 'satchel') {
  const maximum = name === 'easel' ? 1254 : name === 'satchel' ? 1448 : 1536;
  const widths = [256, 512, 768, 1024, maximum];
  const url = (width: number) => urls[`${name}${width === maximum ? '' : `-${width}`}.webp`]!;
  return { artwork: url(256), srcSet: widths.map(width => `${url(width)} ${width}w`).join(', '),
    sizes: name === 'paper-stack'
      ? '(max-width: 540px) min(315px, 64.5vmin), min(510px, 66vmin)'
      : '(max-width: 540px) min(210px, 43vmin), min(480px, 54vmin)' };
}
