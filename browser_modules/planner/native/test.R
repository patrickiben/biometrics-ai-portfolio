# Run the actual CLI from a clean folder. Supply a new directory to retain all evidence.
options(warn = 2)
args <- commandArgs(trailingOnly = TRUE)
stopifnot(length(args) <= 1)
root <- if (length(args)) args[1] else tempfile("planner-tests-")
stopifnot(dir.create(root, mode = "0700", showWarnings = FALSE))
root <- normalizePath(root, mustWork = TRUE)
entry <- sub("^--file=", "", grep("^--file=", commandArgs(), value = TRUE))
source_path <- normalizePath(file.path(dirname(entry), "analysis.R"), mustWork = TRUE)
rscript <- normalizePath(file.path(R.home("bin"), if (.Platform$OS.type == "windows")
  "Rscript.exe" else "Rscript"), mustWork = TRUE)
script_hash <- unname(tools::md5sum(source_path))
script <- file.path(root, "analysis.R")
stopifnot(file.copy(source_path, script))
setwd(root)

near <- function(actual, expected) {
  stopifnot(isTRUE(all.equal(actual, expected, tolerance = 1e-12, check.attributes = FALSE)))
}
run <- function(name, method, rows, horizon = NULL, error = NULL, out = file.path(root, name)) {
  path <- file.path(root, paste0(name, ".csv"))
  if (!is.null(rows)) writeLines(rows, path, useBytes = TRUE)
  log <- file.path(root, paste0(name, ".log"))
  argv <- c("--vanilla", script, method, path, out, horizon)
  stopifnot(identical(script_hash, unname(tools::md5sum(script))), !file.exists(log))
  cat("Running", name, "\n")
  writeLines(c(rscript, argv, script_hash), paste0(log, ".args"))
  status <- system2(rscript, shQuote(argv), stdout = log, stderr = log)
  writeLines(as.character(status), paste0(log, ".status"))
  if (!is.null(error)) {
    stopifnot(status != 0, any(grepl(error, readLines(log), fixed = TRUE)))
    if (!identical(name, "collision")) stopifnot(!file.exists(out))
    return(invisible(NULL))
  }
  stopifnot(status == 0)
  files <- c("arm_summary.csv", "comparison.csv", "report.txt", if (method == "survival") "km.csv")
  stopifnot(setequal(list.files(out), files))
  report <- readLines(file.path(out, "report.txt"))
  stopifnot(paste("Input MD5", tools::md5sum(path)) %in% report,
            !any(grepl("private-id", report, fixed = TRUE)))
  read <- function(f) read.csv(file.path(out, f), stringsAsFactors = FALSE)
  arms <- read("arm_summary.csv")
  comparison <- read("comparison.csv")
  stopifnot(identical(arms$arm, c("A", "B")), all(arms$total == arms$observed + arms$missing),
            nrow(comparison) == 1, comparison$method == method)
  list(arms = arms, diff = comparison, km = if (method == "survival") read("km.csv"))
}

times <- c("id,arm,time,event", "a1,A,1,1", "a2,A,1,0", "a3,A,2,1", "a4,A,3,0",
           "a5,A,,", "b1,B,1,0", "b2,B,2,1", "b3,B,3,0", "b4,B,4,1")
s <- run("km at two", "survival", times, 2)
near(s$arms$estimate, c(37.5, 200/3))
near(s$diff$A_minus_B, -175/6)
near(s$arms$at_risk, c(2, 3))
near(s$arms$events_through_horizon, c(2, 1))
near(s$arms$missing, c(1, 0))
near(s$km$at_risk, c(4, 2, 1, 4, 3, 2, 1))
near(s$km$events, c(1, 1, 0, 0, 1, 0, 1))
near(s$km$censored, c(1, 0, 1, 1, 0, 1, 0))
near(s$km$estimate, c(75, 37.5, 37.5, 100, 200/3, 200/3, 0))
stopifnot(all(is.na(s$km$lower95[c(4, 7)])))
# Greenwood variance of log survival in A is 1/(4*3) + 1/(2*1).
width <- 1.959963984540054 * sqrt(7/12) / abs(log(3/8))
near(c(s$arms$lower95[1], s$arms$upper95[1]), 100 * (3/8)^exp(c(width, -width)))

