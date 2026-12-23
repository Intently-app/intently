/**
 * End-to-end tests for the hub, against the built Worker (wrangler dev serves the real _redirects
 * and static assets). Run: pnpm --filter @intently/hub-site run test:e2e
 * Devices: desktop Chrome and Safari, an Android phone, an iPhone and an iPad.
 *
 * E2E_GPU=1 (on a Mac) draws the planet on the graphics chip in the Chrome projects: minutes instead of
 * more than half an hour, and the flights at their real speed. It needs the full Chromium
 * (`pnpm exec playwright install chromium`), not only the headless shell.
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = 8790;

// WebGL on machines without a GPU (CI) needs SwiftShader allowed explicitly.
const chrome = process.env.E2E_GPU
	? { channel: 'chromium', launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } }
	: { launchOptions: { args: ['--enable-unsafe-swiftshader'] } };

export default defineConfig({
	testDir: './tests/e2e',
	timeout: 60_000,
	expect: { timeout: 10_000 },
	fullyParallel: true,
	// The live world renders in software in headless browsers: more workers starve each other.
	workers: 2,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'github' : [['list']],
	use: {
		baseURL: `http://127.0.0.1:${PORT}`,
		trace: 'retain-on-failure',
	},
	webServer: {
		command: `pnpm run build && pnpm exec wrangler dev --port ${PORT} --ip 127.0.0.1 --log-level error`,
		url: `http://127.0.0.1:${PORT}/`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000,
	},
	projects: [
		{
			name: 'desktop-chrome',
			use: {
				...devices['Desktop Chrome'],
				viewport: { width: 1440, height: 900 },
				...chrome,
			},
		},
		{ name: 'desktop-safari', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } } },
		{ name: 'android', use: { ...devices['Pixel 7'], ...chrome } },
		{ name: 'iphone', use: { ...devices['iPhone 14'] } },
		{ name: 'ipad', use: { ...devices['iPad (gen 7)'] } },
	],
});
