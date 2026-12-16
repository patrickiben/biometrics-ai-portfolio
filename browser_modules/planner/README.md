# Study planning and outcome comparisons

Use the [deliverables register](../register/index.html) for a single study, a combined protocol, a development program or a study without a drug phase. The same import control accepts either a completed register or a study specification in this checkout.

**To try an example**, save a file from the middle column, open the register and choose **Import JSON or CSV**. Use the raw JSON file when downloading from GitHub. Import replaces the current records. Export current work first. The examples use synthetic data.

| Study question | Ready for the original register | Editable assumptions for this version |
|---|---|---|
| Where are the group-sequential efficacy and futility boundaries? | [15 records](ready/sequential-survival.json) | [Three survival looks](examples/sequential-survival.json) |
| How does response-adaptive allocation change enrollment and power? | [17 records](ready/adaptive-response.json) | [Two binary cohorts](examples/adaptive-response.json) |
| How do clinic size and correlation affect precision and inference? | [14 records](ready/cluster-clinics.json) | [Unequal clusters](examples/cluster-clinics.json) |
| Which decisions and handoffs connect Ia through IV? | [47 records](ready/quick-start.json) | [Six-part outline](examples/quick-start.json) |
| How many responses would justify further study? How many events might a later trial need? | [38 records](ready/oncology-ib-iia-iii-iv.json) | [Oncology Ib, IIa, III and IV](examples/oncology-ib-iia-iii-iv.json) |
| Could missing responses change the direction of a treatment difference? | [26 records](ready/respiratory-iib-iii.json) | [Respiratory IIb/III](examples/respiratory-iib-iii.json) |
| How does a tighter target interval affect sample size? | [20 records](ready/phase-iii-metabolic.json) | [Metabolic IIIa](examples/phase-iii-metabolic.json) |
| How should a clinic-randomized study and observational follow-up differ? | [26 records](ready/cardiovascular-iiib-iv.json) | [Cardiovascular IIIb/IV](examples/cardiovascular-iiib-iv.json) |
| How should indeterminate tests and local device requirements be reviewed? | [14 records](ready/device-unphased.json) | [Unphased diagnostic study](examples/device-unphased.json) |

**To change the math**, edit the right-hand file and import it again. Search for `SIZE` for assumptions and sample size, `COMPARE` for aggregate outcomes, `EST` for estimands, `LINK` for transitions, or `RA-` for local questions. The resulting register is a snapshot. Editing its text does not recalculate numbers. Keep the source file with the register, and reconcile any manually edited rows before replacing a register. CSV protects formula-like text with a leading apostrophe. Use JSON for exact interchange.

See [adaptive and cluster-randomized methods](DESIGNS.md) for inputs, decision rules, assumptions, participant-level R analysis and simulation checks. Each of these three methods uses its own study-part object. A study-level feature alone does not change a calculation.

## Starting from a protocol

Copy the following into a UTF-8 JSON file. Choose codes from the [reference tables](REFERENCE.md), including 35 therapeutic areas and populations, 24 authorities, 13 designs, 13 endpoint families and 16 design features.

```json
{
  "kind": "toolkit-study-plan",
  "schema": 1,
  "study": "Example protocol",
  "phases": "Ib/IIa/IIb/III/IV",
  "areas": ["oncology", "rare"],
  "features": ["adaptive", "regional"],
  "authorities": ["fda", "ema", {"id": "custom", "name": "Other local authority"}]
}
```

Use either `phases` or `stages`. Phase labels accept numerals, Roman numerals, suffixes, repeat parts, extensions, `Not applicable` and protocol-specific names. A slash separates parts. For a literal name containing punctuation use a single stage object with a `label`. Keep distinct cohorts separate even if they share a phase name. A plan supports up to 32 ordered parts, 64 areas and 64 authorities. A combined phase does not imply a pooled analysis. Coordinate parallel cohorts separately and specify the relationships in their objectives.

For stage-specific details replace `phases` with an array such as the following.

```json
"stages": [
  {
    "label": "IIa",
    "design": "single",
    "endpoint": "binary",
    "objective": "Select a regimen for further evaluation.",
    "variable": "Confirmed response by week 16",
    "sizing": {"nullRate": 10, "target": 30, "alternative": 25, "yield": 100}
  },
  {
    "label": "III",
    "design": "parallel",
    "endpoint": "survival",
    "sizing": {"target": 0.75, "alternative": 0.8, "yield": 60}
  }
]
```