near(run("before first", "survival", times, 0.5)$arms$estimate, c(100, 100))
near(run("last supported", "survival", times, 3)$arms$estimate, c(37.5, 200/3))
# A swapped event indicator would give a different result even with the same arm totals.
mutant <- run("event changed", "survival", sub("^a3,A,2,1$", "a3,A,2,0", times), 2)
near(mutant$arms$estimate, c(75, 200/3))
stopifnot(mutant$diff$A_minus_B > 0, s$diff$A_minus_B < 0)
distinct <- run("close times", "survival", sub("a2,A,1,0", "a2,A,1.000000000000001,0", times), 1)
stopifnot(distinct$km$time[2] > distinct$km$time[1])
near(distinct$km$at_risk[1:2], c(4, 3))

binary <- c("id,arm,value", "b1,B,0", "001,A,1", "1,A,1", "b2,B,0", "b3,B,", '"private-id,4","A",""')
b <- run("binary", "binary", binary)
near(b$arms$observed, c(2, 2))
near(b$arms$missing, c(1, 1))
near(b$arms$events, c(2, 0))
near(b$arms$estimate, c(100, 0))
near(b$arms$lower95, c(100*sqrt(.025), 0))
near(b$arms$upper95, c(100, 100*(1-sqrt(.025))))
near(c(b$diff$A_minus_B, b$diff$min_possible, b$diff$max_possible), c(100, 100/3, 100))
stopifnot(b$diff$unit == "percentage points")

# At 2/2 vs 0/2 the inner Wilson endpoints are 2/(2+z^2) and z^2/(2+z^2).
z <- 1.959963984540054
near(c(b$diff$lower95, b$diff$upper95), 100 * c(1 - sqrt(2) * z^2/(2 + z^2), 1))
binary_zero <- run("binary zero", "binary", c(binary[1], "a,A,0", "b,B,0", "c,B,0"))
near(c(binary_zero$diff$lower95, binary_zero$diff$upper95),
     100 * c(-z^2/(2 + z^2), z^2/(1 + z^2)))

swap <- function(rows) chartr("AB", "BA", rows)
mixed <- c(binary[1], "a,A,1", "b,A,1", "c,A,0", "d,A,", "e,B,0", "f,B,0", "g,B,1", "h,B,0")
mixed_result <- run("binary mixed", "binary", mixed)$diff
mixed_swap <- run("binary swapped", "binary", swap(mixed))$diff
# Independently invert score tests, evaluating the two binomial variances
# at opposite sides of the score regions rather than using Wilson formulas.
score_variance <- function(p, n, side) {
  eq <- function(q) n * (p - q)^2 - z^2 * q * (1 - q)
  root <- uniroot(eq, sort(c(p, side)), tol = 1e-15)$root
  root * (1 - root) / n
}
expected <- 100 * (5/12 + c(-1, 1) * z * sqrt(
  c(score_variance(2/3, 3, 0), score_variance(2/3, 3, 1)) +
  c(score_variance(1/4, 4, 1), score_variance(1/4, 4, 0))))
near(c(mixed_result$lower95, mixed_result$upper95), expected)
near(c(mixed_swap$lower95, mixed_swap$upper95), -rev(expected))

continuous <- c("id,arm,value", "a1,A,1", "b1,B,0", "b2,B,2", "a2,A,5", "b3,B,")
w <- run("continuous", "continuous", continuous)
near(w$arms$estimate, c(3, 1))
near(w$arms$sd, sqrt(c(8, 2)))
near(w$arms$missing, c(0, 1))
near(c(w$diff$A_minus_B, w$diff$se, w$diff$df), c(2, sqrt(5), 25/17))
near(stats::pt((c(w$diff$lower95, w$diff$upper95) - 2)/sqrt(5), df = 25/17), c(.025, .975))

rates <- c("id,arm,time,events", "a,A,0.5,0", "b,B,20,2", "c,B,30,0", "d,A,9.5,0", "e,A,,")
r <- run("rate", "rate", rates)
near(r$arms$person_years, c(10, 50))
near(r$arms$estimate, c(0, 4))
near(r$arms$missing, c(1, 0))
near(r$diff$A_minus_B, -4)
near(r$arms$lower95[1], 0)
near(r$arms$upper95[1], -10 * log(.025))
lo <- r$arms$lower95[2] / 2
hi <- r$arms$upper95[2] / 2
near(c(1 - exp(-lo)*(1 + lo), exp(-hi)*(1 + hi + hi^2/2)), c(.025, .025))
stopifnot(r$diff$unit == "events per 100 person-years")

