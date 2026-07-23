import unittest

from backend.services.skill_scoring import (
    calculate_weighted_fit,
    deduplicate_skills,
    normalize_skill_name,
)


class SkillScoringTests(unittest.TestCase):
    def test_normalizes_case_and_punctuation(self):
        self.assertEqual(normalize_skill_name("  React.js "), "react js")

    def test_deduplicates_case_insensitively(self):
        self.assertEqual(
            deduplicate_skills(["Python", " python ", "FastAPI"]),
            ["Python", "FastAPI"],
        )

    def test_required_only_jobs_can_reach_one_hundred(self):
        score, breakdown = calculate_weighted_fit(
            ["Python", "FastAPI"],
            ["Python", "FastAPI"],
            [],
        )
        self.assertEqual(score, 100.0)
        self.assertEqual(breakdown["required"]["weight"], 100)

    def test_required_and_preferred_use_seventy_thirty_weighting(self):
        score, breakdown = calculate_weighted_fit(
            ["Python"],
            ["Python"],
            ["Kubernetes"],
        )
        self.assertEqual(score, 70.0)
        self.assertEqual(breakdown["preferred"]["coverage"], 0.0)

    def test_empty_requirements_produce_zero(self):
        score, _ = calculate_weighted_fit([], [], [])
        self.assertEqual(score, 0.0)


if __name__ == "__main__":
    unittest.main()
