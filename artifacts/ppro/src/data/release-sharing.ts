import type { ReleaseSection } from "./release-since-1-5-1";

export const RELEASE_SHARING: ReleaseSection = {
  version: "Sharing update",
  date: "December 2026",
  isLatest: true,
  summary: "Share pedigrees by a colleague's name, with links you can control.",
  entries: [
    {
      title: "Colleagues",
      tag: "Security",
      description:
        "Send a colleague an invite link once. When they accept, choose their name in the Share window, and only they can open the link. Compare a 24-digit code by phone to be sure it is really them.",
    },
    {
      title: "Links You Can Control",
      tag: "Export & Sync",
      description:
        "Choose when a link expires, see every active link and revoke each one. Deleting a pedigree turns its links off unless you keep them. Earlier versions are left out unless you add them.",
    },
    {
      title: "Open Shared Links in the App",
      tag: "Export & Sync",
      description:
        "Paste a share link or an invite on the dashboard. Looking at a shared pedigree no longer needs a profile.",
    },
    {
      title: "Password for .ppro Files",
      tag: "Security",
      description:
        "The Export window can encrypt a .ppro file with a password. Nobody can recover a forgotten password, and older versions of the app cannot open these files.",
    },
  ],
};
