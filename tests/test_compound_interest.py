import subprocess
import sys
import unittest
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / "tools" / "compound_interest.py"


class CompoundInterestCliTests(unittest.TestCase):
    def run_script(self, *args):
        return subprocess.run(
            [sys.executable, str(SCRIPT), *args],
            capture_output=True,
            text=True,
            check=False,
        )

    def test_fractional_years(self):
        result = self.run_script("15847", "7.34", "12", str(103 / 12))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(
            result.stdout,
            "Final amount: $29,697.95\nInterest earned: $13,850.95\n",
        )

    def test_zero_years(self):
        result = self.run_script("100", "5", "12", "0")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout, "Final amount: $100.00\nInterest earned: $0.00\n")

    def test_invalid_inputs(self):
        for args in [
            ("100", "5", "0", "1"),
            ("100", "nan", "12", "1"),
            ("100", "-1300", "12", "1"),
            ("100", "5", "12", "-1"),
        ]:
            with self.subTest(args=args):
                result = self.run_script(*args)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("error:", result.stderr)


if __name__ == "__main__":
    unittest.main()
