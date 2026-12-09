import type { ComponentType } from "react";
import {
  AffectedSiblingsThumbnail,
  ConsanguineousThumbnail,
  CustomTemplateThumbnail,
  FirstCousinMarriageThumbnail,
  NuclearFamilyThumbnail,
  ThreeGenerationThumbnail,
  TwinsStarterThumbnail,
} from "./family-thumbnails";
import {
  AutosomalDominantThumbnail,
  AutosomalRecessiveThumbnail,
  DeNovoMutationThumbnail,
  GermlineMosaicismThumbnail,
  IncompletePenetranceThumbnail,
  MaternalImprintingThumbnail,
  PaternalImprintingThumbnail,
  PseudodominanceThumbnail,
} from "./autosomal-thumbnails";
import {
  MitochondrialThumbnail,
  XLinkedDominantThumbnail,
  XLinkedRecessiveThumbnail,
  YLinkedThumbnail,
} from "./sex-linked-thumbnails";

const THUMBNAIL_BY_KEY = new Map<string, ComponentType>([
  ["nuclear", NuclearFamilyThumbnail],
  ["three-gen", ThreeGenerationThumbnail],
  ["affected-siblings", AffectedSiblingsThumbnail],
  ["consanguineous", ConsanguineousThumbnail],
  ["cousin-marriage", FirstCousinMarriageThumbnail],
  ["twins-template", TwinsStarterThumbnail],
  ["dominant-transmission", AutosomalDominantThumbnail],
  ["recessive-transmission", AutosomalRecessiveThumbnail],
  ["incomplete-penetrance", IncompletePenetranceThumbnail],
  ["imprinting-paternal", PaternalImprintingThumbnail],
  ["imprinting-maternal", MaternalImprintingThumbnail],
  ["pseudodominance", PseudodominanceThumbnail],
  ["germline-mosaicism", GermlineMosaicismThumbnail],
  ["de-novo", DeNovoMutationThumbnail],
  ["x-linked-carrier", XLinkedRecessiveThumbnail],
  ["x-linked-dominant", XLinkedDominantThumbnail],
  ["mitochondrial-transmission", MitochondrialThumbnail],
  ["y-linked-transmission", YLinkedThumbnail],
]);

/** The thumbnail drawing for a template key. Custom templates share one generic drawing. */
export function getTemplateSvg(key: string) {
  if (key.startsWith("custom_")) return <CustomTemplateThumbnail />;
  const Thumbnail = THUMBNAIL_BY_KEY.get(key);
  return Thumbnail ? <Thumbnail /> : null;
}
