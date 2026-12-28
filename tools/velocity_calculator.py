"""Sum completed story point values for one sprint."""

import argparse
from decimal import Decimal, DecimalException, Inexact, localcontext


def story_point(value):
    try:
        points = Decimal(value)
    except DecimalException as exc:
        raise argparse.ArgumentTypeError("story points must be numbers") from exc
    if not points.is_finite() or points < 0:
        raise argparse.ArgumentTypeError("story points must be finite and non-negative")
    return points


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("story_points", type=story_point, nargs="+", help="completed story points for one sprint")
    args = parser.parse_args()
    try:
        with localcontext() as context:
            context.traps[Inexact] = True
            velocity = sum(args.story_points, Decimal(0))
    except DecimalException:
        parser.error("story point total cannot be calculated exactly")
    print(f"Sprint velocity: {velocity} story points")


if __name__ == "__main__":
    main()
