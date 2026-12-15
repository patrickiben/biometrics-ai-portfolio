# The installer and Shinylive resolve dependencies in separate R sessions.
# Use the same repository as the passing Pages build in both sessions.
# Both CI jobs use Ubuntu 24.04 and R 4.6.0. Keep local repositories intact.
if (identical(Sys.getenv("GITHUB_ACTIONS"), "true")) {
  options(repos = c(CRAN = "https://packagemanager.posit.co/cran/__linux__/noble/2026-11-10"))
}
