const { test, expect } = require("@playwright/test");

async function trackDatabaseDeletionCalls(page) {
    await page.addInitScript(() => {
        window.__H2K_DELETE_DATABASE_CALLS__ = 0;
        const originalDeleteDatabase = IDBFactory.prototype.deleteDatabase;
        IDBFactory.prototype.deleteDatabase = function (...args) {
            window.__H2K_DELETE_DATABASE_CALLS__++;
            return originalDeleteDatabase.apply(this, args);
        };
    });
}

async function seedSavedWorldMarker(page) {
    await page.goto("/tests/fixtures/persistence.html");
    await page.evaluate(() => new Promise((resolve, reject) => {
        const request = indexedDB.open("VirtualFileSystemDB", 4);
        request.onupgradeneeded = () => {
            const db = request.result;
            for (const store of ["filesystems", "arrays", "contents", "contentPacks", "contentIndex"]) {
                if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
            }
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const db = request.result;
            const transaction = db.transaction("arrays", "readwrite");
            transaction.objectStore("arrays").put(JSON.stringify(["preserve-me"]), "cities");
            transaction.oncomplete = () => {
                db.close();
                resolve();
            };
            transaction.onerror = () => reject(transaction.error);
        };
    }));
}

async function readSavedWorldMarker(page) {
    return page.evaluate(() => new Promise((resolve, reject) => {
        const request = indexedDB.open("VirtualFileSystemDB", 4);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const db = request.result;
            const transaction = db.transaction("arrays", "readonly");
            const get = transaction.objectStore("arrays").get("cities");
            get.onsuccess = () => resolve(get.result);
            get.onerror = () => reject(get.error);
            transaction.oncomplete = () => db.close();
        };
    }));
}

test("fresh-world data-fetch failure shows a named phase and retry guidance", async ({ page }) => {
    await trackDatabaseDeletionCalls(page);
    await page.route("**/data/locations.json", route => route.fulfill({
        status: 503,
        contentType: "application/json",
        body: "{}"
    }));

    await page.goto("/?testMode=1");
    await expect(page.locator("#startupErrorScreen")).toBeVisible();
    await expect(page.locator("#startupErrorPhase")).toHaveText("Loading world locations");
    await expect(page.locator("#startupErrorSummary")).toContainText("HTTP 503");
    await expect(page.locator("#startupErrorRetry")).toBeVisible();
    await expect(page.locator("#startupErrorScreen")).toContainText(
        "Your saved game data has not been deleted"
    );
    expect(await page.evaluate(() => window.__H2K_DELETE_DATABASE_CALLS__)).toBe(0);
});

test("saved-world restore failure preserves existing data across retry", async ({ page }) => {
    await trackDatabaseDeletionCalls(page);
    await seedSavedWorldMarker(page);

    await page.goto("/?testMode=1");
    await expect(page.locator("#startupErrorScreen")).toBeVisible();
    await expect(page.locator("#startupErrorPhase")).toHaveText("Restoring saved game data");
    expect(await readSavedWorldMarker(page)).toBe(JSON.stringify(["preserve-me"]));
    expect(await page.evaluate(() => window.__H2K_DELETE_DATABASE_CALLS__)).toBe(0);

    const navigation = page.waitForNavigation();
    await page.locator("#startupErrorRetry").click();
    await navigation;
    await expect(page.locator("#startupErrorScreen")).toBeVisible();
    await expect(page.locator("#startupErrorPhase")).toHaveText("Restoring saved game data");
    expect(await readSavedWorldMarker(page)).toBe(JSON.stringify(["preserve-me"]));
    expect(await page.evaluate(() => window.__H2K_DELETE_DATABASE_CALLS__)).toBe(0);
});
