export type WizardSex = "male" | "female" | "unknown";

/** Every value the wizard steps read or change. Each step receives the whole object. */
export type WizardStepsConfig = {
  generations: 2 | 3; setGenerations: (v: 2 | 3) => void;
  includePaternal: boolean; setIncludePaternal: (v: boolean) => void;
  paternalUncles: number; setPaternalUncles: (v: number) => void;
  paternalAunts: number; setPaternalAunts: (v: number) => void;
  includeMaternal: boolean; setIncludeMaternal: (v: boolean) => void;
  maternalUncles: number; setMaternalUncles: (v: number) => void;
  maternalAunts: number; setMaternalAunts: (v: number) => void;
  probandSex: WizardSex; setProbandSex: (v: WizardSex) => void;
  probandAffected: boolean; setProbandAffected: (v: boolean) => void;
  brothers: number; setBrothers: (v: number) => void;
  sisters: number; setSisters: (v: number) => void;
  hasPartner: boolean; setHasPartner: (v: boolean) => void;
  partnerSex: WizardSex; setPartnerSex: (v: WizardSex) => void;
  sons: number; setSons: (v: number) => void;
  daughters: number; setDaughters: (v: number) => void;
  affectedFather: boolean; setAffectedFather: (v: boolean) => void;
  affectedMother: boolean; setAffectedMother: (v: boolean) => void;
  affectedPaternalGF: boolean; setAffectedPaternalGF: (v: boolean) => void;
  affectedPaternalGM: boolean; setAffectedPaternalGM: (v: boolean) => void;
  affectedMaternalGF: boolean; setAffectedMaternalGF: (v: boolean) => void;
  affectedMaternalGM: boolean; setAffectedMaternalGM: (v: boolean) => void;
  affectedBrothersCount: number; setAffectedBrothersCount: (v: number) => void;
  affectedSistersCount: number; setAffectedSistersCount: (v: number) => void;
  affectedPaternalUnclesCount: number; setAffectedPaternalUnclesCount: (v: number) => void;
  affectedPaternalAuntsCount: number; setAffectedPaternalAuntsCount: (v: number) => void;
  affectedMaternalUnclesCount: number; setAffectedMaternalUnclesCount: (v: number) => void;
  affectedMaternalAuntsCount: number; setAffectedMaternalAuntsCount: (v: number) => void;
  affectedSonsCount: number; setAffectedSonsCount: (v: number) => void;
  affectedDaughtersCount: number; setAffectedDaughtersCount: (v: number) => void;
};
