# #75 — same-test red/green proof (never merge)

Exact master 95f4c6e985ffad85c0376ed48be6d479f7ceff0b and candidate c6f3f2c8b56932943d08fb4786fc8e84888b65e0. Separate installs, Node fixed by runtime contract. Copy only new focused test file to control; require original test failure, assertions on batch limit and fractional rounding. Run the same tests and existing carry/draft tests on the candidate. No production changes, no baseline writes. The ordinary full PR CI is still required; a focused proof is not a simulation balance verdict.
