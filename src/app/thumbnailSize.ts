import { thumbnailTiers } from '../platform/pictureThumbnails';
import { portfolioPaper } from './startup';
export type ThumbnailTier = typeof thumbnailTiers[number];
/** Gallery envelope across both orientations; not a whole-screen thumbnail. */
export function galleryThumbnailTier(width = window.innerWidth, height = window.innerHeight, dpr = window.devicePixelRatio || 1, pictureRatio = 1.5): ThumbnailTier {
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  const compact = short <= 540;
  const paper = portfolioPaper(pictureRatio);
  const fill = paper.shape === 'landscape' ? .88 : 1;
  const portraitHeight = compact
    ? Math.min(210, Math.max(140, short * .43), (long - 220) / 2)
    : Math.min(300, Math.max(160, short * .30), (long - 340) / 2);
  const portraitColumn = compact ? short - 16 - 116 : Math.min(552, short - 28) - 132;
  const portraitWidth = Math.min(portraitColumn * .9, portraitHeight * fill * paper.ratio);
  const landscapeHeight = Math.min(860, short - 24) / 2 - 54;
  const landscapeWidth = Math.min(480, landscapeHeight * fill * paper.ratio);
  // The full bitmap covers the sheet, including pixels clipped by its mask.
  const coverScale = Math.max(1 / pictureRatio, 1 / paper.ratio);
  const required = Math.max(portraitWidth, landscapeWidth) * coverScale * Math.max(1, pictureRatio) * Math.min(2, Math.max(1, dpr));
  return thumbnailTiers.find(tier => tier >= required) ?? 1024;
}
