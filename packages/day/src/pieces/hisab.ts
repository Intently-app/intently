import { calm, onCarry, onSeen, type Carried } from './carry.ts';
import { money } from '../lib/money.ts';

/** Where the money came from. A credit card is money owed, so it is a liability, not an asset. */
const PAID = {
	cash: { said: 'paid in cash', account: 'Assets:Cash' },
	card: { said: 'on my card', account: 'Liabilities:Card' },
	bank: { said: 'from my bank', account: 'Assets:Bank' },
} as const;

export function mountHisab(el: HTMLElement): void {
	const q = (s: string) => el.querySelector<HTMLElement>(s)!;
	const buttons = [...el.querySelectorAll<HTMLButtonElement>('[data-paid]')];
	let item: Carried['hisab'] = { name: 'Coffee', account: 'Coffee', amount: 4, currency: '' };
	let paid: keyof typeof PAID = 'cash';

	const write = () => {
		const amount = money(item.amount, item.currency);
		q('[data-said]').textContent = `${item.name}, ${amount}, ${PAID[paid].said}`;
		q('[data-to]').textContent = `Expenses:${item.account}`;
		q('[data-from]').textContent = PAID[paid].account;
		for (const c of el.querySelectorAll('[data-debit], [data-credit]')) c.textContent = amount;
		for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.paid === paid));
	};
	/** The entry is written in again, line by line. */
	const ink = () => {
		if (calm()) return;
		el.classList.remove('writing');
		void el.offsetWidth;
		el.classList.add('writing');
	};
	for (const b of buttons) {
		b.addEventListener('click', () => {
			paid = b.dataset.paid as keyof typeof PAID;
			write();
			ink();
		});
	}
	onCarry('hisab', el, (d) => {
		item = d;
		write();
	});
	write();
	onSeen(el, ink);
}
