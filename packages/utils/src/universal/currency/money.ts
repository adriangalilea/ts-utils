import { NO_DATA, type Numberish, sigDecimals } from "../format.js";
import { CurrencySymbols, isFiat } from "./symbols.js";
import { usd, usdDecimals } from "./usd.js";

/** Decimal places for display. Callers own the precision of stored amounts. */
export function getOptimalDecimals(
	value: number,
	currencyCode: string,
): number {
	if (currencyCode === "USD") return usdDecimals(value);
	if (value === 0) return 2;
	const amount = Math.abs(value);
	switch (currencyCode) {
		case "JPY":
		case "KRW":
			return amount < 1 ? 2 : 0;
		case "EUR":
		case "GBP":
		case "CAD":
		case "AUD":
		case "CHF":
			if (amount < 0.01) return 4;
			break;
		default:
			if (amount < 0.01) return sigDecimals(amount);
			if (amount < 0.1) return 3;
	}
	return amount >= 1000 && Number.isInteger(amount) ? 0 : 2;
}

/** Prefix supported fiat amounts and preserve other unit codes verbatim. */
export function money(value: Numberish, currencyCode: string): string {
	if (value == null) return NO_DATA;
	if (currencyCode === "USD") return usd(value);
	const decimals = getOptimalDecimals(value, currencyCode);
	const formatted = new Intl.NumberFormat("en-US", {
		minimumFractionDigits: decimals,
		maximumFractionDigits: decimals,
	}).format(Math.abs(value));
	const sign = value < 0 ? "-" : "";
	return isFiat(currencyCode)
		? `${sign}${CurrencySymbols[currencyCode]}${formatted}`
		: `${sign}${formatted} ${currencyCode}`;
}
