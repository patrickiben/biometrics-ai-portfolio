# Independent local workflows for the design-specific register calculations.
# Source this file in R. Inputs and returns stay in the calling session.

.design_number <- function(x, lo, hi, integer = FALSE) {
  stopifnot(is.numeric(x), length(x) == 1L, is.finite(x), x >= lo, x <= hi,
            !integer || x == floor(x))
  as.numeric(x)
}

# Keep a simulation reproducible without changing the caller's RNG stream.
.design_run <- function(seed, work) {
  .design_number(seed, 1, .Machine$integer.max, TRUE)
  had <- exists(".Random.seed", .GlobalEnv, inherits = FALSE)
  if (had) saved <- get(".Random.seed", .GlobalEnv)
  old <- RNGkind()
  on.exit({
    do.call(RNGkind, as.list(old))
    if (had) assign(".Random.seed", saved, .GlobalEnv)
    else if (exists(".Random.seed", .GlobalEnv, inherits = FALSE)) rm(".Random.seed", envir = .GlobalEnv)
  })
  set.seed(seed, kind = "Mersenne-Twister", normal.kind = "Inversion")
  force(work)
}

# One row per participant. The cluster code must identify one randomized unit.
# Return summaries only. No imputation or automatic exclusion.
cluster_trial <- function(data, endpoint) {
  stopifnot(is.data.frame(data), identical(names(data), c("id", "cluster", "arm", "value")),
            !anyNA(data), !anyDuplicated(data$id), is.numeric(data$value),
            all(is.finite(data$value)), all(abs(data$value) <= 1e10),
            setequal(data$arm, c("A", "B")), length(endpoint) == 1L,
            endpoint %in% c("continuous", "binary"))
  for (field in c("id", "cluster", "arm")) {
    stopifnot(is.character(data[[field]]), all(nzchar(trimws(data[[field]]))),
              all(data[[field]] == trimws(data[[field]])))
  }
  if (endpoint == "binary") {
    stopifnot(all(data$value %in% 0:1))
    data$value <- data$value * 100
  }
  stopifnot(!anyDuplicated(unique(data[c("cluster", "arm")])$cluster))
  average <- function(arm) {
    d <- data[data$arm == arm, ]
    x <- vapply(split(d$value, d$cluster), mean, 0)
    stopifnot(length(x) >= 2L)
    unname(x)
  }
  A <- average("A")
  B <- average("B")
  fit <- t.test(A, B, paired = FALSE, var.equal = FALSE)
  data.frame(clustersA = length(A), clustersB = length(B),
             meanA = mean(A), meanB = mean(B), difference = mean(A) - mean(B),
             se = unname(fit$stderr), df = unname(fit$parameter),
             lower = fit$conf.int[1L], upper = fit$conf.int[2L], p = fit$p.value,
             unit = if (endpoint == "binary") "percentage points" else "outcome units")
}

# Marginal SD is 50 for worst-case binary outcomes in percentage points.
# A grid is useful when both the ICC and recruitment pattern are uncertain.
cluster_precision <- function(sizes, icc, half_width, sd) {
  stopifnot(is.numeric(sizes), length(sizes) %in% 1:100, all(is.finite(sizes)),
            all(sizes >= 1 & sizes <= 1e6 & sizes == floor(sizes)),
            is.numeric(icc), length(icc) >= 1L, length(icc) <= 100L)
  .design_number(sd, 1e-8, 1e8)
  .design_number(half_width, 1e-8, 1e8)
  k <- seq_len(floor(10000 / length(sizes))) * length(sizes)
  k <- k[k >= 2]
  critical <- qt(.975, 2 * k - 2)
  do.call(rbind, lapply(icc, function(rho) {
    .design_number(rho, 0, 1)
    variance <- mean(sd^2 * (1 + (sizes - 1) * rho) / sizes)
    width <- critical * sqrt(2 * variance / k)
    at <- which(width <= half_width)[1L]
    if (is.na(at)) stop("No qualifying profile up to 10000 clusters per arm")
    data.frame(icc = rho, clusters = k[at], participants = k[at] / length(sizes) * sum(sizes),
               halfWidth = width[at], designEffect = variance * mean(sizes) / sd^2)
  }))
}