# For zero A events among two total, (1-p)^2 = .025 at the upper limit.
upper_zero <- (1/sqrt(.025) - 1) * 50/10
near(c(r$diff$rate_ratio_A_over_B, r$diff$ratio_lower95, r$diff$ratio_upper95), c(0, 0, upper_zero))
control_zero <- run("zero B", "rate", swap(rates))$diff
near(control_zero$ratio_lower95, 1/upper_zero)
stopifnot(is.na(control_zero$rate_ratio_A_over_B), is.na(control_zero$ratio_upper95),
          grepl("Unbounded", control_zero$ratio_status))
empty <- run("both zero", "rate", sub("b,B,20,2", "b,B,20,0", rates))$diff
stopifnot(empty$A_minus_B == 0, is.na(empty$rate_ratio_A_over_B), is.na(empty$ratio_lower95),
          is.na(empty$ratio_upper95), grepl("undefined", empty$ratio_status))

# Three events in 10 person-years vs two in 50. Directly sum binomial tails.
positive <- sub("a,A,0.5,0", "a,A,0.5,3", rates, fixed = TRUE)
ratio <- run("rate mixed", "rate", positive)$diff
reciprocal <- run("rate swapped", "rate", swap(positive))$diff
near(ratio$rate_ratio_A_over_B, 7.5)
tail_mass <- function(irr, k) {
  p <- 10 * irr / (10 * irr + 50)
  sum(choose(5, k) * p^k * (1 - p)^(5 - k))
}
# Both tails include the observed count of three. Excluding it changes the upper endpoint.
near(c(tail_mass(ratio$ratio_lower95, 3:5), tail_mass(ratio$ratio_upper95, 0:3)), c(.025, .025))
stopifnot(tail_mass(ratio$ratio_upper95, 0:2) < .002)
near(c(reciprocal$rate_ratio_A_over_B, reciprocal$ratio_lower95, reciprocal$ratio_upper95),
     1/c(7.5, ratio$ratio_upper95, ratio$ratio_lower95))
doubled <- run("double B exposure", "rate", sub("c,B,30,0", "c,B,80,0", positive))$diff
near(c(doubled$rate_ratio_A_over_B, doubled$ratio_lower95, doubled$ratio_upper95),
     2*c(7.5, ratio$ratio_lower95, ratio$ratio_upper95))
run("unrepresentable ratio", "rate", c(rates[1], "a,A,1e-150,1", "b,B,1e200,1"),
    error = "Rate ratio outside numeric range")

run("extrapolation", "survival", times, 3.01, "within both arms")
run("no horizon", "survival", times, error = "Usage")
run("partial", "survival", c(times, "c,A,,0"), 2, "together")
run("miscoding", "survival", c(times, "c,A,1,2"), 2, "0 or 1")
run("duplicate", "binary", c(binary, "001,B,0"), error = "unique")
run("bad arm", "binary", c(binary, "c,C,1"), error = "both arms")
run("bad indicator", "binary", c(binary, "c,A,2"), error = "0 or 1")
run("truncated", "binary", c(binary, "c,A"), error = "field count")
run("shifted", "binary", sub("arm,value", "value,arm", binary), error = "ordered columns")
run("quoted", "binary", c(binary, '"c,A,1'), error = "field count")
run("unobserved arm", "binary", c(binary[1], "a,A,", "b,B,0"), error = "observed outcome")
run("nonfinite", "continuous", c(continuous, "z,A,NaN"), error = "must be numeric")
run("overflow", "continuous", c(continuous, "z,A,1e999"), error = "numeric range")
run("underflow", "continuous", c(continuous, "z,A,1e-999"), error = "numeric range")
run("constant", "continuous", c(binary[1], "a,A,0", "b,A,0", "c,B,2", "d,B,2"), error = "variation")
run("singleton", "continuous", continuous[-2], error = "two observations")
run("zero", "rate", c(rates, "z,B,0,2"), error = "positive")
run("fraction", "rate", c(rates, "z,A,1,1.5"), error = "nonnegative integers")
run("missing", "rate", NULL, error = "unavailable")
prior <- file.path(root, "rate", "arm_summary.csv")
before <- tools::md5sum(prior)
run("collision", "rate", rates, out = file.path(root, "rate"), error = "never replaced")
stopifnot(identical(before, tools::md5sum(prior)))
cat("All four native outcome routes and refusal controls passed.\n")
