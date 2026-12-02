window.RESHOOT_RUN = {
  "schema_version": 1,
  "fixture": true,
  "manifest": {
    "run_id": "fixture-escalated",
    "brief": "FIXTURE: 15-second launch reel for a campus coffee cart",
    "route": "F",
    "generated_clip_count": 0,
    "config_hash": "fixture",
    "ablate": [],
    "started_at": "2026-12-02T15:00:00+05:30",
    "total_cost_usd": 0.0,
    "runtime_s": 0,
    "models": {
      "llm": "fixture",
      "video": "none"
    },
    "seed": 0
  },
  "scenes": [
    {
      "id": "s1",
      "script_line": "FIXTURE scene one",
      "source": "footage",
      "duration_s": 5,
      "caption": "Fresh brews before your 9 a.m.",
      "thumb": "thumbs/s1.png"
    },
    {
      "id": "s2",
      "script_line": "FIXTURE scene two",
      "source": "footage",
      "duration_s": 5,
      "caption": "Cold brew, ready in a minute, every single morning of the semester, rain or shine, with oat milk and extra shots",
      "thumb": "thumbs/s2.png"
    },
    {
      "id": "s3",
      "script_line": "FIXTURE scene three",
      "source": "footage",
      "duration_s": 5,
      "caption": "Find us by the library",
      "thumb": "thumbs/s3.png"
    }
  ],
  "rounds": [
    {
      "n": 1,
      "video": "v1.mp4",
      "score": 0.5,
      "all_pass": false,
      "defects": [
        {
          "scene": "s2",
          "type": "LOW_CONTRAST",
          "measured": 1.8,
          "threshold": 4.5,
          "unit": "ratio",
          "severity": 0.6,
          "frame_ref": "s2@50%",
          "bbox": {
            "x": 0.1,
            "y": 0.72,
            "w": 0.8,
            "h": 0.16
          }
        },
        {
          "scene": "s2",
          "type": "TEXT_TOO_LONG",
          "measured": 4.2,
          "threshold": 3.0,
          "unit": "words/s",
          "severity": 0.4,
          "frame_ref": "s2",
          "bbox": {
            "x": 0.1,
            "y": 0.72,
            "w": 0.8,
            "h": 0.16
          }
        },
        {
          "scene": "s3",
          "type": "MARGIN_CLIP",
          "measured": 0.03,
          "threshold": 0.05,
          "unit": "edge fraction",
          "severity": 0.4,
          "frame_ref": "s3@25%",
          "bbox": {
            "x": 0.7,
            "y": 0.8,
            "w": 0.27,
            "h": 0.09
          }
        },
        {
          "scene": "s1",
          "type": "LOW_CONTRAST",
          "measured": 4.3,
          "threshold": 4.5,
          "unit": "ratio",
          "severity": 0.04,
          "frame_ref": "s1@50%",
          "bbox": {
            "x": 0.06,
            "y": 0.78,
            "w": 0.4,
            "h": 0.1
          }
        }
      ],
      "scene_states": [
        {
          "scene": "s1",
          "frame": "frames/v1_s1.png",
          "caption": "Fresh brews before your 9 a.m.",
          "caption_box": {
            "x": 0.06,
            "y": 0.78,
            "w": 0.4,
            "h": 0.1
          },
          "font_px": 54,
          "text_color": "#FFFFFF",
          "scrim": 0.0,
          "contrast": 4.3
        },
        {
          "scene": "s2",
          "frame": "frames/v1_s2.png",
          "caption": "Cold brew, ready in a minute, every single morning of the semester, rain or shine, with oat milk and extra shots",
          "caption_box": {
            "x": 0.1,
            "y": 0.72,
            "w": 0.8,
            "h": 0.16
          },
          "font_px": 54,
          "text_color": "#FFFFFF",
          "scrim": 0.0,
          "contrast": 1.8
        },
        {
          "scene": "s3",
          "frame": "frames/v1_s3.png",
          "caption": "Find us by the library",
          "caption_box": {
            "x": 0.7,
            "y": 0.8,
            "w": 0.27,
            "h": 0.09
          },
          "font_px": 54,
          "text_color": "#FFFFFF",
          "scrim": 0.0,
          "contrast": 6.1
        }
      ]
    },
    {
      "n": 2,
      "video": "v2.mp4",
      "score": 0.9,
      "all_pass": false,
      "defects": [
        {
          "scene": "s1",
          "type": "LOW_CONTRAST",
          "measured": 4.3,
          "threshold": 4.5,
          "unit": "ratio",
          "severity": 0.04,
          "frame_ref": "s1@50%",
          "bbox": {
            "x": 0.06,
            "y": 0.78,
            "w": 0.4,
            "h": 0.1
          }
        },
        {
          "scene": "s2",
          "type": "DEAD_FRAME",
          "measured": 0.31,
          "threshold": 0.05,
          "unit": "s frozen share",
          "severity": 5.2,
          "bbox": {
            "x": 0.1,
            "y": 0.1,
            "w": 0.8,
            "h": 0.6
          }
        }
      ],
      "scene_states": [
        {
          "scene": "s1",
          "frame": "frames/v2_s1.png",
          "caption": "Fresh brews before your 9 a.m.",
          "caption_box": {
            "x": 0.06,
            "y": 0.78,
            "w": 0.4,
            "h": 0.1
          },
          "font_px": 54,
          "text_color": "#FFFFFF",
          "scrim": 0.0,
          "contrast": 4.3
        },
        {
          "scene": "s2",
          "frame": "frames/v2_s2.png",
          "caption": "Cold brew in a minute, every morning",
          "caption_box": {
            "x": 0.1,
            "y": 0.76,
            "w": 0.55,
            "h": 0.1
          },
          "font_px": 54,
          "text_color": "#FFFFFF",
          "scrim": 0.45,
          "contrast": 5.1
        },
        {
          "scene": "s3",
          "frame": "frames/v2_s3.png",
          "caption": "Find us by the library",
          "caption_box": {
            "x": 0.7,
            "y": 0.8,
            "w": 0.23,
            "h": 0.08
          },
          "font_px": 46,
          "text_color": "#FFFFFF",
          "scrim": 0.0,
          "contrast": 6.1
        }
      ]
    }
  ],
  "traces": [
    {
      "round": 1,
      "scene": "s2",
      "defect": "LOW_CONTRAST",
      "observe": {
        "contrast_min": 1.8,
        "severity": 0.6
      },
      "decide": {
        "decision": "patch",
        "rung": "set_scrim",
        "reason": "LOW_CONTRAST 1.8:1 vs 4.5:1; applying scrim",
        "by": "policy"
      },
      "act": {
        "before": {
          "scrim": 0.0
        },
        "after": {
          "scrim": 0.45
        }
      },
      "verify": {
        "target_improved": true,
        "new_defects": [],
        "score_before": 0.5,
        "score_after": 0.7
      },
      "outcome": "committed",
      "injected": false,
      "cost": 0.0
    },
    {
      "round": 1,
      "scene": "s2",
      "defect": "TEXT_TOO_LONG",
      "observe": {
        "wps": 4.2,
        "severity": 0.4
      },
      "decide": {
        "decision": "patch",
        "rung": "trim_caption",
        "reason": "4.2 words/s vs 3.0; model proposes a shorter caption",
        "by": "policy"
      },
      "act": {
        "before": {
          "words": 21
        },
        "after": {
          "words": 7
        }
      },
      "verify": {
        "target_improved": true,
        "new_defects": [],
        "score_before": 0.7,
        "score_after": 0.8
      },
      "outcome": "committed",
      "injected": false,
      "cost": 0.0
    },
    {
      "round": 1,
      "scene": "s3",
      "defect": "MARGIN_CLIP",
      "observe": {
        "margin": 0.03,
        "severity": 0.4
      },
      "decide": {
        "decision": "patch",
        "rung": "shift_caption",
        "reason": "Margin 3% vs 5%; shifting caption inward",
        "by": "policy"
      },
      "act": {
        "before": {
          "x": 0.97
        },
        "after": {
          "x": 0.9
        }
      },
      "verify": {
        "target_improved": true,
        "new_defects": [
          "LOW_CONTRAST@s3"
        ],
        "score_before": 0.8,
        "score_after": 0.7
      },
      "outcome": "rolled_back",
      "injected": true,
      "cost": 0.0
    },
    {
      "round": 1,
      "scene": "s3",
      "defect": "MARGIN_CLIP",
      "observe": {
        "margin": 0.03,
        "severity": 0.4
      },
      "decide": {
        "decision": "patch",
        "rung": "shrink_caption",
        "reason": "Previous rung rolled back; shrinking caption",
        "by": "policy"
      },
      "act": {
        "before": {
          "font_px": 54
        },
        "after": {
          "font_px": 46
        }
      },
      "verify": {
        "target_improved": true,
        "new_defects": [],
        "score_before": 0.8,
        "score_after": 0.9
      },
      "outcome": "committed",
      "injected": true,
      "cost": 0.0
    },
    {
      "round": 1,
      "scene": "s1",
      "defect": "LOW_CONTRAST",
      "observe": {
        "contrast_min": 4.3,
        "severity": 0.04
      },
      "decide": {
        "decision": "accept",
        "reason": "Marginal (4.3:1 vs 4.5:1); fix risks damaging the shot",
        "by": "policy"
      },
      "act": {},
      "verify": {},
      "outcome": "accepted",
      "injected": false,
      "cost": 0.0
    },
    {
      "round": 2,
      "scene": "s2",
      "defect": "DEAD_FRAME",
      "observe": {
        "frozen_share": 0.31
      },
      "decide": {
        "decision": "escalate",
        "reason": "Footage is frozen; no caption repair can fix it and rerolling is not allowed on route F.",
        "by": "policy"
      },
      "act": {},
      "verify": {},
      "outcome": "escalated",
      "injected": false,
      "cost": 0.0
    }
  ],
  "final": {
    "status": "escalated",
    "video": "v2.mp4",
    "shipped_defects": 2,
    "accepted": 1,
    "escalated": 1
  }
};
