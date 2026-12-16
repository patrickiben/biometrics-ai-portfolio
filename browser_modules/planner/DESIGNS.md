# Adaptive and cluster-randomized studies

Download an editable example, change the protocol assumptions and use **Import JSON or CSV** in the [deliverables register](https://patrickiben.github.io/biometrics-ai-portfolio/browser_modules/register/index.html). Export existing work before replacing it. Search for `SIZE` and open the relevant study part. The description gives the results, the inputs preserve the method specification and the notes explain the assumptions. A ready-made register is a snapshot. Edit the source study file and reimport it to recalculate.

| Question | Editable study | Ready-made register |
|---|---|---|
| What happens if we look at survival data three times? | [Sequential survival](examples/sequential-survival.json) | [15 records](ready/sequential-survival.json) |
| How does first-cohort response change second-cohort allocation? | [Response-adaptive randomization](examples/adaptive-response.json) | [17 records](ready/adaptive-response.json) |
| How many clinics are needed if the ICC increases? | [Cluster-randomized clinics](examples/cluster-clinics.json) | [14 records](ready/cluster-clinics.json) |

All examples are synthetic. Use one of the following objects in a study part instead of `sizing` or `comparison`. A top-level feature such as `adaptive` adds review prompts only. Each numerical design requires explicit inputs. Enter numbers as JSON numbers. Here, probabilities, ICC and alpha are fractions. Binary half-widths and reported risk differences use percentage points.

## Group-sequential efficacy and futility

Use `design: "parallel"` with a continuous or survival endpoint. For continuous outcomes, supply a positive A minus B difference and known common marginal SD. For survival, use an A/B hazard ratio below one. A positive cumulative Z always favors A. Use an analysis statistic with that orientation.

```json
{
  "label": "III",
  "design": "parallel",
  "endpoint": "continuous",
  "sequential": {
    "looks": [50, 100],
    "difference": 2,
    "sd": 5,
    "alpha": 0.025,
    "spending": "pocock",
    "futility": [-0.5],
    "observedZ": [1.1]
  }
}
```

- Enter two to six increasing cumulative counts, up to 100 million. For continuous outcomes use participants per arm. For survival use total observed events across arms. Each increment must contribute at least 10% of final information. The times are the counts divided by the final count.
- One-sided alpha ranges from 0.005 to 0.1. Choose `obf` or `pocock` for [Lan–DeMets spending](https://keaven.github.io/gsDesign/reference/sfLDOF.html). For information fraction t, the cumulative targets are 2Φ(−z₁₋α/₂/√t) and α log(1 + (e − 1)t), respectively.
- With equal allocation, final standardized drift is difference × √(n/2) / SD for n per arm or −log(HR) × √(events/4) under proportional hazards. This workflow accepts positive drift through 8. Check that information really scales with the chosen counts.
- Under the canonical normal model the score at t has mean drift × t and variance t. Independent score increments imply correlation √(s/t) between cumulative Z at s and t for s < t. The calculation integrates surviving probability over prior Z values and solves each upper limit for the **incremental** spend. It uses 128-point Gauss–Legendre quadrature, truncating unbounded lower continuation regions at −10.
- Optional `futility` has one lower Z value per interim look, in [−5, 3] and below the upper limit. The upper limits are calibrated ignoring futility. Reported operating characteristics assume adherence to all specified stops. The separate stopping probabilities are unconditional at each look. Expected information accounts for the probability of reaching each increment.
- Optional `observedZ` contains consecutive cumulative statistics from the first look. Z at or above an upper boundary reaches efficacy. Z at or below a lower boundary reaches futility. The importer rejects additional observations after a crossing. Results use full precision internally. Reproduce near-boundary results from the original inputs and independently confirm them before decisions.

The survival example plans 120, 240 and 400 events with HR 0.75. Following the specified futility rule gives about 2.45% null rejection and 81.10% power. These are design projections. This calculation assumes prespecified looks, no overrun and one hypothesis. It does not estimate a stopping-adjusted effect, handle selection across arms or recalibrate unscheduled analyses.

## Two-cohort response-adaptive randomization

Use `design: "parallel"` and `endpoint: "binary"`. First randomize equally within fixed totals. Observe all first-cohort outcomes before adapting. The rule applies to a favorable binary response. It determines **counts** for a new randomized cohort. It does not generate a participant allocation list.

1. Set `firstPerArm` to 2–100 and `secondTotal` to a multiple of six from 6 through 198. If the absolute first-cohort response-rate difference reaches `threshold` (0.001–1), allocate two thirds of the next cohort to the leading arm. Otherwise split equally.
2. Set `rateA` above `rateB` in [0, 1], choose a one-sided `alpha` in [0.005, 0.1], an integer `seed` from 1 to 4294967295 and 1,000–30,000 `replicates` per scenario. The browser uses Mulberry32 and independent Bernoulli draws. It reports rejection, Monte Carlo standard error, mean A enrollment and allocation frequencies under the common B rate and the alternative. A single null scenario cannot establish worst-case error control.
3. For a first-cohort readout, add `observed` with just `firstA` and `firstB` as response counts. To analyze completed cohorts, supply `observed.second` with the actual second-cohort `nA`, `nB`, `eventsA` and `eventsB`. The importer checks the denominators against the rule.
4. Each cohort supplies an upper-tail [Fisher exact test](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/fisher.test.html) conditioning on that cohort's total responses and arm sizes. For the product u of the two p values, the [Fisher combination](https://pubmed.ncbi.nlm.nih.gov/7786985/) p value is u(1 − log u). Compare it with alpha only after both cohorts. Under the equal-rate null, the second p value is conditionally super-uniform given the first cohort. Discreteness can make the combination conservative.

In the example, 11/20 versus 6/20 leads to 40 versus 20 participants in cohort two. With 21/40 versus 7/20 in that cohort, the combined p value is about 0.0811. A first-cohort lead alone gives no rejection. This design assumes disjoint cohorts, complete immediate outcomes, independent participants and stable rates. It does not model delayed outcomes, time trends, arm selection, early stopping or confounding. Review the [FDA adaptive design guidance](https://www.fda.gov/media/78495/download) for design-specific evaluation.

## Parallel cluster randomization

Use `design: "cluster"` with `binary` or `continuous`. Give each independent clinic, school or other randomized unit equal weight. This targets a [cluster-average effect](https://academic.oup.com/ije/article/52/1/107/6644521). Pooling participants can change the answer when sizes differ.

- Enter `sizes` as a repeating profile of 1–100 positive evaluable cluster sizes, up to one million each. Use the same profile in each arm. Enter `icc` and optional `sensitivityICC` in [0, 1]. Specify desired nominal 95% `halfWidth` in percentage points for binary outcomes or outcome units for continuous ones. Continuous designs also require a common marginal `sd`.
- For size m, marginal variance σ² and ICC ρ, the variance of a cluster mean is σ²[ρ + (1 − ρ)/m]. Average these variances over the profile to obtain V. The design effect relative to independent participants is mean(m) × V / σ². Binary planning uses the maximum marginal SD of 50 percentage points.
- The calculation finds the least whole number of profile repetitions giving 2–10,000 clusters per arm with t(0.975, 2k − 2) × √(2V/k) at or below the target. The t approximation assumes comparable arm variances. Adjust for recruitment uncertainty and cluster loss separately. In the example raising ICC from 0.05 to 0.12 increases the requirement from 36 to 54 clinics per arm.
- Optional `observed.A` and `observed.B` arrays hold 2–500 clusters each. Supply a unique synthetic `id`, positive `n` and either the binary count `events` or continuous `mean`. Use non-identifying codes only. The calculation takes an arithmetic mean of the cluster means in each arm and applies a [Welch interval](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/t.test.html) to A minus B, using between-cluster variation. The planning ICC does not determine this standard error.

The eight-clinic illustration has an estimated 20-point difference and a 95% interval of about −2.34 to 42.34 points. The small observed example is separate from the recruitment projection. Check influential clusters, informative size, missing outcomes and the actual randomization. A small-sample t approximation can be unreliable. Matched, stratified, stepped-wedge and repeated-period designs need their own analyses.

## Local R analysis and verification

From the repository root, source [designs.R](native/designs.R). The functions use base R and standard statistics packages. Keep participant-level files in a private location. `cluster_trial` needs one complete row per participant with unique text IDs, one cluster code, arm A or B and a numeric value. Binary values are 0 or 1.

```r
source("browser_modules/planner/native/designs.R")
cluster_precision(c(10, 20, 30), c(.05, .12), half_width = 8, sd = 50)
# For a private CSV, keep identifiers as text, including leading zeros.
# records <- read.csv(path, colClasses = c("character","character","character","numeric"))
# cluster_trial(records[c("id","cluster","arm","value")], "binary")

counts <- data.frame(nA=c(20,40), eventsA=c(11,21), nB=c(20,20), eventsB=c(6,7))
adaptive_test(counts, second_total=60, threshold=.15)
adaptive_oc(20, 60, .15, .30, .30, reps=100000, seed=617)
adaptive_oc(20, 60, .15, .55, .30, reps=100000, seed=618)

# Substitute the upper limits from the frozen design for a new scenario.
upper <- c(3.9285725, 2.6699720, 1.9810245)
sequential_oc(c(.3,.6,1), upper, log(4/3)*10, c(-.5,0), reps=100000)
```

R simulations use independent random streams from the browser implementation. Compare estimates against Monte Carlo uncertainty. Vary nuisance parameters, check clinical relevance and retain the inputs, seed and software versions. To reproduce the cross-checks, use Node.js 22 or later, R with `jsonlite`, and a new output directory.

```sh
node --test browser_modules/planner/tests/designs.test.mjs
Rscript --vanilla browser_modules/planner/native/test-designs.R design-checks
```

The checks compare boundaries with direct integration, simulate independent score increments, enumerate the adaptive example, and recompute clinic results from participant records. These software checks do not qualify a design for regulatory use.
