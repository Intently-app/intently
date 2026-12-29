/** What `attempt` brings, asked up to three times with `pause` milliseconds between; if all three fail, the last error. */
export async function thrice<T>(attempt: () => Promise<T>, pause: number): Promise<T> {
	for (let left = 2; ; left--) {
		try {
			return await attempt();
		} catch (error) {
			if (left === 0) throw error;
			console.warn(`${error}. Asking again in ${pause / 1000} s.`);
			await new Promise((resolve) => setTimeout(resolve, pause));
		}
	}
}
