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
- [ ] **F-56 (P0)** New upload flow: choose file → map columns → see validation report → confirm → progress → results.
- [ ] **F-57 (P0)** `"Use sample data"` button.
- [ ] **F-58 (P0)** Plain-language words on manager pages (table above). Keep technical names only on the Evaluation page.
- [ ] **F-59 (P1)** **Action Center** page: `"Best customers going quiet"`, `"Likely to buy soon"`, `"Sleeping customers"` with reason and export.
- [ ] **F-60 (P1)** Customer profile: one-line plain reason for the forecast; forecast range.
- [ ] **F-61 (P1)** Evaluation page: model vs baselines, lift chart, backtest windows, limitations link.
- [ ] **F-62 (P1)** Empty, loading, and error states on every page. Insights page must never look broken.
- [ ] **F-63 (P1)** Show data-quality and model-confidence badges (`"Small dataset"`, `"Rule-based score"`).
- [ ] **F-64 (P1)** First-time guide (3 steps) and glossary tooltips.
- [ ] **F-65 (P1)** Settings: currency, horizon, delete data, sign out.
- [ ] **F-66 (P1)** Remove or clearly label placeholder rows on the landing page (`LandingProductShowcase.tsx`).
- [ ] **F-67 (P2)** Mobile layout pass on all pages.
- [ ] **F-68 (P2)** Accessibility pass (keyboard, contrast, labels, reduced motion).
- [ ] **F-69 (P2)** Keep landing page light; recheck bundle budget (baseline entry chunk ~687 KB).
- [ ] **F-70 (P2)** Test with 3–5 real small-shop owners; write down findings and fix the top 5 issues.
