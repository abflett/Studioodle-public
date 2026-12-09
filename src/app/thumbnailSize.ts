import { thumbnailTiers } from '../platform/pictureThumbnails';
export type ThumbnailTier = typeof thumbnailTiers[number];
/** Gallery envelope across both orientations; not a whole-screen thumbnail. */
export function galleryThumbnailTier(width = window.innerWidth, height = window.innerHeight, dpr = window.devicePixelRatio || 1): ThumbnailTier {
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  const compact = short <= 540;
  // Estimate the paper, excluding arrow columns and gaps. The landscape
  // sheet has the longest edge of the three gallery paper templates.
  const portraitHeight = compact
    ? Math.min(210, Math.max(140, short * .43), (long - 220) / 2)
    : Math.min(300, Math.max(160, short * .30), (long - 340) / 2);
  const portraitColumn = compact ? short - 16 - 116 : Math.min(552, short - 28) - 132;
  const portraitEdge = Math.min(portraitColumn * .9, portraitHeight * 1.32);
  const landscapeHeight = Math.min(860, short - 24) / 2 - 54;
  const landscapeEdge = Math.min(480, landscapeHeight * 1.32);
  const required = Math.max(portraitEdge, landscapeEdge) * Math.min(2, Math.max(1, dpr));
  return thumbnailTiers.find(tier => tier >= required) ?? 1024;
}
