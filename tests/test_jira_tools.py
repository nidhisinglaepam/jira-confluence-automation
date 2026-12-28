import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


TOOLS = Path(__file__).resolve().parents[1] / "tools"


def run_tool(name, *args):
    return subprocess.run(
        [sys.executable, str(TOOLS / name), *map(str, args)],
        capture_output=True,
        text=True,
        check=False,
    )


class JqlBuilderTests(unittest.TestCase):
    def test_inclusive_dates_and_quoted_values(self):
        result = run_tool("jql_builder.py", "PRJ", 'In "Progress"', "Jane Doe", "2024-02-01:2024-02-29")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(
            result.stdout.strip(),
            'project = "PRJ" AND status = "In \\"Progress\\"" AND assignee = "Jane Doe"'
            ' AND updated >= "2024-02-01" AND updated < "2024-03-01"',
        )

    def test_invalid_ranges_and_control_characters(self):
        for args in [
            ("PRJ", "Open", "user", "2024-03-01:2024-02-01"),
            ("PRJ", "Open", "user", "2024-02-30:2024-03-01"),
            ("PRJ", "Open\nOR status=Done", "user", "2024-02-01:2024-02-02"),
        ]:
            with self.subTest(args=args):
                result = run_tool("jql_builder.py", *args)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("error:", result.stderr)


class StatusReportTests(unittest.TestCase):
    def test_group_jira_issues_and_mark_missing_assignee(self):
        payload = {"total": 5, "issues": [
            {"key": "PRJ-1", "fields": {"summary": "First", "status": {"name": "In Progress"}, "assignee": {"displayName": "Jane"}}},
            {"key": "PRJ-2", "fields": {"summary": "Second", "status": {"name": "Done"}, "assignee": None}},
            {"key": "PRJ-3", "fields": {"summary": "Third", "status": {"name": "In Progress"}}},
        ]}
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "issues.json"
            path.write_text(json.dumps(payload), encoding="utf-8")
            result = run_tool("status_report.py", path, "markdown")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout, (
            "# Jira Status Report\n\n- Issues in input: 3\n- Jira reported total: 5\n\n"
            "## In Progress\n- PRJ\\-1: First (Assignee: Jane)\n"
            "- PRJ\\-3: Third (Assignee: Unavailable)\n\n"
            "## Done\n- PRJ\\-2: Second (Assignee: Unassigned)\n"
        ))

    def test_reject_bad_issue_and_output_format(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "issues.json"
            path.write_text('[{"fields": {}}]', encoding="utf-8")
            for output_format in ("markdown", "html"):
                with self.subTest(output_format=output_format):
                    result = run_tool("status_report.py", path, output_format)
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn("error:", result.stderr)


class VelocityTests(unittest.TestCase):
    def test_sum_completed_points(self):
        result = run_tool("velocity_calculator.py", "3", "5", "0.1", "0.2")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout, "Sprint velocity: 8.3 story points\n")

    def test_reject_invalid_points(self):
        for points in [("-1",), ("NaN",), (), ("10000000000000000000000000000", "1")]:
            with self.subTest(points=points):
                result = run_tool("velocity_calculator.py", *points)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("error:", result.stderr)


if __name__ == "__main__":
    unittest.main()
