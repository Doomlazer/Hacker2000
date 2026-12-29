const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
    testDir: "./tests/e2e",
    timeout: 300000,
    expect: { timeout: 15000 },
    fullyParallel: false,
    workers: 1,
    reporter: "list",
    use: {
        baseURL: "http://127.0.0.1:4173",
        browserName: "chromium",
        launchOptions: {
            headless: process.env.H2K_HEADLESS !== "0",
            ...(process.env.H2K_BROWSER_CHANNEL
                ? { channel: process.env.H2K_BROWSER_CHANNEL }
                : {})
        }
    },
    webServer: {
        command: "node tests/server.js",
        url: "http://127.0.0.1:4173",
        reuseExistingServer: !process.env.CI,
        timeout: 30000
    }
});
