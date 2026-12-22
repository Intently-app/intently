// The calculator on /screen-time-calculator/: three questions (components/calculator/Steps.astro), then the
// result one card at a time (Results.astro). Everything is worked out here; nothing is sent or stored.
import { calculatorBand, toolCompleteParams, track } from '../lib/analytics';
import { cardSentence, cardStats, cardSvg, normalize, resultPath, type CardInput } from '../lib/report-card';
import { ART } from '../lib/report-card-art';
import { cardShare } from './card-share';

// ===== STATE =====
let dailyHours = 4;
let currentAge = 28;
let firstPhoneAge = 14;
const selectedApps: string[] = [];

const appWeights: Record<string, number> = {
	instagram: 18, tiktok: 22, youtube: 20, x: 10, reddit: 12,
	facebook: 14, snapchat: 8, whatsapp: 6, netflix: 16, spotify: 4,
	games: 15, other: 10
};

const appLabels: Record<string, string> = {
	instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube',
	x: 'X / Twitter', reddit: 'Reddit', facebook: 'Facebook',
	snapchat: 'Snapchat', whatsapp: 'WhatsApp', netflix: 'Netflix',
	spotify: 'Spotify', games: 'Games', other: 'Other'
};

const appColors: Record<string, string> = {
	instagram: '#E1306C', tiktok: '#00f2ea', youtube: '#FF0000',
	x: '#1DA1F2', reddit: '#FF4500', facebook: '#1877F2',
	snapchat: '#FFFC00', whatsapp: '#25D366', netflix: '#E50914',
	spotify: '#1DB954', games: 'var(--ds-purple)', other: '#757575'
};

const opportunityCosts = [
	{ label: 'Learn a new language', hours: 600, emoji: '🌍' },
	{ label: 'Read books', hours: 8, emoji: '📚', perUnit: true, unitLabel: 'books' },
	{ label: 'Run marathons (training)', hours: 200, emoji: '🏃', perUnit: true, unitLabel: 'marathons' },
	{ label: 'Learn to play guitar', hours: 300, emoji: '🎸' },
	{ label: 'Get a pilot\'s license', hours: 80, emoji: '✈️' },
	{ label: 'Write novels', hours: 500, emoji: '✍️', perUnit: true, unitLabel: 'novels' },
	{ label: 'Complete online degrees', hours: 1200, emoji: '🎓', perUnit: true, unitLabel: 'degrees' },
	{ label: 'Cook every recipe in a cookbook', hours: 150, emoji: '👨‍🍳' },
];

const comparisons = [
	{ threshold: 50000, text: (h: number) => `That's ${Math.round(h / 24 / 365 * 10) / 10} years — longer than some people's careers` },
	{ threshold: 30000, text: (h: number) => `That's ${Math.round(h / 5.5)} round trips from New York to Tokyo` },
	{ threshold: 15000, text: (h: number) => `That's ${Math.round(h / 2)} feature-length movies` },
	{ threshold: 5000, text: (h: number) => `That's ${Math.round(h / 24)} full days without sleep` },
	{ threshold: 0, text: (h: number) => `That's ${Math.round(h / 24)} full days of your life` },
];

// ===== SLIDER =====
const slider = document.getElementById('hours-slider') as HTMLInputElement;
const hoursDisplay = document.getElementById('hours-display')!;
const weeklyDisplay = document.getElementById('weekly-display')!;

function updateSliderColor() {
	const val = parseFloat(slider.value);
	const pct = ((val - 1) / 13) * 100;
	let color: string;
	if (val <= 3) color = 'var(--ds-green)';
	else if (val <= 6) color = 'var(--ds-orange)';
	else color = 'var(--ds-red)';
	slider.style.setProperty('--slider-pct', `${pct}%`);
	slider.style.setProperty('--slider-color', color);
}

slider.addEventListener('input', () => {
	dailyHours = parseFloat(slider.value);
	hoursDisplay.textContent = dailyHours % 1 === 0 ? dailyHours.toString() : dailyHours.toFixed(1);
	weeklyDisplay.textContent = `${Math.round(dailyHours * 7)} hours/week`;
	updateSliderColor();
});
updateSliderColor();

// ===== NUMBER INPUTS =====
document.querySelectorAll('.num-btn').forEach(btn => {
	btn.addEventListener('click', () => {
		const target = document.getElementById((btn as HTMLElement).dataset.target!) as HTMLInputElement;
		const dir = parseInt((btn as HTMLElement).dataset.dir!);
		const newVal = Math.min(Math.max(parseInt(target.value) + dir, parseInt(target.min)), parseInt(target.max));
		target.value = newVal.toString();
		if (target.id === 'current-age') currentAge = newVal;
		else firstPhoneAge = newVal;
	});
});

document.getElementById('current-age')!.addEventListener('change', (e) => {
	currentAge = parseInt((e.target as HTMLInputElement).value);
});
document.getElementById('first-phone-age')!.addEventListener('change', (e) => {
	firstPhoneAge = parseInt((e.target as HTMLInputElement).value);
});

