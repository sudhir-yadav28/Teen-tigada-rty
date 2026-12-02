# Reshoot: short description

Reshoot is a harness around a video source. It assembles a short video, inspects its own footage with measured checks, decides per defect what to do (patch, accept, escalate, reroll), repairs only the broken scene, and verifies every repair before keeping it.

Track 03 (video generation). Team Teen Tigada: Avi Gupta, Vinamra Jan, Sudhir Yadav. `roadtoycmu`

Its sensors are plain maths: WCAG contrast on the clean plate, safe margins, dead and frozen frames, and caption pacing. A rule-based director chooses each repair, and a regression guard re-checks every scene and rolls back any repair that broke something else. We test the detectors on labelled, injected faults with a dev/test split by clip, and compare four arms on the same cached footage: ship it, always-on scrim, repairs without verification, and the full harness. Every number is generated from `runs/` and can be re-run.
