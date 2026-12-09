import { ThumbnailFrame, strokeNormal, strokeLineColor, fillCard, affectedStroke, affectedFill } from "./thumbnail-frame";

export function CustomTemplateThumbnail() {
  return (
    <ThumbnailFrame>
      <rect x="15" y="10" width="70" height="40" rx="4" stroke={strokeNormal} strokeDasharray="3 2" fill="none" strokeWidth="1.2" />
      <path d="M 35 30 L 50 30 L 65 30 M 50 20 L 50 30 M 35 30 L 35 40 M 65 30 L 65 40" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <rect x="45" y="15" width="10" height="10" rx="1.5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="35" cy="40" r="5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <polygon points="65,35 70,40 65,45 60,40" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function NuclearFamilyThumbnail() {
  return (
    <ThumbnailFrame>
      <line x1="37" y1="18" x2="65" y2="18" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="51" y1="18" x2="51" y2="35" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <rect x="25" y="12" width="12" height="12" rx="1.5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <circle cx="71" cy="18" r="6" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <polygon points="51,35 57,41 51,47 45,41" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <path d="M33 53 L43 43 M39 43 L45 41 L43 47" stroke={affectedStroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </ThumbnailFrame>
  );
}

export function ThreeGenerationThumbnail() {
  return (
    <ThumbnailFrame>
      <line x1="18" y1="12" x2="24" y2="12" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="21" y1="12" x2="21" y2="22" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="80" y1="12" x2="86" y2="12" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="83" y1="12" x2="83" y2="22" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="25" y1="26" x2="79" y2="26" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="52" y1="26" x2="52" y2="40" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />

      <rect x="10" y="8" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="28" cy="12" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <rect x="72" y="8" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="90" cy="12" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <rect x="17" y="22" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="83" cy="26" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <polygon points="52,40 57,45 52,50 47,45" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <path d="M37 55 L45 47 M41 47 L47 45 L45 51" stroke={affectedStroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </ThumbnailFrame>
  );
}

export function AffectedSiblingsThumbnail() {
  return (
    <ThumbnailFrame>
      <line x1="44" y1="15" x2="61" y2="15" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="52.5" y1="15" x2="52.5" y2="26" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="25" y1="26" x2="80" y2="26" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="25" y1="26" x2="25" y2="36" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="52.5" y1="26" x2="52.5" y2="36" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="80" y1="26" x2="80" y2="36" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />

      <rect x="34" y="10" width="10" height="10" rx="1.5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <circle cx="66" cy="15" r="5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />

      <rect x="20" y="36" width="10" height="10" rx="1.5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <polygon points="52.5,36 57.5,41 52.5,46 47.5,41" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <circle cx="80" cy="41" r="5" stroke={affectedStroke} fill={affectedFill} strokeWidth="1.5" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function ConsanguineousThumbnail() {
  return (
    <ThumbnailFrame>
      <line x1="37" y1="16" x2="65" y2="16" stroke={affectedStroke} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="37" y1="20" x2="65" y2="20" stroke={affectedStroke} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="51" y1="20" x2="51" y2="35" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />

      <rect x="25" y="12" width="12" height="12" rx="1.5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <circle cx="71" cy="18" r="6" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <polygon points="51,35 57,41 51,47 45,41" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function FirstCousinMarriageThumbnail() {
  return (
    <ThumbnailFrame>
      <line x1="50" y1="9" x2="54" y2="9" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="52" y1="9" x2="52" y2="18" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="34" y1="18" x2="70" y2="18" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="34" y1="18" x2="34" y2="24" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="70" y1="18" x2="70" y2="24" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />

      <rect x="42" y="5" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="58" cy="9" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <line x1="20" y1="28" x2="30" y2="28" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="25" y1="28" x2="25" y2="36" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="74" y1="28" x2="84" y2="28" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="79" y1="28" x2="79" y2="36" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />

      <circle cx="16" cy="28" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <rect x="30" y="24" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="70" cy="28" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <rect x="84" y="24" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <line x1="29" y1="38" x2="71" y2="38" stroke={affectedStroke} strokeWidth="1.0" strokeLinecap="round" />
      <line x1="29" y1="42" x2="71" y2="42" stroke={affectedStroke} strokeWidth="1.0" strokeLinecap="round" />
      <line x1="50" y1="42" x2="50" y2="50" stroke={strokeLineColor} strokeWidth="1.2" strokeLinecap="round" />

      <rect x="21" y="36" width="8" height="8" rx="1" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
      <circle cx="75" cy="40" r="4" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />

      <polygon points="50,50 54,54 50,58 46,54" stroke={strokeNormal} fill={fillCard} strokeWidth="1.2" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}

export function TwinsStarterThumbnail() {
  return (
    <ThumbnailFrame>
      <line x1="42" y1="13" x2="63" y2="13" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="52.5" y1="13" x2="52.5" y2="24" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />

      <line x1="52.5" y1="24" x2="30" y2="40" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="52.5" y1="24" x2="48" y2="40" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="38.5" y1="31" x2="40" y2="31" stroke={strokeLineColor} strokeWidth="1.5" />

      <line x1="52.5" y1="24" x2="65" y2="40" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="52.5" y1="24" x2="80" y2="40" stroke={strokeLineColor} strokeWidth="1.5" strokeLinecap="round" />

      <rect x="32" y="8" width="10" height="10" rx="1.5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <circle cx="68" cy="13" r="5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />

      <rect x="25" y="40" width="10" height="10" rx="1.5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <rect x="43" y="40" width="10" height="10" rx="1.5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />

      <circle cx="65" cy="45" r="5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
      <circle cx="80" cy="45" r="5" stroke={strokeNormal} fill={fillCard} strokeWidth="1.5" filter="url(#thumb-shadow)" />
    </ThumbnailFrame>
  );
}
