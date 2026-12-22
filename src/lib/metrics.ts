/** Cosa misura la serie: dal 17/12/2026 ComingSoon pubblica gli spettatori al posto dell'incasso del weekend. */
export interface Metric {
	key: "weekend_gross" | "weekend_admissions";
	label: string;
	unit: string;
}
export interface Title {
	rank: number;
	title: string;
	value: number;
	screen_count: number | null;
}
export interface WeekPoint {
	week_start: string;
	value: number;
	titles: number;
}
export interface BoxOfficeData {
	currency: string;
	metric: Metric;
	latest_week: string;
	weekly_trend: WeekPoint[];
	top_titles: Title[];
}

/** Formati per la metrica in uso: euro per l'incasso, numero intero per gli spettatori. */
export function makeFormat(metric: Metric, currency: string) {
	const isMoney = metric.key === "weekend_gross";
	const money = new Intl.NumberFormat("it-IT", { style: "currency", currency, maximumFractionDigits: 0 });
	const int = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 0 });
	const one = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 });
	const symbol = money.formatToParts(0).find((p) => p.type === "currency")?.value ?? currency;
	const suffix = isMoney ? symbol : "";
	return {
		isMoney,
		full: (v: number) => (isMoney ? money.format(v) : int.format(v)),
		/** Abbreviato per assi ed etichette: 11,4 M€, 350 k€ (spettatori: 1,3 M, 42,8 k) */
		short: (v: number) => {
			if (v === 0) return "0";
			if (v >= 1e6) return `${one.format(v / 1e6)} M${suffix}`;
			if (v >= 1e3) return `${one.format(v / 1e3)} k${suffix}`;
			return `${one.format(v)} ${suffix}`.trim();
		},
	};
}

export function computeMetrics(data: BoxOfficeData) {
	const trend = data.weekly_trend;
	const latest = trend[trend.length - 1];
	const previous = trend.length > 1 ? trend[trend.length - 2] : null;
	const top = data.top_titles;

	const topGross = top.reduce((s, t) => s + t.value, 0);
	const topScreens = top.reduce((s, t) => s + (t.screen_count ?? 0), 0);
	const withScreens = top.filter((t) => t.screen_count);
	const perScreen = withScreens.map((t) => ({ ...t, avg: t.value / (t.screen_count as number) }));
	const bestPerScreen = perScreen.reduce<(typeof perScreen)[number] | null>(
		(best, t) => (!best || t.avg > best.avg ? t : best),
		null,
	);

	// La classifica dovrebbe essere in ordine decrescente di incasso: se non lo è, la fonte ha un'anomalia.
	const sortedOk = top.every((t, i) => i === 0 || t.value <= top[i - 1].value);

	return {
		total: latest.value,
		titles: latest.titles,
		wowPct: previous ? (latest.value - previous.value) / previous.value : null,
		leader: top[0] ?? null,
		leaderShare: top[0] ? top[0].value / latest.value : null,
		topShare: topGross / latest.value,
		topCount: top.length,
		topScreens,
		avgPerTitle: latest.value / latest.titles,
		leaderGap: top.length > 1 ? top[0].value - top[1].value : null,
		bestPerScreen,
		sortedOk,
	};
}
