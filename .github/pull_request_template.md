### Checklist (the person opening the PR ticks these)
- [ ] I ran `bash scripts/open_pr.sh` (sync, ownership check, my role's tests, merge rehearsal: all passed)
- [ ] I touched only my own paths (the hooks said "ownership OK")
- [ ] Anything I produce for others still validates: `validate_run.py` / `validate_proof.py` / `dashboard_check.py` (whichever applies)
- [ ] No fixture or stub numbers under `runs/`, no secrets, no files over 50 MB
- [ ] I appended my milestone to `docs/status/<my role>.md`

### For the repo owner
Merge with **Create a merge commit** only (never squash, never rebase-merge). Do not delete the branch. Then: `bash scripts/sync.sh`, `bash scripts/integration_check.sh`, tag `integration-M<n>`.
