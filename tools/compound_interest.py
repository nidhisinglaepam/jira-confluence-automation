"""Calculate compound interest from command-line inputs."""

import argparse
import math


def finite_number(value):
    try:
        number = float(value)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("must be a number") from exc
    if not math.isfinite(number):
        raise argparse.ArgumentTypeError("must be finite")
    return number


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("principal", type=finite_number, help="starting amount")
    parser.add_argument("annual_rate", type=finite_number, help="annual interest rate as a percentage")
    parser.add_argument("compounds_per_year", type=int, help="number of compounding periods per year")
    parser.add_argument("years", type=finite_number, help="total number of years")
    args = parser.parse_args()

    if args.principal < 0:
        parser.error("principal must be non-negative")
    if args.compounds_per_year <= 0:
        parser.error("compounds per year must be positive")
    if args.years < 0:
        parser.error("years must be non-negative")

    try:
        base = 1 + args.annual_rate / 100 / args.compounds_per_year
        if base < 0:
            parser.error("annual rate makes the compounding factor negative")
        periods = args.compounds_per_year * args.years
        amount = args.principal * base**periods
    except OverflowError:
        parser.error("inputs produce a result too large to calculate")
    if not math.isfinite(periods) or not math.isfinite(amount):
        parser.error("inputs produce a result too large to calculate")

    print(f"Final amount: ${amount:,.2f}")
    print(f"Interest earned: ${amount - args.principal:,.2f}")


if __name__ == "__main__":
    main()
