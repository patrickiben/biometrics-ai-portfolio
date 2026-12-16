# Compare two independent arms in R

For group-sequential simulations, response-adaptive allocation and testing, or cluster-randomized precision and participant analysis, use the [design-specific R functions and examples](../DESIGNS.md#local-r-analysis-and-verification).

Use [analysis.R](analysis.R) for one prespecified outcome from an analysis-ready participant file. Decide which participants, visit, units, event definition and treatment groups belong in the comparison before preparing the CSV. Keep the input, command, analysis script and results together in an approved private location outside this repository.

## Run one comparison

Run the relevant command from the folder containing the script. Replace the input path and give each run a new output directory under an existing parent. For survival, replace `12` with the prespecified horizon in the same time unit as the file. Only survival requires the recommended R package `survival`.

```sh
Rscript --vanilla analysis.R binary response.csv response-results
Rscript --vanilla analysis.R continuous score.csv score-results
Rscript --vanilla analysis.R rate counts.csv count-results
Rscript --vanilla analysis.R survival followup.csv followup-results 12
```

Use UTF-8 CSV, one row per participant, with the following columns in the stated order. Include both arms, coded `A` and `B`. Use a unique coded `id` in each row, including across arms. IDs are case-sensitive text and preserve leading zeros. Quote a whole field if it contains a comma. Omit embedded quotes, newlines and surrounding whitespace. Use decimal points for measurements.

| Outcome | Exact header | Values |
|---|---|---|
| Binary | `id,arm,value` | `1` for the event, `0` otherwise |
| Continuous | `id,arm,value` | One finite measurement in a common unit |
| Incidence rate | `id,arm,time,events` | Positive person-years and a nonnegative integer event count |
| Time to event | `id,arm,time,event` | Positive time from a common origin and `1` for an event or `0` for right censoring |

**Missing data.** Retain the participant row and leave the value empty, or leave both time and event fields empty. A known follow-up time with right censoring takes `event=0`. The script reports missing rows separately, excludes them from observed-case estimates and performs no imputation. Check that the input contains the intended analysis set. Omitted rows cannot be detected. Each arm needs an observed outcome. Continuous analyses need at least two observations per arm and sufficient variation to estimate a Welch interval.

## Read the results

After a successful exit, open `report.txt` for assumptions, estimates, software versions and an input checksum. Use `arm_summary.csv` for totals, denominators and estimates, and `comparison.csv` for **A minus B**. Keep the arm mapping with the analysis. Interpret the direction in light of the event or outcome. Small cells or exact time points may be sensitive even though exports omit IDs.

- **Binary** reports event percentages among observed participants and [Clopper–Pearson intervals](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/binom.test.html) by arm. For the observed risk difference in percentage points, `lower95` and `upper95` in `comparison.csv` give a [Newcombe hybrid score interval](https://pubmed.ncbi.nlm.nih.gov/9595617/). It combines [Wilson limits without continuity correction](https://support.sas.com/documentation/onlinedoc/stat/151/freq.pdf#page=125) for independent binomial samples. The separate missing-outcome bounds use all included participants. The smallest possible difference assigns all missing A outcomes 0 and all missing B outcomes 1. Reverse these assignments for the largest difference. These bounds describe sensitivity to missingness.
- **Continuous** reports means, sample standard deviations and the mean difference with a standard error, degrees of freedom and [Welch interval](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/t.test.html). Check distributional assumptions and the influence of outliers.
- **Rate** divides total events by total person-years in each arm and scales by 100. Arm intervals use gamma quantiles from Poisson tail inversion. In addition to the rate difference, `comparison.csv` reports the unitless `rate_ratio_A_over_B` with [exact conditional limits](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/poisson.test.html). Given total events, the A count is binomial. Transform its Clopper–Pearson endpoints to odds and multiply each by B person-years divided by A person-years. Check that the counts are independent Poisson with fixed exposure and a common rate within each arm. Overdispersion and correlated recurrent events can invalidate these intervals.
- **Survival** compares [Kaplan–Meier estimates](https://stat.ethz.ch/R-manual/R-devel/library/survival/html/survfit.formula.html) of event-free percentages at the horizon. Everyone enters at zero. Censoring must be independent of event time within arm. Use a single event type without competing risks. The horizon must be positive and within both arms’ follow-up. In `km.csv`, risk sets precede events and censoring at that time. Only exactly equal numeric times tie. Events act first. Pointwise log-log limits are unavailable at 0% and 100% and appear as `NA`.

**Zero counts.** Read `ratio_status` alongside `ratio_lower95` and `ratio_upper95`. With zero events only in A, the ratio and lower limit are zero. With zero events only in B, the estimate has no finite value and the upper limit is unbounded. Both appear as `NA`, with the finite lower limit retained. With both counts zero, the ratio is undefined and conditioning leaves no information. All three ratio fields then show `NA`. No count correction is applied.

All confidence intervals are two-sided at nominal 95%. The script gives no interval for the absolute incidence rate difference or survival difference. This unadjusted workflow cannot account for confounding, repeated measures, pairing, cluster randomization, stratification, interim looks or multiplicity. Use the prespecified analysis for study decisions.

## Recheck the software

With [test.R](test.R) beside `analysis.R`, run the following in a private location. Choose a fresh directory to keep the generated test CSVs, child commands, exit codes, logs and results.

```sh
Rscript --vanilla test.R native-checks
```

Tests exercise the actual command on synthetic fixtures. They compare exported values with hand-derived cases, check corruption and refusal paths, and confirm that an existing result survives a rejected rerun. These checks cover software behavior only.
