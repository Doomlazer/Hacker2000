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

test("a failed brute checkpoint does not prevent destructive reset", async ({ page }) => {
    await loadPersistence(page);
    const result = await page.evaluate(async () => {
        let deleteCalls = 0;
        indexedDB.deleteDatabase = () => {
            deleteCalls++;
            const request = {};
            queueMicrotask(() => request.onsuccess?.());
            return request;
        };
        window.player = { bruteWindow: [] };
        H2K_BRUTE_SAVE_PROMISE = Promise.reject(new Error("checkpoint failure"));
        const outcome = await H2K_resetGameData();
        return { status: outcome.status, deleteCalls };
    });
    expect(result).toEqual({ status: "deleted", deleteCalls: 1 });
});

test("a rejected reset can be retried instead of reusing a poisoned promise", async ({ page }) => {
    await loadPersistence(page);
    const result = await page.evaluate(async () => {
        let deleteCalls = 0;
        indexedDB.deleteDatabase = () => {
            deleteCalls++;
            if (deleteCalls === 1) throw new Error("temporary delete failure");
            const request = {};
            queueMicrotask(() => request.onsuccess?.());
            return request;
        };
        window.player = { bruteWindow: [] };
        H2K_BRUTE_SAVE_PROMISE = Promise.resolve();
        let firstRejected = false;
        try { await H2K_resetGameData(); }
        catch (error) { firstRejected = error.message === "temporary delete failure"; }
        const second = await H2K_resetGameData();
        return { firstRejected, secondStatus: second.status, deleteCalls };
    });
    expect(result).toEqual({
        firstRejected: true,
        secondStatus: "deleted",
        deleteCalls: 2
    });
});
