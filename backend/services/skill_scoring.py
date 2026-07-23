"""Deterministic, explainable scoring for resume-to-job skill alignment."""

from __future__ import annotations

import re
from typing import Any


def normalize_skill_name(skill: str) -> str:
    """Normalize superficial punctuation and casing differences."""
    return re.sub(r"[^a-z0-9+#]+", " ", skill.lower()).strip()


def deduplicate_skills(skills: list[str]) -> list[str]:
    """Deduplicate skill names case-insensitively while preserving display text."""
    seen: set[str] = set()
    unique: list[str] = []
    for skill in skills:
        cleaned = skill.strip()
        normalized = normalize_skill_name(cleaned)
        if not normalized or normalized in seen:
            continue
        seen.add(normalized)
        unique.append(cleaned)
    return unique


def calculate_weighted_fit(
    matched_skills: list[str],
    required_skills: list[str],
    preferred_skills: list[str],
) -> tuple[float, dict[str, Any]]:
    """
    Calculate a 0–100 skill-alignment score and an auditable breakdown.

    Required skills receive 70% weight and preferred skills 30% when both
    groups exist. If the job description only defines one group, that group
    receives 100% of the weight so an absent category cannot cap the score.
    """
    required = deduplicate_skills(required_skills)
    required_names = {normalize_skill_name(skill) for skill in required}
    preferred = [
        skill
        for skill in deduplicate_skills(preferred_skills)
        if normalize_skill_name(skill) not in required_names
    ]
    matched_names = {normalize_skill_name(skill) for skill in matched_skills}

    required_matched = [
        skill for skill in required if normalize_skill_name(skill) in matched_names
    ]
    preferred_matched = [
        skill for skill in preferred if normalize_skill_name(skill) in matched_names
    ]

    if required and preferred:
        required_weight, preferred_weight = 0.70, 0.30
    elif required:
        required_weight, preferred_weight = 1.0, 0.0
    elif preferred:
        required_weight, preferred_weight = 0.0, 1.0
    else:
        required_weight, preferred_weight = 0.0, 0.0

    required_coverage = len(required_matched) / len(required) if required else 0.0
    preferred_coverage = len(preferred_matched) / len(preferred) if preferred else 0.0
    score = round(
        100
        * (
            required_coverage * required_weight
            + preferred_coverage * preferred_weight
        ),
        1,
    )

    breakdown = {
        "required": {
            "matched": len(required_matched),
            "total": len(required),
            "coverage": round(required_coverage * 100, 1),
            "weight": round(required_weight * 100),
        },
        "preferred": {
            "matched": len(preferred_matched),
            "total": len(preferred),
            "coverage": round(preferred_coverage * 100, 1),
            "weight": round(preferred_weight * 100),
        },
    }
    return score, breakdown
