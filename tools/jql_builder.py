"""Build a JQL query using an inclusive range of updated dates."""

import argparse
import re
from datetime import date, timedelta


def quote_jql(value):
    if not value.strip() or any(ord(char) < 32 or ord(char) == 127 for char in value):
        raise ValueError("filter values must be non-empty and contain no control characters")
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


def parse_date_range(value):
    parts = value.split(":")
    if len(parts) != 2 or any(not re.fullmatch(r"\d{4}-\d{2}-\d{2}", part) for part in parts):
        raise ValueError("date range must be START:END using YYYY-MM-DD dates")
    try:
        start, end = (date.fromisoformat(part) for part in parts)
        if start > end:
            raise ValueError("start date must not be after end date")
        end_exclusive = end + timedelta(days=1)
    except OverflowError as exc:
        raise ValueError("end date is too late to include the full day") from exc
    return start.isoformat(), end_exclusive.isoformat()


def build_query(project, status, assignee, date_range):
    start, end_exclusive = parse_date_range(date_range)
    return " AND ".join(
        [
            f"project = {quote_jql(project)}",
            f"status = {quote_jql(status)}",
            f"assignee = {quote_jql(assignee)}",
            f'updated >= "{start}"',
            f'updated < "{end_exclusive}"',
        ]
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", help="Jira project key or name")
    parser.add_argument("status", help="issue status")
    parser.add_argument("assignee", help="Jira assignee")
    parser.add_argument("date_range", help="inclusive updated date range: YYYY-MM-DD:YYYY-MM-DD")
    args = parser.parse_args()
    try:
        query = build_query(args.project, args.status, args.assignee, args.date_range)
    except ValueError as exc:
        parser.error(str(exc))
    print(query)


if __name__ == "__main__":
    main()
