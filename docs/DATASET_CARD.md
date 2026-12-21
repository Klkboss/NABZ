# DDXPlus dataset card

**Scope:** Phase 6 differential-prediction research on synthetic records. NABZ has no clinical validation.

## Provenance and license

DDXPlus was released by Arsene Fansi Tchango, Rishab Goel, Zhi Wen, Julien Martel and Joumana Ghosn at NeurIPS 2022. NABZ uses the official English release, version 2, DOI `10.6084/m9.figshare.22687585.v2`. The publisher identifies the dataset as Creative Commons Attribution 4.0 International. The version-specific Figshare API supplied exact file sizes, download URLs and MD5 checksums. All five downloads passed local checksum verification, and SHA-256 digests were recorded for reproducibility. The sources were reviewed on 2026-12-21. The metadata API returned an empty license object, so the visible publisher license statement is the license evidence.

- [Official English release and license](https://figshare.com/articles/dataset/DDXPlus_Dataset_English_/22687585)
- [Version-specific file metadata](https://api.figshare.com/v2/articles/22687585/versions/2)
- [Mila project and schema](https://github.com/mila-iqia/ddxplus)
- [NeurIPS 2022 paper](https://proceedings.neurips.cc/paper_files/paper/2022/hash/cae73a974390c0edd95ae7aeae09139c-Abstract.html)
- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

The pinned source and license manifest is [eval/dataset_manifest.json](../eval/dataset_manifest.json). The [measured dataset profile](../eval/dataset_profile.json) contains file hashes, pathology counts for each official split, all 49 published pathology names, all 223 evidence codes with English questions and types, and benchmark sample counts. Dataset-derived metadata and measurements are attributed to the authors under CC BY 4.0. NABZ's feature encoding, sampling, overlap exclusion and evaluation are research modifications. No additional datasets were used.

## Actual records and schema

The streaming reader counted all rows in the three verified archives. The English v2 ZIPs contain a single extensionless CSV member each.

| Official split | Counted records | Sampled | Used for benchmark | Cross-split feature duplicates excluded |
| --- | ---: | ---: | ---: | ---: |
| Training | 1,025,602 | 30,000 | 30,000 | 0 |
| Validation | 132,448 | 6,000 | 5,722 | 278 |
| Test | 134,529 | 6,000 | 5,688 | 312 |
| Total | **1,292,579** | 42,000 | 41,410 | 590 |

The release has 49 ground-truth pathology labels and 223 evidences. Verified evidence metadata contains 208 binary, 10 categorical and 5 multichoice items. 113 are antecedents and 110 are symptom items. All 49 pathologies were represented in the training sample. Examples include Acute COPD exacerbation / infection, Anaphylaxis, Bronchiolitis, Influenza, Myocarditis, Possible NSTEMI / STEMI, URTI and Viral pharyngitis. The full supported list is in the [actual profile](../eval/dataset_profile.json).

| CSV field | Meaning | Phase 6 use |
| --- | --- | --- |
| AGE | Synthetic age in years | Coarsened age group, with unknown bucket |
| SEX | Synthetic M/F value | Categorical encoded feature, unknown bucket when missing |
| PATHOLOGY | Generated ground-truth pathology | Supervised target only |
| EVIDENCES | Binary codes and categorical/multichoice values | Validated observed-evidence indicator features |
| INITIAL_EVIDENCE | One selected starting evidence | Excluded |
| DIFFERENTIAL_DIAGNOSIS | Rule-generated ranked pathology distribution | Excluded from features and target training |

The evidence JSON defines codes, types, allowed values, questions, antecedents and hierarchy. Categorical/multichoice values are represented by `evidence_@_value` tokens. The conditions JSON describes pathologies, including severity, ICD code and related evidences. Condition metadata fields are excluded from model inputs.

The reader streams verified ZIPs without extracting arbitrary entries. Missing evidence lists become an explicit missing feature, age and sex have unknown categories, and missing ground-truth labels are excluded and counted. No missing labels were found in the official splits, and no missing age, sex or evidence values occurred in the measured subset. Missing or unknown required inputs at inference trigger abstention. Non-observed tokens describe synthetic evidence lists and cannot establish negative findings about a person.

## Limitations

The source generates artificial patients using a proprietary medical knowledge base, demographic and epidemiological assumptions, and a commercial rule-based diagnosis system. Its differential distributions reflect the generator's reasoning. They do not constitute independently adjudicated patient outcomes. Evidence completeness and synthetic patterns can make discrimination easier than real consultations. Classes are imbalanced, including rare pathologies with only a few held-out examples. The English release uses translated names and identifiers without evaluated Hindi or Hinglish clinical conversations.

The source does not encode clinically validated home-care urgency or Indian referral pathways. The benchmark uses simulated pathology as a multiclass target and ranks pathologies by probability. It does not fit the source differential distribution. Independent clinical ground truth, prospective evaluation, local population coverage, clinical and clinical-language review remain prerequisites for real use.
