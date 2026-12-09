import { useEffect, useState } from "react";
import type { WizardSex } from "./steps/types";

/** Family-lineage answers: generations, and the paternal and maternal sides. */
export function useLineageFields() {
  const [generations, setGenerations] = useState<2 | 3>(3);
  const [includePaternal, setIncludePaternal] = useState(true);
  const [paternalUncles, setPaternalUncles] = useState(0);
  const [paternalAunts, setPaternalAunts] = useState(0);
  const [includeMaternal, setIncludeMaternal] = useState(true);
  const [maternalUncles, setMaternalUncles] = useState(0);
  const [maternalAunts, setMaternalAunts] = useState(0);
  return {
    values: { generations, includePaternal, paternalUncles, paternalAunts, includeMaternal, maternalUncles, maternalAunts },
    setters: {
      setGenerations, setIncludePaternal, setPaternalUncles, setPaternalAunts,
      setIncludeMaternal, setMaternalUncles, setMaternalAunts,
    },
    reset: () => {
      setGenerations(3); setIncludePaternal(true); setPaternalUncles(0); setPaternalAunts(0);
      setIncludeMaternal(true); setMaternalUncles(0); setMaternalAunts(0);
    },
  };
}

/** The proband, their partner, and the proband's siblings and children. */
export function useProbandFields() {
  const [probandSex, setProbandSex] = useState<WizardSex>("male");
  const [probandAffected, setProbandAffected] = useState(false);
  const [brothers, setBrothers] = useState(0);
  const [sisters, setSisters] = useState(0);
  const [hasPartner, setHasPartner] = useState(false);
  const [partnerSex, setPartnerSex] = useState<WizardSex>("female");
  const [sons, setSons] = useState(0);
  const [daughters, setDaughters] = useState(0);
  return {
    values: { probandSex, probandAffected, brothers, sisters, hasPartner, partnerSex, sons, daughters },
    setters: {
      setProbandSex, setProbandAffected, setBrothers, setSisters,
      setHasPartner, setPartnerSex, setSons, setDaughters,
    },
    reset: () => {
      setProbandSex("male"); setProbandAffected(false); setBrothers(0); setSisters(0);
      setHasPartner(false); setPartnerSex("female"); setSons(0); setDaughters(0);
    },
  };
}

/** Yes or no answers for affected parents and grandparents. */
export function useAffectedFlags() {
  const [affectedFather, setAffectedFather] = useState(false);
  const [affectedMother, setAffectedMother] = useState(false);
  const [affectedPaternalGF, setAffectedPaternalGF] = useState(false);
  const [affectedPaternalGM, setAffectedPaternalGM] = useState(false);
  const [affectedMaternalGF, setAffectedMaternalGF] = useState(false);
  const [affectedMaternalGM, setAffectedMaternalGM] = useState(false);
  return {
    values: { affectedFather, affectedMother, affectedPaternalGF, affectedPaternalGM, affectedMaternalGF, affectedMaternalGM },
    setters: {
      setAffectedFather, setAffectedMother, setAffectedPaternalGF, setAffectedPaternalGM,
      setAffectedMaternalGF, setAffectedMaternalGM,
    },
    reset: () => {
      setAffectedFather(false); setAffectedMother(false); setAffectedPaternalGF(false);
      setAffectedPaternalGM(false); setAffectedMaternalGF(false); setAffectedMaternalGM(false);
    },
  };
}

/** Totals that the affected counts may not exceed. */
export type CountTotals = {
  brothers: number;
  sisters: number;
  paternalUncles: number;
  paternalAunts: number;
  maternalUncles: number;
  maternalAunts: number;
  sons: number;
  daughters: number;
};

/** How many of each group are affected. Each count is kept at or below its total. */
export function useAffectedCounts({
  brothers, sisters, paternalUncles, paternalAunts, maternalUncles, maternalAunts, sons, daughters,
}: CountTotals) {
  const [affectedBrothersCount, setAffectedBrothersCount] = useState(0);
  const [affectedSistersCount, setAffectedSistersCount] = useState(0);
  const [affectedPaternalUnclesCount, setAffectedPaternalUnclesCount] = useState(0);
  const [affectedPaternalAuntsCount, setAffectedPaternalAuntsCount] = useState(0);
  const [affectedMaternalUnclesCount, setAffectedMaternalUnclesCount] = useState(0);
  const [affectedMaternalAuntsCount, setAffectedMaternalAuntsCount] = useState(0);
  const [affectedSonsCount, setAffectedSonsCount] = useState(0);
  const [affectedDaughtersCount, setAffectedDaughtersCount] = useState(0);

  // Cap affected counts if limits change
  useEffect(() => {
    if (affectedBrothersCount > brothers) setAffectedBrothersCount(brothers);
    if (affectedSistersCount > sisters) setAffectedSistersCount(sisters);
    if (affectedPaternalUnclesCount > paternalUncles) setAffectedPaternalUnclesCount(paternalUncles);
    if (affectedPaternalAuntsCount > paternalAunts) setAffectedPaternalAuntsCount(paternalAunts);
    if (affectedMaternalUnclesCount > maternalUncles) setAffectedMaternalUnclesCount(maternalUncles);
    if (affectedMaternalAuntsCount > maternalAunts) setAffectedMaternalAuntsCount(maternalAunts);
    if (affectedSonsCount > sons) setAffectedSonsCount(sons);
    if (affectedDaughtersCount > daughters) setAffectedDaughtersCount(daughters);
  }, [
    brothers, sisters, paternalUncles, paternalAunts, maternalUncles, maternalAunts, sons, daughters,
    affectedBrothersCount, affectedSistersCount, affectedPaternalUnclesCount, affectedPaternalAuntsCount,
    affectedMaternalUnclesCount, affectedMaternalAuntsCount, affectedSonsCount, affectedDaughtersCount,
  ]);

  return {
    values: {
      affectedBrothersCount, affectedSistersCount, affectedPaternalUnclesCount, affectedPaternalAuntsCount,
      affectedMaternalUnclesCount, affectedMaternalAuntsCount, affectedSonsCount, affectedDaughtersCount,
    },
    setters: {
      setAffectedBrothersCount, setAffectedSistersCount, setAffectedPaternalUnclesCount, setAffectedPaternalAuntsCount,
      setAffectedMaternalUnclesCount, setAffectedMaternalAuntsCount, setAffectedSonsCount, setAffectedDaughtersCount,
    },
    reset: () => {
      setAffectedBrothersCount(0); setAffectedSistersCount(0); setAffectedPaternalUnclesCount(0);
      setAffectedPaternalAuntsCount(0); setAffectedMaternalUnclesCount(0); setAffectedMaternalAuntsCount(0);
      setAffectedSonsCount(0); setAffectedDaughtersCount(0);
    },
  };
}
