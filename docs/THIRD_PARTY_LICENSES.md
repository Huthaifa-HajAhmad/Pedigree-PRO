# Third-Party Licenses & Attribution

## Human Phenotype Ontology (HPO) — Bundled Offline Subset (`v2026-12-09`)

- **Source Repository:** `https://github.com/obophenotype/human-phenotype-ontology`
- **Pinned Release:** `v2026-12-09` (`http://purl.obolibrary.org/obo/hp/releases/2026-12-09/hp.json`)
- **Ontology Rights Metadata (`dc:rights`):** `Peter Robinson, Sebastian Koehler, The Human Phenotype Ontology Consortium, and The Monarch Initiative`
- **License URL (`dcterms:license`):** `https://hpo.jax.org/app/license`
- **Bundling Status:** **Bundled** (non-commercial clinical pedigree editor, approved by product owner)
- **Subset Artifact:** [`artifacts/ppro/src/data/hpo-terms.json`](../artifacts/ppro/src/data/hpo-terms.json), generated reproducibly by [`scripts/build-hpo-subset.mjs`](../scripts/build-hpo-subset.mjs)
- **Subset Selection Rule:** Non-obsolete `CLASS` terms reachable via `is_a` from `HP:0000118` (_Phenotypic abnormality_), excluding `HP:0025354` (_Abnormal cellular phenotype_): a guaranteed broad grouping set (`minDepth <= 2`, 180 terms) plus the highest-ranked remaining terms sorted by distinct non-`NOT` disease count directly annotated in `v2026-12-09` `phenotype.hpoa` (tie-broken by `minDepth` ascending, then HPO ID ascending) that fit within `<= 150 KB` raw JSON and `<= 50 KB` gzipped, with up to 2 shortest unique `hasExactSynonym` strings (`<= 26` chars, excluding simple `-s`/`-es` label plurals). `phenotype.hpoa` from `v2026-12-09` (`http://purl.obolibrary.org/obo/hp/releases/2026-12-09/phenotype.hpoa`) was used solely for ranking and is not bundled.
- **Subset Metrics:** `2,506` terms; `153,572` bytes (`149.97 KB`) raw JSON, `44,310` bytes (`43.27 KB`) gzipped.
- **Verbatim & Non-Modification Guarantee:** All HPO IDs (`HP:\d{7}`), official labels (`lbl`), and included `hasExactSynonym` strings are copied verbatim from `hp.json` without editing, rewording, translating, or merging term text. The bundled flat autocomplete list asserts no ontology relationships (`is_a` or logical axioms are not stored or altered).
- **License Boundary:** The HPO vocabulary data in `artifacts/ppro/src/data/hpo-terms.json` stays strictly under the HPO License below and is **not** relicensed under this repository's `Apache-2.0` license.
- **In-App Attribution:** Displayed in the HPO suggestion dropdown footer (`FeatureChipsEditor` / `HpoSuggestionsDropdown`) and in the About page (`artifacts/ppro/src/pages/about.tsx`). Note: the HPO license requests inclusion of the HPO logo; no HPO logo asset is bundled because no separately licensed logo asset is included in the repository.

### Exact License Text (verbatim from `https://hpo.jax.org/app/license`)

> All of the following license restrictions apply to all files provided by the HPO project:
>
> 1. The HPO vocabularies, annotation files, tools and documentation are freely available.
> 2. The HPO is copyrighted to protect the integrity of the vocabularies, which means that changes to the HPO vocabularies need to be done by HPO developers. However, anyone can download the HPO and use the ontologies or other HPO files under three conditions:
>    - That the Human Phenotype Ontology Consortium is **acknowledged** and **cited** properly.
>    - That any HPO Consortium file(s) displayed publicly _include the date(s) and/or version number(s)_ of the relevant HPO file(s).
>    - That neither the content of the HPO file(s) nor the logical relationships embedded within the HPO file(s) be altered in any way. (Content additions and modifications have to be suggested using our issue tracker.)
> 3. We suggest that you follow standard scientific citation practice if you use the HPO in publications.
> 4. Users of the HPO should add the following statement to their online presence. This service/product uses the Human Phenotype Ontology (version information). Find out more at http://www.human-phenotype-ontology.org We request that the HPO logo be included as well.

