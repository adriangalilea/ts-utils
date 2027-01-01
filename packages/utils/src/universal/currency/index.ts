export * from "./money.js";
export * from "./percent.js";
export * from "./symbols.js";
export * from "./usd.js";

import { getOptimalDecimals, money } from "./money.js";
import {
	basisPointsToPercent,
	formatBasisPoints,
	percentageChange,
	percentageDiff,
	percentageOf,
	percentToBasisPoints,
} from "./percent.js";
import { CurrencySymbols, getSymbol, isFiat } from "./symbols.js";
import { usd, usdIntlOptions } from "./usd.js";

export const currency = {
	getSymbol,
	getOptimalDecimals,
	isFiat,
	percentageOf,
	percentageChange,
	percentageDiff,
	basisPointsToPercent,
	percentToBasisPoints,
	formatBasisPoints,
	usd,
	usdIntlOptions,
	money,
	symbols: CurrencySymbols,
};
