/** Half-up integer division. Used so VAT and percent-off never depend on binary floats. */
export const roundHalfUpDiv = (
  numerator: number,
  denominator: number,
): number => {
  if (
    !Number.isInteger(numerator) ||
    !Number.isInteger(denominator) ||
    denominator <= 0
  ) {
    throw new Error(
      "roundHalfUpDiv expects an integer numerator and a positive integer denominator.",
    );
  }

  const negative = numerator < 0;
  const absolute = Math.abs(numerator);
  const quotient = Math.floor(absolute / denominator);
  const remainder = absolute % denominator;
  const rounded =
    remainder * 2 >= denominator ? quotient + 1 : quotient;

  return negative ? -rounded : rounded;
};

/** Nearest poisha for a percentage of an integer poisha amount. */
export const percentOfPoisha = (
  amount: number,
  percent: number,
): number => roundHalfUpDiv(amount * percent, 100);

/** Final payable: half-up to a whole BDT, returned in poisha. */
export const roundPayableToWholeBdt = (
  amountPoisha: number,
): number => roundHalfUpDiv(amountPoisha, 100) * 100;
