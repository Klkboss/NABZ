# Native research artifact attribution

This directory contains Team Nova's validated numeric Logistic Regression artifact and manifest from the recorded Phase 6 synthetic research benchmark. It contains coefficients, a feature vocabulary and a small set of explicitly fictional held-out example inputs. It contains no raw dataset archive or executable pickle.

The training and sample source is DDXPlus Dataset (English), version 2, by Arsene Fansi Tchango, Rishab Goel, Zhi Wen, Julien Martel and Joumana Ghosn. DOI: https://doi.org/10.6084/m9.figshare.22687585.v2. The [publisher release](https://figshare.com/articles/dataset/DDXPlus_Dataset_English_/22687585) identifies the source as [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Team Nova transformed the source into a bounded training-only feature vocabulary, fitted coefficients and a limited fictional sample manifest. Source attribution and license are retained. The provider verifies the native model against the SHA-256 in the manifest. See docs/DATASET_CARD.md and docs/MODEL_CARD.md for methodology and limitations.

Research demonstration without clinical validation. The artifact is solely for judge differential-prediction research and has no authority over urgency or patient decisions.
