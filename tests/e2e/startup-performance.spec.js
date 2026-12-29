const { test: base, expect } = require("@playwright/test");

let browserLaunchReport = null;

const test = base.extend({
    // Override the worker browser fixture so the diagnostic can measure launch
    // time separately from page navigation and game startup.
    browser: [async ({ playwright, browserName }, use) => {
        const launchOptions = {
            headless: process.env.H2K_HEADLESS !== "0"
        };
        if (process.env.H2K_BROWSER_CHANNEL) {
            launchOptions.channel = process.env.H2K_BROWSER_CHANNEL;
        }

        const launchStartedAt = performance.now();
        const browser = await playwright[browserName].launch(launchOptions);
        const browserLaunchMs = Math.round(performance.now() - launchStartedAt);

        browserLaunchReport = {
            browserName,
            channel: process.env.H2K_BROWSER_CHANNEL || "playwright-bundled",
            headless: launchOptions.headless,
            version: browser.version(),
            launchMs: browserLaunchMs,
            runner: process.env.GITHUB_RUNNER_NAME || null,
            os: process.env.OS || process.platform,
            architecture: process.env.PROCESSOR_ARCHITECTURE || null
        };
        console.log("[H2K PERF BROWSER]", JSON.stringify(browserLaunchReport));

        try {
            await use(browser);
        } finally {
            await browser.close();
        }
    }, { scope: "worker" }]
});

test("startup performance diagnostic — fresh world", async ({ page }, testInfo) => {
    const testStartedAt = performance.now();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push({
        message: error.message,
        stack: error.stack
    }));

    const navigationStartedAt = performance.now();
    await page.goto("/?testMode=1");
    const navigationMs = Math.round(performance.now() - navigationStartedAt);

    const heartbeat = setInterval(() => {
        console.log("[H2K PERF] Still waiting for fresh-world startup; elapsedMs=" +
            Math.round(performance.now() - testStartedAt));
    }, 10000);

    try {
        await page.waitForFunction(
            () => window.__H2K_TEST__?.isReady(),
            null,
            { timeout: 280000 }
        );
    } finally {
        clearInterval(heartbeat);
    }

    const browserReport = await page.evaluate(() => {
        const navigation = performance.getEntriesByType("navigation")[0];
        const resources = performance.getEntriesByType("resource");
        const events = window.__H2K_STARTUP_DIAGNOSTICS__?.events || [];
        const event = name => events.find(entry => entry.name === name) || null;
        const durationBetween = (startName, endName) => {
            const start = event(startName);
            const end = event(endName);
            return start && end
                ? Math.round(end.elapsedMs - start.elapsedMs)
                : null;
        };
        const fetches = events
            .filter(entry => entry.name.endsWith("-fetch-complete"))
            .map(completed => {
                const label = completed.name.replace("-fetch-complete", "");
                const started = event(label + "-fetch-start");
                return {
                    label,
                    durationMs: started
                        ? Math.round(completed.elapsedMs - started.elapsedMs)
                        : null,
                    itemCount: completed.details?.itemCount ?? null,
                    featureCount: completed.details?.featureCount ?? null
                };
            });
        const filesystem = event("filesystem-generation-complete");
        const email = event("email-population-complete");
        const worldPreparation = event("world-records-prepared");
        const mapSetup = event("map-and-dns-setup-complete");
        const firstFrame = event("first-game-frame");

        return {
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            hardwareConcurrency: navigator.hardwareConcurrency,
            deviceMemoryGb: navigator.deviceMemory || null,
            navigation: navigation ? {
                responseStartMs: Math.round(navigation.responseStart),
                domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
                loadEventMs: Math.round(navigation.loadEventEnd),
                transferSize: navigation.transferSize
            } : null,
            fetches,
            worldPreparationMs: worldPreparation?.details?.preparationMs ?? null,
            filesystem: filesystem?.details || null,
            email: email?.details || null,
            mapAndDnsSetupMs: durationBetween("map-setup-start", "map-and-dns-setup-complete"),
            firstFrameElapsedMs: firstFrame?.elapsedMs ?? null,
            phases: {
                initToWorldCheckMs: durationBetween("init-start", "indexeddb-world-check-complete"),
                worldCheckToFreshStartMs: durationBetween("indexeddb-world-check-complete", "fresh-world-start"),
                mapFetchMs: durationBetween("map-fetch-start", "map-fetch-complete"),
                mapAndDnsSetupMs: durationBetween("map-setup-start", "map-and-dns-setup-complete"),
                emailPopulationMs: email?.details?.populationMs ?? null,
                emailPersistenceMs: email?.details?.persistenceMs ?? null
            },
            resources: resources
                .filter(entry => entry.name.includes(".js") || entry.name.includes("/data/"))
                .map(entry => ({
                    resource: entry.name.split("/").slice(-2).join("/"),
                    type: entry.initiatorType,
                    durationMs: Math.round(entry.duration),
                    transferSize: entry.transferSize
                })),
            startupEvents: events
        };
    });

    const report = {
        diagnostic: "fresh-world-startup",
        project: testInfo.project.name,
        browserLaunch: browserLaunchReport,
        navigationMs,
        readyMs: Math.round(performance.now() - testStartedAt),
        browser: browserReport,
        pageErrors: pageErrors.filter(error => error.message !== "WebGL unavailable")
    };

    console.log("[H2K PERF REPORT]", JSON.stringify(report));
    expect(browserReport.startupEvents.some(event => event.name === "filesystem-generation-complete")).toBe(true);
    expect(browserReport.startupEvents.some(event => event.name === "first-game-frame")).toBe(true);
});