### Exact Citation Text (verbatim from `https://hpo.jax.org/app/citation`)

> Gargano MA, Matentzoglu N, Coleman B, Addo-Lartey EB, Anagnostopoulos AV, Anderton J, Avillach P, Bagley AM, Bakštein E, Balhoff JP, Baynam G, Bello SM, Berk M, Bertram H, Bishop S, Blau H, Bodenstein DF, Botas P, Boztug K, Čady J, Callahan TJ, Cameron R, Carbon SJ, Castellanos F, Caufield JH, Chan LE, Chute CG, Cruz-Rojo J, Dahan-Oliel N, Davids JR, de Dieuleveult M, de Souza V, de Vries BBA, de Vries E, DePaulo JR, Derfalvi B, Dhombres F, Diaz-Byrd C, Dingemans AJM, Donadille B, Duyzend M, Elfeky R, Essaid S, Fabrizzi C, Fico G, Firth HV, Freudenberg-Hua Y, Fullerton JM, Gabriel DL, Gilmour K, Giordano J, Goes FS, Moses RG, Green I, Griese M, Groza T, Gu W, Guthrie J, Gyori B, Hamosh A, Hanauer M, Hanušová K, He YO, Hegde H, Helbig I, Holasová K, Hoyt CT, Huang S, Hurwitz E, Jacobsen JOB, Jiang X, Joseph L, Keramatian K, King B, Knoflach K, Koolen DA, Kraus ML, Kroll C, Kusters M, Ladewig MS, Lagorce D, Lai MC, Lapunzina P, Laraway B, Lewis-Smith D, Li X, Lucano C, Majd M, Marazita ML, Martinez-Glez V, McHenry TH, McInnis MG, McMurry JA, Mihulová M, Millett CE, Mitchell PB, Moslerová V, Narutomi K, Nematollahi S, Nevado J, Nierenberg AA, Čajbiková NN, Nurnberger JI Jr, Ogishima S, Olson D, Ortiz A, Pachajoa H, Perez de Nanclares G, Peters A, Putman T, Rapp CK, Rath A, Reese J, Rekerle L, Roberts AM, Roy S, Sanders SJ, Schuetz C, Schulte EC, Schulze TG, Schwarz M, Scott K, Seelow D, Seitz B, Shen Y, Similuk MN, Simon ES, Singh B, Smedley D, Smith CL, Smolinsky JT, Sperry S, Stafford E, Stefancsik R, Steinhaus R, Strawbridge R, Sundaramurthi JC, Talapova P, Tenorio Castano JA, Tesner P, Thomas RH, Thurm A, Turnovec M, van Gijn ME, Vasilevsky NA, Vlčková M, Walden A, Wang K, Wapner R, Ware JS, Wiafe AA, Wiafe SA, Wiggins LD, Williams AE, Wu C, Wyrwoll MJ, Xiong H, Yalin N, Yamamoto Y, Yatham LN, Yocum AK, Young AH, Yüksel Z, Zandi PP, Zankl A, Zarante I, Zvolský M, Toro S, Carmody LC, Harris NL, Munoz-Torres MC, Danis D, Mungall CJ, Köhler S, Haendel MA, Robinson PN. The Human Phenotype Ontology in 2024: phenotypes around the world. Nucleic Acids Res. 2024 Jan 5;52(D1):D1333-D1346. doi: 10.1093/nar/gkad1005. PMID: 37953324; PMCID: PMC10767975., https://doi.org/10.1093/nar/gkad1005

---

## Cairo Font — Bundled for PDF Exports

- **Copyright:** 2009 The Cairo Project Authors (https://github.com/Gue3bara/Cairo)
- **License:** SIL Open Font License 1.1, full text in `artifacts/ppro/src/assets/fonts/Cairo-OFL.txt`
- **Source:** `ofl/cairo/Cairo[slnt,wght].ttf` from https://github.com/google/fonts
- **Changes:** static Regular and Bold instances, with the standalone Arabic letter shapes mapped to their legacy character codes (`scripts/build-report-fonts.py`)