// ===== APP SELECTION =====
document.querySelectorAll('.app-card').forEach(card => {
	card.addEventListener('click', () => {
		const app = (card as HTMLElement).dataset.app!;
		const idx = selectedApps.indexOf(app);
		if (idx > -1) {
			selectedApps.splice(idx, 1);
			card.classList.remove('selected');
			card.setAttribute('aria-pressed', 'false');
		} else if (selectedApps.length < 5) {
			selectedApps.push(app);
			card.classList.add('selected');
			card.setAttribute('aria-pressed', 'true');
		}
		const calcBtn = document.getElementById('step3-calculate') as HTMLButtonElement;
		calcBtn.disabled = selectedApps.length === 0;
	});
});

// ===== NAVIGATION =====
function showStep(n: number) {
	[1, 2, 3].forEach(i => {
		const el = document.getElementById(`step-${i}`);
		if (el) el.style.display = i === n ? '' : 'none';
	});
	const progress = document.getElementById('calc-progress')!;
	progress.style.width = `${(n / 3) * 100}%`;
}

document.getElementById('step1-next')!.addEventListener('click', () => showStep(2));
document.getElementById('step2-back')!.addEventListener('click', () => showStep(1));
document.getElementById('step2-next')!.addEventListener('click', () => showStep(3));
document.getElementById('step3-back')!.addEventListener('click', () => showStep(2));
document.getElementById('step3-calculate')!.addEventListener('click', () => calculate());

// ===== RESULT CARDS =====
function showResults() {
	[1, 2, 3].forEach(i => {
		const el = document.getElementById(`step-${i}`);
		if (el) el.style.display = 'none';
	});
	document.getElementById('calc-progress')!.style.width = '100%';
	document.getElementById('results-container')!.style.display = '';
	document.querySelectorAll<HTMLElement>('.reveal-card').forEach((card, i) => { card.style.display = i === 0 ? '' : 'none'; });
}

/** Everything on the cards but the big count-up number and the report card. */
function renderResult(lifetimeHours: number, lifetimeYears: string) {
	document.getElementById('lifetime-days')!.textContent = Math.round(lifetimeHours / 24).toLocaleString();
	document.getElementById('lifetime-years')!.textContent = lifetimeYears;
	const comp = comparisons.find(c => lifetimeHours >= c.threshold) || comparisons[comparisons.length - 1];
	document.getElementById('comparison-text')!.textContent = comp.text(lifetimeHours);

	const totalWeight = selectedApps.reduce((s, a) => s + (appWeights[a] || 10), 0);
	const share = (app: string) => ((appWeights[app] || 10) / totalWeight) * 100;
	const bar = document.createElement('div');
	bar.className = 'stacked-bar';
	bar.innerHTML = selectedApps
		.map((app) => `<div class="bar-segment" style="width:${share(app)}%;background:${appColors[app]}" title="${appLabels[app]}: ${Math.round(share(app))}%"></div>`)
		.join('');
	document.getElementById('breakdown-bars')!.replaceChildren(bar);
	document.getElementById('breakdown-pills')!.innerHTML = selectedApps
		.map((app, i) => {
			const hrs = Math.round((lifetimeHours * share(app)) / 100).toLocaleString();
			return `<div class="breakdown-pill" style="animation-delay:${i * 0.15}s"><span class="bp-dot" style="background:${appColors[app]}"></span> <span class="bp-name">${appLabels[app]}</span> <span class="bp-stat">${hrs} hrs (${Math.round(share(app))}%)</span></div>`;
		})
		.join('');

	document.getElementById('opp-hours')!.textContent = lifetimeHours.toLocaleString();
	document.getElementById('opportunity-list')!.innerHTML = opportunityCosts
		.map((item, i) => {
			const count = Math.floor(lifetimeHours / item.hours);
			if (count < 1) return '';
			const text = item.perUnit ? `${item.label.replace(/s$/, '')} <strong>${count}</strong> ${item.unitLabel}` : `${item.label} <strong>${count}x</strong>`;
			return `<div class="opp-item" style="animation-delay:${i * 0.12}s"><span class="opp-emoji">${item.emoji}</span><span class="opp-text">${text}</span></div>`;
		})
		.join('');

	for (const years of [1, 5, 10]) document.getElementById(`pledge-${years}y`)!.textContent = (365 * years).toLocaleString();
}

