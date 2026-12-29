
### **Step 3: Create the Python Processing Script (Approach 3)**
####Create a Python script at **`tools/validate_markdown.py`** to automatically scan and validate all `.md` files in the project:


import os
import glob
import re
from pathlib import Path

def validate_markdown_file(filepath):
    issues = []
    with open(filepath, 'r', encoding='utf-8') as f:
        lines = f.readlines()

    first_content_line = 0
    if lines and lines[0].strip() == '---':
        for index in range(1, len(lines)):
            if lines[index].strip() == '---':
                first_content_line = index + 1
                break
    while first_content_line < len(lines) and not lines[first_content_line].strip():
        first_content_line += 1
    if first_content_line == len(lines) or not lines[first_content_line].startswith('# '):
        issues.append("Missing Level 1 heading (#) at start of file.")

    in_code_block = False
    for i, line in enumerate(lines, 1):
        if line.strip().startswith('```'):
            if not in_code_block and line.strip() == '```':
                issues.append(f"Line {i}: Code block missing language specifier.")
            in_code_block = not in_code_block
        without_inline_code = re.sub(r'`+.*?`+', '', line)
        if re.search(r'\[[^\]]*\]\(\s*#\s*\)', without_inline_code):
            issues.append(f"Line {i}: Potential placeholder link detected.")

    return issues

def main():
    report_lines = ["# Markdown Validation Audit Report\n"]
    md_files = glob.glob("**/*.md", recursive=True)

    for file in md_files:
        if Path(file).parts[0] == 'reports':
            continue
        issues = validate_markdown_file(file)
        status = "FAILED" if issues else "PASSED"
        report_lines.append(f"- **File:** `{file}`")
        report_lines.append(f"  - **Status:** {status}")
        if issues:
            report_lines.append("  - **Issues Found:**")
            for issue in issues:
                report_lines.append(f"    - {issue}")
        else:
            report_lines.append("  - **Issues Found:** None")
        report_lines.append("")

    os.makedirs('reports', exist_ok=True)
    with open('reports/markdown-validation-report.md', 'w', encoding='utf-8') as out:
        out.write('\n'.join(report_lines))
    print("Validation complete. Report generated at reports/markdown-validation-report.md")

if __name__ == "__main__":
    main()