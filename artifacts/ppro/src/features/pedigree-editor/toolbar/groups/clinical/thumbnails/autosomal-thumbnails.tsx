import { ThumbnailFrame, strokeNormal, strokeLineColor, fillCard, affectedStroke, affectedFill, carrierDotColor } from "./thumbnail-frame";

export function AutosomalDominantThumbnail() {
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
      <circle cx="66" cy="42" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function AutosomalRecessiveThumbnail() {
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
      <circle cx="34" cy="10" r="1.2" fill={carrierDotColor} />

      <circle cx="50" cy="10" r="4" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <rect x="18" y="20" width="8" height="8" rx="1" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="42" cy="24" r="4" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <rect x="58" y="20" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <polygon points="38,38 42,42 38,46 34,42" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <circle cx="66" cy="42" r="4" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function IncompletePenetranceThumbnail() {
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
      <circle cx="42" cy="24" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <rect x="58" y="20" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <polygon points="38,38 42,42 38,46 34,42" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="42" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function PaternalImprintingThumbnail() {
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
      <circle cx="42" cy="24" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <rect x="58" y="20" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <polygon points="38,38 42,42 38,46 34,42" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="42" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function MaternalImprintingThumbnail() {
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

      <polygon points="38,38 42,42 38,46 34,42" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="42" r="4" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function PseudodominanceThumbnail() {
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

      <rect x="18" y="20" width="8" height="8" rx="1" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="42" cy="24" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="42" cy="24" r="1.2" fill={carrierDotColor} />
      <rect x="58" y="20" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="62" cy="24" r="1.2" fill={carrierDotColor} />

      <polygon points="38,38 42,42 38,46 34,42" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="42" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="42" r="1.2" fill={carrierDotColor} />
    </ThumbnailFrame>
  );
}

export function GermlineMosaicismThumbnail() {
  return (
    <ThumbnailFrame>
      <line x1="44" y1="17" x2="61" y2="17" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="52.5" y1="17" x2="52.5" y2="28" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="25" y1="28" x2="80" y2="28" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="25" y1="28" x2="25" y2="38" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="52.5" y1="28" x2="52.5" y2="38" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="80" y1="28" x2="80" y2="38" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />

      <rect x="34" y="12" width="10" height="10" rx="1.5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="17" r="5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />

      <rect x="20" y="38" width="10" height="10" rx="1.5" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <polygon points="52.5,38 57.5,43 52.5,48 47.5,43" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <circle cx="80" cy="43" r="5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function DeNovoMutationThumbnail() {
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
      <circle cx="50" cy="10" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <rect x="18" y="20" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="42" cy="24" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <rect x="58" y="20" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <polygon points="38,38 42,42 38,46 34,42" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="42" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}
