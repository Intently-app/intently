/** An amount in a currency (or none): whole numbers stay whole, small change keeps its cents. */
export function money(n: number, currency: string): string {
	const digits = n < 100 && !Number.isInteger(n) ? 2 : 0;
	const fraction = { minimumFractionDigits: digits, maximumFractionDigits: digits };
	try {
		return new Intl.NumberFormat('en', currency ? { style: 'currency', currency, currencyDisplay: 'narrowSymbol', ...fraction } : fraction).format(n);
	} catch {
		return Math.round(n).toLocaleString('en');
	}
}
