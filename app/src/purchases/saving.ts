/** What the yearly plan saves against twelve months of the monthly one, from the two live store prices, as a whole
 *  per cent rounded down. Null (the line is hidden) when either price is missing or the saving is under 10%. Worked in
 *  thousandths so a saving of exactly 10% is never lost to floating point. */
export function yearlySaving(yearly: number | null | undefined, monthly: number | null | undefined): number | null {
  if (!yearly || !monthly || !(yearly > 0) || !(monthly > 0)) return null;
  const year = Math.round(monthly * 1000) * 12;
  const percent = Math.floor(((year - Math.round(yearly * 1000)) * 100) / year);
  return percent >= 10 ? percent : null;
}
