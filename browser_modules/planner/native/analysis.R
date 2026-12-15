#!/usr/bin/env Rscript
# One prespecified endpoint from an analysis-ready, two-arm participant file.
options(warn = 2, stringsAsFactors = FALSE, digits = 17)
fail <- function(...) stop(..., call. = FALSE)
schemas <- list(binary = "id,arm,value", continuous = "id,arm,value",
                rate = "id,arm,time,events", survival = "id,arm,time,event")
args <- commandArgs(trailingOnly = TRUE)
if (length(args) < 3 || !args[1] %in% names(schemas) ||
    length(args) != 3 + (args[1] == "survival")) {
  fail("Usage: Rscript --vanilla analysis.R binary|continuous|rate|survival input.csv new_directory [horizon for survival only]")
}
method <- args[1]
input <- args[2]
destination <- args[3]
if (file.exists(destination)) fail("Choose a new output directory. Existing results are never replaced.")
if (!dir.exists(dirname(destination))) fail("The output parent directory must exist.")
if (!file.exists(input) || dir.exists(input)) fail("Input CSV unavailable.")

# Keep IDs as text. Restrict CSV to one record per line and whole-field quoting.
read_study <- function(path, schema) {
  size <- file.size(path)
  if (!is.finite(size) || size == 0 || size >= 2^31) fail("Expected a nonempty CSV smaller than 2 GiB.")
  bytes <- readBin(path, "raw", n = size)
  if (length(bytes) != size || any(bytes == as.raw(0))) fail("Incomplete file or embedded null byte.")
  text <- rawToChar(bytes)
  if (!validUTF8(text)) fail("Use UTF-8 CSV.")
  Encoding(text) <- "UTF-8"
  lines <- strsplit(sub("^\ufeff", "", text), "\r?\n", perl = TRUE)[[1]]
  field <- '("[^"\r\n]*"|[^",\r\n]*)'
  columns <- strsplit(schema, ",", fixed = TRUE)[[1]]
  pattern <- paste0("^", field, "(,", field, "){", length(columns) - 1, "}$")
  if (length(lines) < 2 || !all(grepl(pattern, lines, perl = TRUE)))
    fail("Use one row per participant with the exact field count and standard quoting.")
  data <- read.csv(text = lines, colClasses = "character", row.names = NULL,
                   na.strings = character(), check.names = FALSE, fill = FALSE,
                   blank.lines.skip = FALSE, strip.white = FALSE)
  if (!identical(names(data), columns) || nrow(data) != length(lines) - 1)
    fail("Expected ordered columns ", schema, " and one record per line.")
  if (any(!nzchar(data$id)) || any(trimws(data$id, whitespace = "[\\h\\v]") != data$id) ||
      anyDuplicated(data$id))
    fail("IDs must be unique, nonempty and free of leading or trailing whitespace.")
  if (!setequal(data$arm, c("A", "B"))) fail("Provide both arms A and B only.")
  data
}

number <- function(x, label) {
  if (any(!grepl("^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)([eE][+-]?[0-9]+)?$", x)))
    fail(label, " must be numeric.")
  y <- as.numeric(x)
  if (any(!is.finite(y) | (y == 0 & grepl("[1-9]", sub("[eE].*", "", x)))))
    fail(label, " outside numeric range.")
  y
}

input_md5 <- unname(tools::md5sum(input))
d <- read_study(input, schemas[[method]])
if (is.na(input_md5) || !identical(input_md5, unname(tools::md5sum(input))))
  fail("Input changed during reading.")
observed <- nzchar(d[[3]])
if (ncol(d) == 4 && any(observed != nzchar(d[[4]])))
  fail("Supply time and event data together, or leave both empty.")
if (!setequal(d$arm[observed], c("A", "B"))) fail("Each arm needs an observed outcome.")
arms <- c("A", "B")
summary_table <- data.frame(arm = arms, total = as.integer(table(d$arm)[arms]))
d <- d[observed, , drop = FALSE]
summary_table$observed <- as.integer(table(d$arm)[arms])
summary_table$missing <- summary_table$total - summary_table$observed

if (method %in% c("binary", "survival") && any(!d[[ncol(d)]] %in% c("0", "1")))
  fail("The indicator must be 0 or 1.")
if (method == "rate" && any(!grepl("^[0-9]+$", d$events)))
  fail("Event counts must be nonnegative integers.")
for (column in names(d)[-(1:2)]) d[[column]] <- number(d[[column]], column)
if ("time" %in% names(d) && any(d$time <= 0)) fail("Time must be positive.")
by_arm <- function(x, fun) vapply(arms, function(a) fun(x[d$arm == a]), numeric(1), USE.NAMES = FALSE)

