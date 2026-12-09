import { ThumbnailFrame, strokeNormal, strokeLineColor, fillCard, affectedStroke, affectedFill, carrierDotColor } from "./thumbnail-frame";

export function XLinkedRecessiveThumbnail() {
  return (
    <ThumbnailFrame>
      <line x1="38" y1="10" x2="46" y2="10" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="42" y1="10" x2="42" y2="18" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="18" x2="42" y2="18" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="18" x2="22" y2="20" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="42" y1="18" x2="42" y2="20" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="46" y1="24" x2="58" y2="24" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="52" y1="24" x2="52" y2="34" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="38" y1="34" x2="66" y2="34" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="38" y1="34" x2="38" y2="38" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="66" y1="34" x2="66" y2="38" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />

      <rect x="30" y="6" width="8" height="8" rx="1" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="50" cy="10" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="50" cy="10" r="1.2" fill={carrierDotColor} />

      <rect x="18" y="20" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="42" cy="24" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <rect x="58" y="20" width="8" height="8" rx="1" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <rect x="34" y="38" width="8" height="8" rx="1" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="42" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="42" r="1.2" fill={carrierDotColor} />
    </ThumbnailFrame>
  );
}

export function XLinkedDominantThumbnail() {
  return (
    <ThumbnailFrame>
      <line x1="38" y1="10" x2="46" y2="10" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="42" y1="10" x2="42" y2="18" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="18" x2="42" y2="18" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="18" x2="22" y2="20" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="42" y1="18" x2="42" y2="20" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="46" y1="24" x2="58" y2="24" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="52" y1="24" x2="52" y2="34" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="38" y1="34" x2="66" y2="34" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="38" y1="34" x2="38" y2="38" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="66" y1="34" x2="66" y2="38" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />

      <rect x="30" y="6" width="8" height="8" rx="1" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="50" cy="10" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <rect x="18" y="20" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="42" cy="24" r="4" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <rect x="58" y="20" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <polygon points="38,38 42,42 38,46 34,42" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="42" r="4" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function MitochondrialThumbnail() {
  return (
    <ThumbnailFrame>
      <line x1="38" y1="10" x2="46" y2="10" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="42" y1="10" x2="42" y2="18" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="18" x2="42" y2="18" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="18" x2="22" y2="20" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="42" y1="18" x2="42" y2="20" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="46" y1="24" x2="58" y2="24" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="52" y1="24" x2="52" y2="34" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="38" y1="34" x2="66" y2="34" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="38" y1="34" x2="38" y2="38" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="66" y1="34" x2="66" y2="38" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />

      <rect x="30" y="6" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="50" cy="10" r="4" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <rect x="18" y="20" width="8" height="8" rx="1" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="42" cy="24" r="4" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <rect x="58" y="20" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <polygon points="38,38 42,42 38,46 34,42" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="42" r="4" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function YLinkedThumbnail() {
  return (
    <ThumbnailFrame>
      <line x1="38" y1="10" x2="46" y2="10" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="42" y1="10" x2="42" y2="18" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="18" x2="42" y2="18" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="18" x2="22" y2="20" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="42" y1="18" x2="42" y2="20" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="46" y1="24" x2="58" y2="24" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="52" y1="24" x2="52" y2="34" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="38" y1="34" x2="66" y2="34" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="38" y1="34" x2="38" y2="38" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="66" y1="34" x2="66" y2="38" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />

      <rect x="30" y="6" width="8" height="8" rx="1" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="50" cy="10" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <rect x="18" y="20" width="8" height="8" rx="1" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="42" cy="24" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <rect x="58" y="20" width="8" height="8" rx="1" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <rect x="34" y="38" width="8" height="8" rx="1" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="42" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}
