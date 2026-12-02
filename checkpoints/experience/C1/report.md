# C1 Interface v0 (EXPERIENCE, Vinamra)
Built on fixtures/fixture_run (also checked on fixture_escalated). Offline, fonts bundled (Bricolage Grotesque, JetBrains Mono, OFL). Backdrop texture generated with Canva and vendored in dashboard/img; grain generated locally.

Works: report card, filmstrip with v1/v2 drag split, scan-and-mark ring with measured ratio, typed trace with decision chips and four outcome stamps, injected tag, accepted/rolled-back/escalated states, keyboard stepping (arrows, space, Home/End, 1/2), Proof tab (scoreboard dev/test with counts, severity curve, arms bars, table view for each chart, hover tips), FIXTURE ribbon, empty and error states.
Not yet: record-mode polish (fixed stage exists, no scrollbars), validator pass on final CSS, real run.js test (waits for ENGINE M2).

Screenshots (1920x1080): page.png, step0.png, scan.png (mid-sweep after 1 line), healed.png, rollback.png, accept.png, end.png, proof.png
Reproduce: python scripts/dashboard_check.py . fixtures/fixture_run --proof fixtures/fixture_proof --screenshot checkpoints/experience/C1/page.png
