/** Fiat prefixes. Use the code where a local symbol would be ambiguous. */
export const CurrencySymbols = {
	USD: "$",
	EUR: "€",
	GBP: "£",
	JPY: "¥",
	CNY: "¥",
	KRW: "₩",
	INR: "₹",
	RUB: "₽",
	TRY: "₺",
	AUD: "A$",
	CAD: "C$",
	CHF: "Fr",
	HKD: "HK$",
	SGD: "S$",
	NZD: "NZ$",
	SEK: "kr",
	NOK: "kr",
	DKK: "kr",
	PLN: "zł",
	THB: "฿",
	BRL: "BRL",
	MXN: "MXN",
	ARS: "ARS",
	CLP: "CLP",
	COP: "COP",
	PEN: "PEN",
	UYU: "UYU",
	ZAR: "ZAR",
	NGN: "NGN",
	KES: "KES",
} as const;

export type CurrencyCode = string;

/** Whether this formatter has a fiat prefix for the exact code supplied. */
export function isFiat(code: string): code is keyof typeof CurrencySymbols {
	return Object.hasOwn(CurrencySymbols, code);
}

export function getSymbol(code: string): string {
	return isFiat(code) ? CurrencySymbols[code] : code;
}