# Newcombe hybrid score for p_A - p_B. Use uncorrected Wilson limits for the
# two observed risks, independently of the Clopper-Pearson arm summaries.
newcombe95 <- function(events, n) {
  p <- events / n
  z <- stats::qnorm(0.975)
  center <- (events + z^2 / 2) / (n + z^2)
  radius <- z * sqrt(events * (1 - p) + z^2 / 4) / (n + z^2)
  lower <- ifelse(events == 0, 0, center - radius)
  upper <- ifelse(events == n, 1, center + radius)
  left <- sqrt((p[1] - lower[1])^2 + (upper[2] - p[2])^2)
  right <- sqrt((upper[1] - p[1])^2 + (p[2] - lower[2])^2)
  100 * (p[1] - p[2] + c(-left, right))
}

# Given the total count, the odds for an event to come from A are
# (rate_A / rate_B) * (years_A / years_B). Invert each binomial tail.
rate_ratio95 <- function(count, years) {
  a <- count[1]
  b <- count[2]
  if (a == 0 && b == 0)
    return(data.frame(rate_ratio_A_over_B = NA_real_, ratio_lower95 = NA_real_,
      ratio_upper95 = NA_real_, ratio_status = "Both counts zero. Ratio undefined. No conditional information."))
  # Compute the complementary probability directly to preserve small tails.
  ratio <- function(x, y) {
    value <- exp(log(x) - log(y) + log(years[2]) - log(years[1]))
    if (!is.finite(value) || value <= 0) fail("Rate ratio outside numeric range.")
    value
  }
  estimate <- if (b == 0) NA_real_ else if (a == 0) 0 else ratio(a, b)
  lower <- if (a == 0) 0 else ratio(stats::qbeta(.025, a, b + 1), stats::qbeta(.975, b + 1, a))
  upper <- if (b == 0) NA_real_ else ratio(stats::qbeta(.975, a + 1, b), stats::qbeta(.025, b, a + 1))
  status <- if (b == 0) "Zero B rate. No finite estimate. Unbounded upper limit." else
    if (a == 0) "Zero A rate. Estimate and lower limit are zero." else "Finite estimate and limits."
  data.frame(rate_ratio_A_over_B = estimate, ratio_lower95 = lower, ratio_upper95 = upper,
             ratio_status = status)
}

unit <- "percentage points"
km <- NULL
if (method == "binary") {
  summary_table$events <- by_arm(d$value, sum)
  event_n <- summary_table$events
  observed_n <- summary_table$observed
  summary_table$estimate <- 100 * event_n / observed_n
  ci <- vapply(1:2, function(i) stats::binom.test(event_n[i], observed_n[i])$conf.int, numeric(2))
  summary_table$lower95 <- 100 * ci[1, ]
  summary_table$upper95 <- 100 * ci[2, ]
  summary_table$min_percent <- 100 * event_n / summary_table$total
  summary_table$max_percent <- 100 * (event_n + summary_table$missing) / summary_table$total
  description <- c("Observed event percentages with 95% Clopper-Pearson intervals by arm.",
    "Assumes independent Bernoulli outcomes with a common probability in each arm.",
    "A minus B in percentage points has a two-sided 95% Newcombe hybrid score interval.",
    "It combines Wilson limits without continuity correction and uses observed outcomes only.",
    "Min/max use all records, assigning every missing outcome 0 or 1. These are sensitivity bounds.")
} else if (method == "continuous") {
  if (any(summary_table$observed < 2)) fail("Continuous outcomes need at least two observations per arm.")
  unit <- "outcome units"
  summary_table$estimate <- by_arm(d$value, mean)
  summary_table$sd <- by_arm(d$value, stats::sd)
  if (any(!is.finite(summary_table$sd)) || all(summary_table$sd == 0))
    fail("Welch interval requires finite standard deviations with variation in at least one arm.")
  test <- stats::t.test(d$value[d$arm == "A"], d$value[d$arm == "B"], var.equal = FALSE)
  description <- c("Observed means and sample SDs. Approximate 95% Welch interval for the difference.",
    "Check independent sampling, distributional shape, outliers and sample size before interpretation.")
} else if (method == "rate") {
  unit <- "events per 100 person-years"
  summary_table$events <- by_arm(d$events, sum)
  summary_table$person_years <- by_arm(d$time, sum)
  count <- summary_table$events
  years <- summary_table$person_years
  if (any(count >= 2^53)) fail("Event count outside exact integer range.")
  summary_table$estimate <- 100 * count / years
  # Invert the Poisson tails directly. No test against an arbitrary null rate.
  summary_table$lower95 <- 100 * ifelse(count == 0, 0, stats::qgamma(0.025, pmax(count, 1))) / years
  summary_table$upper95 <- 100 * stats::qgamma(0.975, count + 1) / years
  description <- c("Events per 100 person-years with exact 95% Poisson intervals by arm.",
    "Assumes independent Poisson counts proportional to fixed exposure within arm. Check for overdispersion.",
    "The unitless rate ratio A/B uses a two-sided 95% exact interval conditional on total events.",
    "See ratio_status for unavailable or unbounded values (NA). The rate difference has no interval.")
} else {
  if (!requireNamespace("survival", quietly = TRUE)) fail("Install the R survival package.")
  horizon <- number(args[4], "Horizon")
  if (horizon <= 0 || any(by_arm(d$time, max) < horizon))
    fail("Choose a positive horizon within both arms' observed follow-up.")
  curve <- function(a) {
    part <- d[d$arm == a, ]
    fit <- survival::survfit(survival::Surv(time, event) ~ 1, data = part,
                             timefix = FALSE, conf.type = "log-log")
    boundary <- fit$surv == 0 | fit$surv == 1
    fit$lower[boundary] <- fit$upper[boundary] <- NA_real_
    data.frame(arm = a, time = fit$time, at_risk = fit$n.risk, events = fit$n.event,
               censored = fit$n.censor, estimate = 100 * fit$surv,
               lower95 = 100 * fit$lower, upper95 = 100 * fit$upper)
  }
  km <- rbind(curve("A"), curve("B"))
  summary_table$horizon <- horizon
  summary_table$at_risk <- by_arm(d$time, function(t) sum(t >= horizon))
  summary_table$events_through_horizon <- by_arm(d$event * (d$time <= horizon), sum)
  for (field in c("estimate", "lower95", "upper95")) {
    summary_table[[field]] <- vapply(arms, function(a) {
      step <- km[[field]][km$arm == a & km$time <= horizon]
      if (length(step)) tail(step, 1) else if (field == "estimate") 100 else NA_real_
    }, numeric(1))
  }
  description <- c(paste("Kaplan-Meier event-free percentage at time", horizon, "in the input time unit."),
    "All enter at zero. Independent right censoring. No competing risks or delayed entry.",
    "Risk sets precede tied events, then censoring. Exact numeric ties only.",
    "Pointwise 95% log-log intervals by arm are unavailable at 0% and 100% (NA).",
    paste("R survival version", utils::packageVersion("survival")))
}

