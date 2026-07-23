import unittest

from pydantic import BaseModel

from backend.utils.structured_output import (
    extract_json_value,
    parse_model_output,
    parse_string_list,
)


class ExampleContract(BaseModel):
    name: str
    skills: list[str]


class StructuredOutputTests(unittest.TestCase):
    def test_extracts_json_from_markdown_fence(self):
        value = extract_json_value('```json\n{"name": "Ada"}\n```')
        self.assertEqual(value, {"name": "Ada"})

    def test_extracts_json_after_short_preamble(self):
        value = extract_json_value('Result:\n["Python", "FastAPI"]')
        self.assertEqual(value, ["Python", "FastAPI"])

    def test_validates_model_contract(self):
        value = parse_model_output(
            '{"name": "Ada", "skills": ["Python"]}',
            ExampleContract,
        )
        self.assertEqual(value["skills"], ["Python"])

    def test_rejects_non_string_list_items(self):
        with self.assertRaises(ValueError):
            parse_string_list('["Python", 42]')


if __name__ == "__main__":
    unittest.main()