For each part, record `objective`, `population`, `treatment`, `variable`, `ice` (intercurrent events and strategies), `summary` and `sensitivity` (estimator and sensitivity analyses). Omissions remain open questions. Refer to [ICH E9(R1)](https://www.fda.gov/media/148473/download) for estimands. Describe which parts each study-level feature affects. An adaptive flag adds planning and verification tasks. The fixed-design calculations never adjust for selection, repeated looks or borrowing. Review operating characteristics for the full design using the relevant [adaptive design guidance](https://www.fda.gov/media/78495/download).

For an authority supply a code or an object such as `{"id":"pmda","source":"Document, section, version and date","note":"Local advice and open questions"}`. For any other authority or area use `{"id":"custom","name":"Local name","note":"Question to resolve"}`. Record a source for custom authorities as well. Multiple authorities add a separate reconciliation task. Check current local requirements for the product, country and procedure. [ICH E17](https://www.fda.gov/files/drugs/published/E17-General-Principles-for-Planning-and-Design-of-Multi-Regional-Clinical-Trials.pdf) discusses multiregional trial planning. No import establishes compliance or approval.

## Five fixed-design sizing calculations

All sizing fields are optional as a group. Once a scenario is specified, supply `target`, `yield` and any required model inputs. `alternative` changes only the target. Use percentages on the 0 to 100 scale for risks, evaluability and event yield. A hazard ratio is a ratio. Use decimal notation. Planning estimates round up, with a software ceiling of one billion total participants.

| Design and endpoint | Inputs and calculation |
|---|---|
| Single arm with binary response | `nullRate` and a higher `target` response rate. For each evaluable count n through 2,000, find the lowest response cutoff k with an upper binomial tail at the null of at most 5%. Use the first n for which that same tail at the target is at least 80%. The decision is X ≥ k at this exact n. |
| One cohort with a safety endpoint | `target` is the individual risk in percent. With p = target / 100, choose the smallest n with 1 − (1 − p)ⁿ ≥ 0.95. Use a common fixed risk and observation window. This estimates opportunity to observe an event. Absence of events cannot establish safety. |
| Parallel arms with binary response | `target` is the nominal 95% half-width in percentage points. With h = target / 100, use 0.5(z/h)² evaluable participants per arm, based on maximum Bernoulli variance in each arm. Check actual coverage for rare outcomes or small samples. |
| Parallel arms with a continuous measure | `target` is the nominal 95% half-width h in outcome units. With common planning `sd` = s, use 2(zs/h)² evaluable participants per arm. |
| Parallel arms with time to event | `target` is the hazard ratio HR of A relative to B. Under proportional hazards, 1:1 allocation and one fixed two-sided 5% analysis at 80% power, use 4[(z + 0.841621234)/log(HR)]² events in total. |

Here z is the 97.5th percentile of the standard normal distribution. Divide each rounded evaluable requirement by the expected evaluable fraction, then round up within each arm. For event targets, `yield` is the expected percentage with the event by cutoff, already accounting for accrual, censoring and loss. Divide total events by twice this fraction and round up per arm. Expected yield does not guarantee adequate information.

**Check the oncology example.** With 10% versus 30% response probabilities, at least 6 responses in 25 evaluable participants gives one-sided type I error 3.340% and power 80.651%. The separate survival scenario needs 380 events under HR 0.75 and 631 events under HR 0.80. With 60% event yield these correspond to 634 and 1,052 participants. The tiny outcome tables illustrate computation only. They do not supply the planning assumptions.

Reproduce the binomial tails with [R binomial probabilities](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/Binomial.html), for example `pbinom(5, 25, c(.1,.3), lower.tail=FALSE)`. See also the [NIST binomial model](https://www.itl.nist.gov/div898/handbook/eda/section3/eda366i.htm), [two-sample methods](https://online.stat.psu.edu/stat200/Lesson09) and a [worked Schoenfeld event calculation](https://catalogues.ema.europa.eu/sites/default/files/document_files/Protocol%20Amendment_Anonymized_215104.pdf#page=73).

## Outcome data

Use `"comparison":{"independent":true,"inputs":{...}}` within a parallel part only after confirming comparable definitions, units and follow-up. The direction is A minus B. Supply corresponding keys with B in place of A for the second arm.

| Endpoint | Aggregate inputs and interpretation |
|---|---|
| `binary` | `nA` includes missing outcomes, `eventsA` counts known events, `missingA` counts unknown outcomes. Observed risks use known denominators. Full-group bounds assign missing outcomes in opposite directions. In the respiratory example the observed difference is +10 percentage points and the bounds run from −1 to +19 points. These bounds describe missingness alone. |
| `continuous` | `nA`, `meanA`, `sdA` use observed cases and sample SD. The standard error is the square root of the sum of the two sample variances divided by their respective counts. |
| `rate` | `eventsA` and `timeA` give the event count and positive person-years at risk. Rates and the difference are per 100 person-years. |
| `survival` | `nA`, `tableA` and a shared `horizon`. Supply ordered lines of time,events,censored in a JSON string, combining ties. Include every exit from the initial risk set with at most 5,000 distinct times per arm. The Kaplan-Meier calculation applies events before censoring at a tie. The median is the first time the curve reaches or falls below 50%. All enter at zero. Independent right censoring, no competing risks and a horizon within both groups' follow-up are required. |

Estimates are unadjusted. Use a separate analysis for covariate adjustment, clustering, pairing, repeated visits, informative censoring or causal inference. The [local R workflow](native/README.md) takes participant CSVs and adds risk difference, mean difference and rate ratio intervals plus arm-level estimates. Keep sensitive inputs outside the public repository. Do not enter identifiers into study specifications.

## Optional local reproduction

From the repository root, Node.js 22 or later can generate a self-contained folder. Choose a new destination. Each run saves the source, register JSON, spreadsheet-safe CSV and a text brief. References and unit checks use no external packages.

```sh
node browser_modules/planner/build.mjs browser_modules/planner/examples/oncology-ib-iia-iii-iv.json study-output
node browser_modules/planner/reference.mjs --check
node --test browser_modules/planner/tests/*.test.mjs browser_modules/register/tests/core.test.mjs
node browser_modules/planner/tests/convert.mjs conversion-check
```

For browser testing use the locked Playwright dependency under `tools/browser-qc` and its Chromium runtime. Set `NODE_PATH` to that package's `node_modules` folder, then run `node browser_modules/planner/tests/browser.cjs browser-check`. Both test commands that write files require fresh output directories.