contrast <- data.frame(method = method, A_minus_B = summary_table$estimate[1] - summary_table$estimate[2], unit = unit)
if (method == "continuous") {
  contrast$se <- test$stderr
  contrast$df <- test$parameter[[1]]
  contrast$lower95 <- test$conf.int[1]
  contrast$upper95 <- test$conf.int[2]
} else if (method == "binary") {
  contrast$min_possible <- summary_table$min_percent[1] - summary_table$max_percent[2]
  contrast$max_possible <- summary_table$max_percent[1] - summary_table$min_percent[2]
  limits <- newcombe95(event_n, observed_n)
  contrast$lower95 <- limits[1]
  contrast$upper95 <- limits[2]
} else if (method == "rate") {
  contrast <- cbind(contrast, rate_ratio95(count, years))
} else {
  description <- c(description, "Arm intervals quantify uncertainty within arms only. No contrast interval is computed.")
}
validate_results <- function(tbl) {
  for (field in names(tbl)) {
    values <- tbl[[field]]
    if (!is.numeric(values)) next
    expected_na <- FALSE
    if (method == "survival" && field %in% c("lower95", "upper95"))
      expected_na <- tbl$estimate %in% c(0, 100)
    if (method == "rate" && field %in% c("rate_ratio_A_over_B", "ratio_upper95"))
      expected_na <- count[2] == 0
    if (method == "rate" && field == "ratio_lower95") expected_na <- all(count == 0)
    if (any(is.infinite(values) | is.nan(values) | is.na(values) != expected_na))
      fail("Cannot estimate ", field, " at this numeric scale.")
  }
}
validate_results(summary_table)
validate_results(contrast)
if (!is.null(km)) validate_results(km)

report <- c("Two independent arms, one outcome. Unadjusted, observed cases only.",
  "Missing records are counted separately. No imputation. Check selection bias and the prespecified analysis set.",
  "No adjustment for confounding, clustering, repeated measurements, multiplicity or interim looks.",
  "No decision rule or regulatory conclusion. Review against the protocol and statistical analysis plan.",
  description, "", capture.output(print(summary_table, row.names = FALSE)),
  "", capture.output(print(contrast, row.names = FALSE)), "",
  paste("Input MD5", input_md5), R.version.string)

# Preserve distinct nearby follow-up times through CSV round trips.
export_table <- function(tbl, filename) {
  numeric_columns <- vapply(tbl, is.numeric, logical(1))
  tbl[numeric_columns] <- lapply(tbl[numeric_columns], function(x) sprintf("%.17g", x))
  write.table(tbl, file.path(destination, filename), sep = ",", row.names = FALSE,
              quote = which(!numeric_columns), qmethod = "double")
}
if (!dir.create(destination, mode = "0700", showWarnings = FALSE)) fail("Cannot create fresh output directory.")
export_table(summary_table, "arm_summary.csv")
export_table(contrast, "comparison.csv")
if (!is.null(km)) export_table(km, "km.csv")
writeLines(report, file.path(destination, "report.txt"))
cat("Wrote arm summaries, comparison and report", if (!is.null(km)) "plus KM table" else "", "\n")