# Canonical independent-increment simulation. Supply cumulative information
# fractions, positive-effect final drift and upper limits from a frozen design.
sequential_oc <- function(times, upper, drift, lower = rep(-Inf, length(times) - 1L),
                          reps = 50000, seed = 617) {
  .design_number(reps, 1000, 1e6, TRUE)
  .design_number(drift, -10, 10)
  stopifnot(is.numeric(times), length(times) %in% 2:6, all(is.finite(times)),
            tail(times, 1) == 1, all(diff(c(0, times)) >= .1 - 1e-14),
            is.numeric(upper), length(upper) == length(times), all(is.finite(upper)),
            is.numeric(lower), length(lower) == length(times) - 1, all(lower < head(upper, -1)))
  .design_run(seed, {
    alive <- rep(TRUE, reps)
    score <- numeric(reps)
    incr <- diff(c(0, times))
    looks <- data.frame(time = times, reach = 0, efficacy = 0, futility = 0)
    for (i in seq_along(times)) {
      score <- score + rnorm(reps, drift * incr[i], sqrt(incr[i]))
      z <- score / sqrt(times[i])
      win <- alive & z >= upper[i]
      lose <- if (i < length(times)) alive & z <= lower[i] else rep(FALSE, reps)
      looks$reach[i] <- mean(alive)
      looks$efficacy[i] <- mean(win)
      looks$futility[i] <- mean(lose)
      alive <- alive & !win & !lose
    }
    rate <- sum(looks$efficacy)
    list(looks = looks, reject = rate, mcse = sqrt(rate * (1 - rate) / reps),
         meanInformation = sum(looks$reach * incr), reps = reps, seed = seed)
  })
}

.adaptive_inputs <- function(n, m, threshold, alpha) {
  .design_number(n, 2, 100, TRUE)
  .design_number(m, 6, 198, TRUE)
  stopifnot(m %% 6 == 0)
  .design_number(threshold, .001, 1)
  .design_number(alpha, .005, .1)
}

.second_A <- function(a, b, n, m, threshold) {
  ifelse(abs(a - b) / n < threshold, m / 2, ifelse(a > b, 2 * m / 3, m / 3))
}

# Separate stage counts. Each row records nA, eventsA, nB, eventsB.
adaptive_test <- function(counts, second_total, threshold, alpha = .025) {
  stopifnot(is.data.frame(counts), identical(names(counts), c("nA","eventsA","nB","eventsB")),
            nrow(counts) %in% 1:2, all(vapply(counts, is.numeric, TRUE)),
            all(is.finite(as.matrix(counts))), all(counts == floor(counts)), all(counts >= 0),
            all(counts$eventsA <= counts$nA), all(counts$eventsB <= counts$nB))
  n <- counts$nA[1]
  stopifnot(n == counts$nB[1])
  .adaptive_inputs(n, second_total, threshold, alpha)
  k <- .second_A(counts$eventsA[1], counts$eventsB[1], n, second_total, threshold)
  result <- list(secondA = k, secondB = second_total - k)
  if (nrow(counts) == 1) return(result)
  stopifnot(counts$nA[2] == k, counts$nB[2] == second_total - k)
  ps <- vapply(seq_len(2), function(i) {
    row <- counts[i, ]
    tab <- with(row, rbind(c(eventsA, nA - eventsA), c(eventsB, nB - eventsB)))
    fisher.test(tab, alternative = "greater")$p.value
  }, 0)
  p <- pchisq(-2 * sum(log(ps)), 4, lower.tail = FALSE)
  c(result, list(stageP = ps, combinedP = p, reject = p <= alpha))
}

# One scenario at a time, including equal-rate and reverse-effect scenarios.
adaptive_oc <- function(n, m, threshold, rateA, rateB, alpha = .025, reps = 50000, seed = 617) {
  .adaptive_inputs(n, m, threshold, alpha)
  .design_number(rateA, 0, 1)
  .design_number(rateB, 0, 1)
  .design_number(reps, 1000, 1e6, TRUE)
  .design_run(seed, {
    a <- rbinom(reps, n, rateA)
    b <- rbinom(reps, n, rateB)
    k <- .second_A(a, b, n, m, threshold)
    x <- rbinom(reps, k, rateA)
    y <- rbinom(reps, m - k, rateB)
    stage_logp <- function(success, other, nA, nB) {
      phyper(success - 1, nA, nB, success + other, lower.tail = FALSE, log.p = TRUE)
    }
    s <- stage_logp(a, b, n, n) + stage_logp(x, y, k, m - k)
    p <- pchisq(-2 * s, 4, lower.tail = FALSE)
    rate <- mean(p <= alpha)
    data.frame(reject = rate, mcse = sqrt(rate * (1 - rate) / reps), meanA = mean(n + k),
               favorA = mean(k > m / 2), favorB = mean(k < m / 2), reps = reps, seed = seed)
  })
}
