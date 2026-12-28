"""Format Jira issue JSON as a Markdown report grouped by status."""

import argparse
import json
import re
from pathlib import Path


def markdown_text(value):
    value = " ".join(value.split())
    return re.sub(r"([\\`*_{}\[\]()#+.!|<>~-])", r"\\\1", value)


def issue_text(value, field, position):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"issue {position}: {field} must be a non-empty string")
    return value


def named_field(value, field, position):
    if isinstance(value, dict):
        for key in ("displayName", "name", "accountId"):
            if key in value:
                return issue_text(value[key], field, position)
        raise ValueError(f"issue {position}: {field} has no readable name")
    return issue_text(value, field, position)


def format_report(payload):
    reported_total = None
    if isinstance(payload, dict):
        if "total" in payload:
            reported_total = payload["total"]
            if isinstance(reported_total, bool) or not isinstance(reported_total, int) or reported_total < 0:
                raise ValueError("Jira total must be a non-negative integer")
        payload = payload.get("issues")
    if not isinstance(payload, list):
        raise ValueError("input must be a JSON issue array or an object with an issues array")

    sections = {}
    seen = set()
    for position, issue in enumerate(payload, 1):
        if not isinstance(issue, dict):
            raise ValueError(f"issue {position}: expected an object")
        key = issue_text(issue.get("key"), "key", position)
        if key in seen:
            raise ValueError(f"issue {position}: duplicate key {key}")
        seen.add(key)
        fields = issue.get("fields", issue)
        if not isinstance(fields, dict):
            raise ValueError(f"issue {position}: fields must be an object")
        summary = issue_text(fields["summary"], "summary", position) if "summary" in fields else "Unavailable"
        status = named_field(fields["status"], "status", position) if fields.get("status") is not None else "Unavailable"
        if "assignee" not in fields:
            assignee = "Unavailable"
        elif fields["assignee"] is None:
            assignee = "Unassigned"
        else:
            assignee = named_field(fields["assignee"], "assignee", position)
        sections.setdefault(status, []).append((key, summary, assignee))

    lines = ["# Jira Status Report", "", f"- Issues in input: {len(payload)}"]
    if reported_total is not None:
        lines.append(f"- Jira reported total: {reported_total}")
    if not sections:
        lines.extend(["", "- No issues provided."])
    for status, issues in sections.items():
        lines.extend(["", f"## {markdown_text(status)}"])
        for key, summary, assignee in issues:
            lines.append(f"- {markdown_text(key)}: {markdown_text(summary)} (Assignee: {markdown_text(assignee)})")
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input_file", type=Path, help="JSON issue array or Jira search response")
    parser.add_argument("output_format", choices=["markdown"], help="output format")
    args = parser.parse_args()
    try:
        payload = json.loads(args.input_file.read_text(encoding="utf-8"))
        report = format_report(payload)
    except (OSError, UnicodeError, json.JSONDecodeError, ValueError) as exc:
        parser.error(str(exc))
    print(report, end="")


if __name__ == "__main__":
    main()