// ===== CALCULATE =====
// restored: the result comes back from a link (#…), so it isn't a new tool_complete.
function calculate(restored = false) {
	// The inputs as the controls allow them (an emptied or out-of-range age field included).
	const input = normalize({ h: dailyHours, age: currentAge, first: firstPhoneAge });
	const { lifetimeHours } = cardStats(input);
	const lifetimeYears = (lifetimeHours / 8760).toFixed(1);

	showResults();
	// Only a wide band of daily hours, never the hours or ages entered.
	if (!restored) track('tool_complete', toolCompleteParams('calculator', calculatorBand(input.h)));

	animateCountUp('lifetime-hours', lifetimeHours);
	renderResult(lifetimeHours, lifetimeYears);

	// URL hash, so a reload keeps the result (d, age, first: the inputs, for the report card)
	const appCodes = selectedApps.join(',');
	const hash = `#h=${lifetimeHours}&y=${lifetimeYears}&apps=${appCodes}&d=${input.h}&age=${input.age}&first=${input.first}`;
	history.replaceState(null, '', hash);

	// Card 5: the report card
	showReport(input);
}

// ===== COUNT-UP ANIMATION =====
function animateCountUp(id: string, target: number) {
	const el = document.getElementById(id)!;
	const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (prefersReducedMotion) {
		el.textContent = target.toLocaleString();
		return;
	}
	const duration = 2000;
	const start = performance.now();
	function tick(now: number) {
		const progress = Math.min((now - start) / duration, 1);
		const eased = 1 - Math.pow(1 - progress, 3);
		el.textContent = Math.floor(target * eased).toLocaleString();
		if (progress < 1) requestAnimationFrame(tick);
	}
	requestAnimationFrame(tick);
}

// ===== REVEAL CARD NAVIGATION =====
document.querySelectorAll('.reveal-next-btn').forEach(btn => {
	btn.addEventListener('click', () => {
		const nextId = (btn as HTMLElement).dataset.next!;
		(btn.closest('.reveal-card') as HTMLElement).style.display = 'none';
		document.getElementById(nextId)!.style.display = '';
	});
});

// ===== REPORT CARD =====
const report = cardShare(document.getElementById('card-report')!, {
	tool: 'calculator',
	title: 'My screen time report',
	fileName: 'my-screen-time-report.png',
	prefix: 'c',
});

/** The card and its link carry only the three inputs. null: an older link without them, so no card. */
function showReport(input: CardInput | null) {
	report.show(input && {
		sentence: cardSentence(input),
		url: `${location.origin}${resultPath(input)}`,
		svg: (theme, idPrefix, fontCss) => cardSvg(input, { format: 'post', theme, art: ART, idPrefix, fontCss }),
	});
}

// ===== RETAKE =====
document.getElementById('retake-calc')!.addEventListener('click', () => {
	document.getElementById('results-container')!.style.display = 'none';
	showReport(null);
	selectedApps.length = 0;
	document.querySelectorAll('.app-card').forEach(c => {
		c.classList.remove('selected');
		c.setAttribute('aria-pressed', 'false');
	});
	(document.getElementById('step3-calculate') as HTMLButtonElement).disabled = true;
	showStep(1);
	history.replaceState(null, '', window.location.pathname);
});

// ===== RESTORE FROM HASH =====
function restoreFromHash() {
	const hash = window.location.hash;
	if (!hash || !hash.includes('h=')) return;
	const params = new URLSearchParams(hash.slice(1));
	const restoredApps = (params.get('apps') || '').split(',').filter((app) => Object.hasOwn(appLabels, app));
	// Links from now on carry the inputs: set the controls and work the result out again.
	const d = parseFloat(params.get('d') ?? '');
	const age = parseInt(params.get('age') ?? '');
	const first = parseInt(params.get('first') ?? '');
	if (restoredApps.length && Number.isFinite(d) && Number.isFinite(age) && Number.isFinite(first)) {
		({ h: dailyHours, age: currentAge, first: firstPhoneAge } = normalize({ h: d, age, first }));
		slider.value = String(dailyHours);
		slider.dispatchEvent(new Event('input'));
		(document.getElementById('current-age') as HTMLInputElement).value = String(currentAge);
		(document.getElementById('first-phone-age') as HTMLInputElement).value = String(firstPhoneAge);
		restoredApps.slice(0, 5).forEach((app) => {
			selectedApps.push(app);
			const card = document.querySelector(`[data-app="${app}"]`);
			card?.classList.add('selected');
			card?.setAttribute('aria-pressed', 'true');
		});
		(document.getElementById('step3-calculate') as HTMLButtonElement).disabled = false;
		calculate(true);
		return;
	}

	// Older links: only the totals.
	const h = parseInt(params.get('h') || '0');
	const y = params.get('y') || '0';
	const apps = (params.get('apps') || '').split(',').filter(Boolean);
	if (!h || apps.length === 0) return;

	// Set app selections
	apps.forEach(app => {
		if (Object.hasOwn(appLabels, app)) {
			selectedApps.push(app);
			const card = document.querySelector(`[data-app="${app}"]`);
			if (card) {
				card.classList.add('selected');
				card.setAttribute('aria-pressed', 'true');
			}
		}
	});

	showResults();
	document.getElementById('lifetime-hours')!.textContent = h.toLocaleString();
	renderResult(h, y);
	showReport(null);
}

restoreFromHash();
