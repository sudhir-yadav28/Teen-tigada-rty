window.RESHOOT_PROOF = {
  "schema_version": 1,
  "fixture": true,
  "generated_at": "2000-01-01T00:00:00Z",
  "thresholds_frozen": true,
  "source": {
    "engine": "stub",
    "n_clips": {
      "dev": 8,
      "test": 8
    },
    "config_hash": "fixture",
    "seed": 0,
    "machine": "FIXTURE (fake numbers)",
    "inject_manifest": "fixtures/fixture_proof/labels.json"
  },
  "detectors": [
    {
      "detector": "LOW_CONTRAST",
      "split": "dev",
      "n_pos": 12,
      "n_neg": 30,
      "tp": 11,
      "fp": 1,
      "fn": 1,
      "tn": 29,
      "precision": 0.9166666666666666,
      "recall": 0.9166666666666666,
      "false_alarm_rate": 0.03333333333333333
    },
    {
      "detector": "LOW_CONTRAST",
      "split": "test",
      "n_pos": 12,
      "n_neg": 30,
      "tp": 10,
      "fp": 2,
      "fn": 2,
      "tn": 28,
      "precision": 0.8333333333333334,
      "recall": 0.8333333333333334,
      "false_alarm_rate": 0.06666666666666667
    },
    {
      "detector": "MARGIN_CLIP",
      "split": "dev",
      "n_pos": 10,
      "n_neg": 30,
      "tp": 9,
      "fp": 0,
      "fn": 1,
      "tn": 30,
      "precision": 1.0,
      "recall": 0.9,
      "false_alarm_rate": 0.0
    },
    {
      "detector": "MARGIN_CLIP",
      "split": "test",
      "n_pos": 10,
      "n_neg": 30,
      "tp": 8,
      "fp": 1,
      "fn": 2,
      "tn": 29,
      "precision": 0.8888888888888888,
      "recall": 0.8,
      "false_alarm_rate": 0.03333333333333333
    },
    {
      "detector": "DEAD_FRAME",
      "split": "dev",
      "n_pos": 6,
      "n_neg": 34,
      "tp": 6,
      "fp": 0,
      "fn": 0,
      "tn": 34,
      "precision": 1.0,
      "recall": 1.0,
      "false_alarm_rate": 0.0
    },
    {
      "detector": "DEAD_FRAME",
      "split": "test",
      "n_pos": 6,
      "n_neg": 34,
      "tp": 6,
      "fp": 0,
      "fn": 0,
      "tn": 34,
      "precision": 1.0,
      "recall": 1.0,
      "false_alarm_rate": 0.0
    },
    {
      "detector": "TEXT_TOO_LONG",
      "split": "dev",
      "n_pos": 8,
      "n_neg": 32,
      "tp": 7,
      "fp": 2,
      "fn": 1,
      "tn": 30,
      "precision": 0.7777777777777778,
      "recall": 0.875,
      "false_alarm_rate": 0.0625
    },
    {
      "detector": "TEXT_TOO_LONG",
      "split": "test",
      "n_pos": 8,
      "n_neg": 32,
      "tp": 6,
      "fp": 1,
      "fn": 2,
      "tn": 31,
      "precision": 0.8571428571428571,
      "recall": 0.75,
      "false_alarm_rate": 0.03125
    }
  ],
  "severity": [
    {
      "detector": "LOW_CONTRAST",
      "severity": 1,
      "n": 8,
      "caught": 4,
      "share_caught": 0.5
    },
    {
      "detector": "LOW_CONTRAST",
      "severity": 2,
      "n": 8,
      "caught": 7,
      "share_caught": 0.875
    },
    {
      "detector": "LOW_CONTRAST",
      "severity": 3,
      "n": 8,
      "caught": 8,
      "share_caught": 1.0
    },
    {
      "detector": "MARGIN_CLIP",
      "severity": 1,
      "n": 8,
      "caught": 5,
      "share_caught": 0.625
    },
    {
      "detector": "MARGIN_CLIP",
      "severity": 2,
      "n": 8,
      "caught": 7,
      "share_caught": 0.875
    },
    {
      "detector": "MARGIN_CLIP",
      "severity": 3,
      "n": 8,
      "caught": 8,
      "share_caught": 1.0
    },
    {
      "detector": "DEAD_FRAME",
      "severity": 1,
      "n": 8,
      "caught": 8,
      "share_caught": 1.0
    },
    {
      "detector": "DEAD_FRAME",
      "severity": 2,
      "n": 8,
      "caught": 8,
      "share_caught": 1.0
    },
    {
      "detector": "DEAD_FRAME",
      "severity": 3,
      "n": 8,
      "caught": 8,
      "share_caught": 1.0
    },
    {
      "detector": "TEXT_TOO_LONG",
      "severity": 1,
      "n": 8,
      "caught": 3,
      "share_caught": 0.375
    },
    {
      "detector": "TEXT_TOO_LONG",
      "severity": 2,
      "n": 8,
      "caught": 6,
      "share_caught": 0.75
    },
    {
      "detector": "TEXT_TOO_LONG",
      "severity": 3,
      "n": 8,
      "caught": 8,
      "share_caught": 1.0
    }
  ],
  "arms": [
    {
      "arm": "A",
      "label": "Ship it (no checks)",
      "mode": "ship_unchecked",
      "ablate": [],
      "n_runs": 12,
      "defects_injected": 24,
      "accepted_defects": 0,
      "wrongly_changed": 0,
      "repairs_attempted": 0,
      "repairs_committed": 0,
      "repairs_rolled_back": 0,
      "escalated": 0,
      "rounds": 0,
      "cost_usd": 0.0,
      "runtime_s": 0.0,
      "shipped_defects": 24
    },
    {
      "arm": "B",
      "label": "Always-on scrim",
      "mode": "always_scrim",
      "ablate": [],
      "n_runs": 12,
      "defects_injected": 24,
      "accepted_defects": 0,
      "wrongly_changed": 18,
      "repairs_attempted": 0,
      "repairs_committed": 0,
      "repairs_rolled_back": 0,
      "escalated": 0,
      "rounds": 0,
      "cost_usd": 0.0,
      "runtime_s": 0.0,
      "shipped_defects": 17
    },
    {
      "arm": "C1",
      "label": "Repairs, no verify",
      "mode": "full",
      "ablate": [
        "no_verify"
      ],
      "n_runs": 12,
      "defects_injected": 24,
      "accepted_defects": 0,
      "wrongly_changed": 4,
      "repairs_attempted": 20,
      "repairs_committed": 20,
      "repairs_rolled_back": 0,
      "escalated": 0,
      "rounds": 14,
      "cost_usd": 0.0,
      "runtime_s": 310.0,
      "shipped_defects": 9
    },
    {
      "arm": "C2",
      "label": "Full harness",
      "mode": "full",
      "ablate": [],
      "n_runs": 12,
      "defects_injected": 24,
      "accepted_defects": 2,
      "wrongly_changed": 1,
      "repairs_attempted": 22,
      "repairs_committed": 17,
      "repairs_rolled_back": 5,
      "escalated": 2,
      "rounds": 18,
      "cost_usd": 0.0,
      "runtime_s": 402.0,
      "shipped_defects": 3
    }
  ],
  "cases": [
    {
      "id": "case_scrim",
      "kind": "scrim_crushes_blacks",
      "injected": true,
      "outcome": "rolled_back",
      "run": "fixtures/fixture_proof/case_scrim"
    },
    {
      "id": "case_margin",
      "kind": "caption_move_clips_margin",
      "injected": true,
      "outcome": "rolled_back",
      "run": "fixtures/fixture_proof/case_margin"
    }
  ],
  "survey": {
    "n_asked": 5,
    "n_replied": 3,
    "quotes": [
      {
        "who": "FIXTURE person, FIXTURE role",
        "text": "FIXTURE quote, not a real answer.",
        "consent": true
      }
    ]
  }
};
