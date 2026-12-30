const { test, expect } = require("@playwright/test");

async function loadPersistence(page) {
    await page.goto("/tests/fixtures/persistence.html");
    await page.waitForFunction(() =>
        typeof H2KMaintenanceBarrier !== "undefined" &&
        typeof H2K_resetGameData === "function"
    );
}

test("maintenance admission closes synchronously and reset waits for admitted work", async ({ page }) => {
    await loadPersistence(page);
    const result = await page.evaluate(async () => {
        let deleteCalls = 0;
        let finishDelete;
        indexedDB.deleteDatabase = () => {
            deleteCalls++;
            const request = {};
            finishDelete = () => request.onsuccess?.();
            return request;
        };
        window.player = { bruteWindow: [] };
        H2K_BRUTE_SAVE_PROMISE = Promise.resolve();
        const release = H2KMaintenanceBarrier.tryAcquire();
        const reset = H2K_resetGameData();
        const secondReset = H2K_resetGameData();
        const rejectedAfterClose = H2KMaintenanceBarrier.tryAcquire() === null;
        await Promise.resolve();
        const callsBeforeRelease = deleteCalls;
        release();
        while (!finishDelete) await new Promise(resolve => setTimeout(resolve, 0));
        finishDelete();
        const outcome = await reset;
        return {
            samePromise: reset === secondReset,
            rejectedAfterClose,
            callsBeforeRelease,
            callsAfterRelease: deleteCalls,
            outcome: outcome.status,
            activeAfterRelease: H2KMaintenanceBarrier.active
        };
    });
    expect(result).toEqual({
        samePromise: true,
        rejectedAfterClose: true,
        callsBeforeRelease: 0,
        callsAfterRelease: 1,
        outcome: "deleted",
        activeAfterRelease: 0
    });
});

test("maintenance admission is rejected after reset begins", async ({ page }) => {
    await loadPersistence(page);
    const result = await page.evaluate(async () => {
        let finishDelete;
        indexedDB.deleteDatabase = () => {
            const request = {};
            finishDelete = () => request.onsuccess?.();
            return request;
        };
        window.player = { bruteWindow: [] };
        H2K_BRUTE_SAVE_PROMISE = Promise.resolve();
        const reset = H2K_resetGameData();
        const release = H2KMaintenanceBarrier.tryAcquire();
        while (!finishDelete) await new Promise(resolve => setTimeout(resolve, 0));
        finishDelete();
        await reset;
        return { acquired: typeof release === "function", active: H2KMaintenanceBarrier.active };
    });
    expect(result).toEqual({ acquired: false, active: 0 });
});

test("a failed reset drain prevents database deletion", async ({ page }) => {
    await loadPersistence(page);
    const result = await page.evaluate(async () => {
        let deleteCalls = 0;
        indexedDB.deleteDatabase = () => { deleteCalls++; return {}; };
        window.player = { bruteWindow: [] };
        H2K_BRUTE_SAVE_PROMISE = Promise.reject(new Error("checkpoint failure"));
        try {
            await H2K_resetGameData();
            return { rejected: false, deleteCalls };
        } catch (error) {
            return { rejected: error.message === "checkpoint failure", deleteCalls };
        }
    });
    expect(result).toEqual({ rejected: true, deleteCalls: 0 });
});
