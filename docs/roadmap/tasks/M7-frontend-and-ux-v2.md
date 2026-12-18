# M7 — Frontend and UX v2

**Size:** L (3+ days)  
**Prerequisites:** M6 API v2 routes and [TEAM_CONFIRMATION_CHECKLIST.md](../TEAM_CONFIRMATION_CHECKLIST.md) (item 4)  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## Plain-language wording (manager pages)
Technical terms stay on the Evaluation page for analysts (with tooltips). Manager pages must use plain wording:

| Technical term | Plain wording |
|---|---|
| CLV / 90-day net revenue forecast | "Expected spend in the next 90 days" |
| MAE | "Average miss, in money" |
| RMSE | "Miss size, counting big misses more" |
| Baseline | "Simple guess we compare against" |
| RFM | "Recent, often, big spenders" |
| Recency | "Days since last order" |
| Churn risk | "Chance they stop buying" (label **rule-based** unless trained) |
| `p_active` | "Chance still buying" |
| Segments (Champions, Loyal, At Risk, Dormant) | Keep, add one-line meaning on hover |
| Cutoff date | "Date we pretend 'today' is, for fair testing" |
| Out-of-time test | "Tested on later months the model had not seen" |

## Tasks
- [ ] **F-55 (P0)** Workspace/dataset selector in the app header.
- [ ] **F-56 (P0)** New upload flow: choose file → map columns → see validation report → confirm → progress → results. *(Column mapping, progress stages, and results implemented; pre-training `M3` validation confirmation step pending.)*
- [x] **F-57 (P0)** `"Use sample data"` button. *(`CsvUploadView.tsx`, `CsvDropzone.tsx`, `CsvUploadComponents.test.tsx`)*
- [ ] **F-58 (P0)** Plain-language words on manager pages (table above). Keep technical names only on the Evaluation page. *(Manager views use plain labels and rule-based tooltips; final wording audit alongside M6/Valora confirmation open.)*
- [ ] **F-59 (P1)** **Action Center** page: `"Best customers going quiet"`, `"Likely to buy soon"`, `"Sleeping customers"` with reason and export.
- [ ] **F-60 (P1)** Customer profile: one-line plain reason for the forecast; forecast range.
- [ ] **F-61 (P1)** Evaluation page: model vs baselines, lift chart, backtest windows, limitations link. *(Holdout baselines and limitations link present; decile lift chart & rolling backtest window table await API exposure.)*
- [x] **F-62 (P1)** Empty, loading, and error states on every page. Insights page must never look broken. *(`LoadingState`, `ErrorState`, `EmptyState` across all workspace views)*
- [ ] **F-63 (P1)** Show data-quality and model-confidence badges (`"Small dataset"`, `"Rule-based score"`). *(Rule-based risk/segment badges implemented; small-dataset fitness badges await `F-25`.)*
- [x] **F-64 (P1)** First-time guide (3 steps) and glossary tooltips. *(`FirstTimeGuideCard.tsx`, `GlossaryTerm.tsx`, `OnboardingAndGlossary.test.tsx`)*
- [ ] **F-65 (P1)** Settings: currency, horizon, delete data, sign out. *(`ProfilePage` includes appearance/motion/password/sign-out; workspace currency, horizon & delete data controls await `F-08`/`F-17`.)*
- [x] **F-66 (P1)** Remove or clearly label placeholder rows on the landing page (`LandingProductShowcase.tsx`). *(Replaced placeholder rows with interactive `SampleCohortWorkbench`)*
- [x] **F-67 (P2)** Mobile layout pass on all pages. *(Responsive mobile cards/nav & zero-overflow viewports verified in `app-flows.spec.ts`)*
- [x] **F-68 (P2)** Accessibility pass (keyboard, contrast, labels, reduced motion). *(Verified via `AccessibilityAndMobile.test.tsx`, `ReducedMotionProvider.tsx`, Playwright keyboard/focus checks, and Lighthouse a11y `100`)*
- [x] **F-69 (P2)** Keep landing page light; recheck bundle budget (baseline entry chunk ~687 KB). *(Entry JS reduced from `686.95 kB` raw to `~110.5 kB` raw / `~36.1 kB` gzip; `LandingPage` lazy-loaded; guarded by `scripts/check_bundle_size.mjs` & CI)*
- [ ] **F-70 (P2)** Test with 3–5 real small-shop owners; write down findings and fix the top 5 issues.
