import { useEffect, useState } from 'react';
import { isDesktop } from '../platform/desktop';

const finePointer = '(any-pointer: fine)';

export function useMouseShortcuts() {
  const [available, setAvailable] = useState(() => isDesktop || matchMedia(finePointer).matches);
  useEffect(() => {
    const media = matchMedia(finePointer);
    const update = () => setAvailable(isDesktop || media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return available;
}
