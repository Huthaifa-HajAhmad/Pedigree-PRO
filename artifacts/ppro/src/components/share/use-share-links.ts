import { useEffect, useState } from "react";
import { addShareLink, loadShareLinks, removeShareLink, type ShareLinkRecord } from "./share-storage";

/** The active share links of one pedigree. `links` is null until they are read from storage. */
export function useShareLinks(pedigreeId: number) {
  const [links, setLinks] = useState<ShareLinkRecord[] | null>(null);

  useEffect(() => {
    let current = true;
    void loadShareLinks(pedigreeId)
      .catch(() => [])
      .then((loaded) => {
        if (current) setLinks(loaded);
      });
    return () => {
      current = false;
    };
  }, [pedigreeId]);

  const add = (link: ShareLinkRecord) => {
    setLinks((known) => [link, ...(known ?? [])]);
    // Without a device key the link stays in this window only, never unencrypted on disk.
    void addShareLink(pedigreeId, link).catch(() => undefined);
  };

  const remove = (token: string) => {
    setLinks((known) => (known ?? []).filter((link) => link.token !== token));
    removeShareLink(pedigreeId, token);
  };

  return { links, add, remove };
}
