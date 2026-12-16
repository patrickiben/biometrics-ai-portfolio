# Run from the repository root with one fresh evidence folder.
options(warn = 2)
args <- commandArgs(trailingOnly = TRUE)
stopifnot(length(args) == 1, dir.create(args[1], mode = "0700", showWarnings = FALSE))
dir <- normalizePath(args[1], mustWork = TRUE)
native <- normalizePath("browser_modules/planner/native/designs.R", mustWork = TRUE)
producer <- normalizePath("browser_modules/planner/tests/design-results.mjs", mustWork = TRUE)
node <- Sys.which("node")
stopifnot(nzchar(node))
source(native)
json <- file.path(dir, "actual.json")
stopifnot(system2(node, shQuote(producer), stdout = json) == 0)
actual <- jsonlite::read_json(json, simplifyVector = TRUE)
near <- function(x, y, tol = 1e-9) {
  stopifnot(length(x) == length(y), all(is.finite(x)), all(is.finite(y)), all(abs(x - y) < tol))
}
fails <- function(x) stopifnot(inherits(try(force(x), silent = TRUE), "try-error"))
near(actual$t[, 2], qt(.975, actual$t[, 1]), 2e-9)
near(actual$normal[, 2] / pnorm(actual$normal[, 1], lower.tail = FALSE), rep(1, 101), 2e-12)

# Direct bivariate integration. At look two condition on the first Z value.
for (i in seq_len(nrow(actual$two))) {
  first <- actual$two$input$looks[[i]][1] / 100
  b <- actual$two$result$bounds[[i]]
  alpha1 <- if (actual$two$input$spending[i] == "obf")
    2 * pnorm(qnorm(.025/2) / sqrt(first)) else .025 * log(1 + (exp(1) - 1) * first)
  near(pnorm(-b[1])/alpha1, 1)
  cross <- function(d) {
    mean1 <- sqrt(first) * d
    pnorm(mean1 - b[1]) + integrate(function(z) {
      dnorm(z, mean1) * pnorm((z * sqrt(first) + (1 - first) * d - b[2]) / sqrt(1 - first))
    }, -Inf, b[1], rel.tol = 1e-11, abs.tol = 1e-13)$value
  }
  near(cross(0), .025)
  near(cross(.4 / sqrt(2 / 100)), actual$two$result$altOC$power[i])
  # Using nominal alpha at both looks over-spends the overall alpha.
  b[] <- qnorm(.975)
  stopifnot(cross(0) > .025)
  fails(near(cross(0), .025))
}

# Validate actual three-look survival boundaries with independent increments.
m <- actual$monitor
near(m$times, c(.3,.6,1))
near(m$drift, log(4/3) * 10)
set.seed(29)
before <- .Random.seed
sim <- lapply(c(0, log(4/3) * 10), function(mu)
  sequential_oc(c(.3,.6,1), m$bounds, mu, c(-.5,0), 250000, 412))
stopifnot(identical(before, .Random.seed))
for (i in 1:2) {
  target <- list(m$nullOC, m$altOC)[[i]]
  near(sim[[i]]$reject, target$power, .005)
  near(sim[[i]]$meanInformation, target$expected, .005)
  near(sim[[i]]$looks$reach, target$looks$reach, .005)
  near(sim[[i]]$looks$efficacy, target$looks$reject, .005)
  near(sim[[i]]$looks$futility, target$looks$futile, .005)
}
fails(sequential_oc(c(.3,.2,1), m$bounds, 0))
fails(sequential_oc(c(.3,.6,1), m$bounds, 0, c(4,4)))

# Independent cluster-level route from individual participant records.
n <- c(10,20,30,10,20,10,30,20)
events <- c(8,10,18,7,8,6,15,6)
d <- data.frame(id = paste0("P",seq_len(sum(n))), cluster = rep(LETTERS[1:8], n),
                arm = rep(rep(c("A","B"), each = 4), n),
                value = unlist(Map(function(m, x) as.integer(seq_len(m) <= x), n, events)))
fit <- cluster_trial(d, "binary")
near(fit$difference, 20)
near(fit$se, sqrt(250/3))
near(fit$df, 6)
for (key in c("lower","upper","se","df")) near(fit[[key]], actual$clinic$stats[[key]])
near(fit$difference, actual$clinic$stats$diff)
near(cluster_trial(d, "continuous")$difference, .2)
fails(near(fit$difference, 100 * (43/70 - 35/80)))
bad <- d
bad$arm[1] <- "B"
fails(cluster_trial(bad, "binary"))
fails(cluster_trial(rbind(d,d[1,]), "binary"))
sizes <- cluster_precision(c(10,20,30), c(.05,.12), 8, 50)
near(sizes$clusters, actual$clinic$scenarios$k)
near(sizes$halfWidth, actual$clinic$scenarios$halfWidth)
near(sizes$designEffect, actual$clinic$scenarios$de)
fails(cluster_precision(0, .1, 8, 50))

# Exact two-cohort conditional tests and enumeration of every possible outcome.
counts <- data.frame(nA = c(20,40), eventsA = c(11,21), nB = c(20,20), eventsB = c(6,7))
obs <- adaptive_test(counts, 60, .15)
near(obs$stageP, c(actual$response$result$p1,actual$response$result$p2))
near(obs$combinedP, actual$response$result$p)
stopifnot(!obs$reject, adaptive_test(counts[1,], 60, .15)$secondA == 40)
bad <- counts
bad$nA[2] <- 30
fails(adaptive_test(bad, 60, .15))
enumerate <- function(pA,pB) {
  grid <- function(nA,nB) {
    g <- expand.grid(a = 0:nA, b = 0:nB)
    g$w <- dbinom(g$a, nA, pA) * dbinom(g$b, nB, pB)
    g$p <- phyper(g$a - 1, g$a + g$b, nA + nB - g$a - g$b, nA, lower.tail = FALSE)
    near(sum(g$w),1)
    g
  }
  g <- grid(20,20)
  k <- ifelse(g$a >= g$b + 3,40,ifelse(g$b >= g$a + 3,20,30))
  prob <- 0
  for (size in c(20,30,40)) {
    first <- g[k == size, ]
    second <- grid(size, 60 - size)
    products <- outer(first$p,second$p)
    pass <- -2 * log(products) >= qchisq(.975,4)
    prob <- prob + sum(pass * outer(first$w,second$w))
  }
  c(rate = prob, meanA = 20 + sum(k * g$w), favorA = sum(g$w[k == 40]), favorB = sum(g$w[k == 20]))
}
exact <- rbind(enumerate(.3,.3), enumerate(.55,.3))
for (i in 1:2) {
  browser <- list(actual$response$nullOC, actual$response$altOC)[[i]]
  r <- adaptive_oc(20,60,.15,c(.3,.55)[i],.3,reps = 100000)
  near(browser$rate, exact[i,"rate"], 5 * sqrt(exact[i,"rate"] * (1-exact[i,"rate"]) / 20000))
  near(r$reject, exact[i,"rate"], 5 * r$mcse)
  near(browser$meanA,exact[i,"meanA"],.25)
  near(c(browser$favorA,browser$favorB),exact[i,3:4],.018)
}
stopifnot(exact[1,"rate"] <= .025)
saveRDS(list(sim = sim, data = d, fit = fit, sizes = sizes, counts = counts, observed = obs,
             exact = exact, session = sessionInfo()), file.path(dir, "checks.rds"))
print(exact)
print(fit)
print(sizes)
cat("PASS sequential integration and simulation, cluster summaries and adaptive enumeration\n")
