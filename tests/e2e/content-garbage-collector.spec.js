const { test, expect } = require("@playwright/test");

async function loadCollector(page) {
    await page.goto("/tests/fixtures/persistence.html");
    await page.waitForFunction(() =>
        typeof H2KContentGarbageCollector !== "undefined" &&
        typeof H2KContentReferenceScanner !== "undefined"
    );
}

async function runInDatabase(page, setup, verify) {
    return page.evaluate(async ({ setup, verify }) => {
        const name = "h2k-gc-test-" + crypto.randomUUID();
        const open = () => new Promise((resolve, reject) => {
            const request = indexedDB.open(name, 4);
            request.onupgradeneeded = () => {
                const db = request.result;
                for (const store of ["filesystems", "arrays", "contents", "contentPacks", "contentIndex"]) {
                    if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const db = await open();
        const seed = db.transaction(
            ["filesystems", "contents", "contentPacks", "contentIndex"], "readwrite"
        );
        for (const [key, value] of setup.filesystems || []) seed.objectStore("filesystems").put(value, key);
        for (const [key, value] of setup.contents || []) seed.objectStore("contents").put(value, key);
        for (const [key, value] of setup.contentPacks || []) seed.objectStore("contentPacks").put(value, key);
        for (const [key, value] of setup.contentIndex || []) seed.objectStore("contentIndex").put(value, key);
        await new Promise((resolve, reject) => {
            seed.oncomplete = resolve;
            seed.onerror = () => reject(seed.error);
            seed.onabort = () => reject(seed.error || new Error("seed aborted"));
        });
        db.close();

        const result = await H2KContentGarbageCollector.collect({
            openDatabase: open
        });
        const secondResult = await H2KContentGarbageCollector.collect({ openDatabase: open });
        const verifyDb = await open();
        const tx = verifyDb.transaction(
            ["filesystems", "contents", "contentPacks", "contentIndex"], "readonly"
        );
        const stores = {};
        await Promise.all(["filesystems", "contents", "contentPacks", "contentIndex"].map(storeName =>
            new Promise((resolve, reject) => {
                const request = tx.objectStore(storeName).openCursor();
                const rows = [];
                request.onerror = () => reject(request.error);
                request.onsuccess = () => {
                    const cursor = request.result;
                    if (!cursor) { stores[storeName] = rows; resolve(); return; }
                    rows.push([cursor.primaryKey, cursor.value]);
                    cursor.continue();
                };
            })
        ));
        await new Promise((resolve, reject) => {
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error("readback aborted"));
        });
        verifyDb.close();
        indexedDB.deleteDatabase(name);
        return { result, secondResult, stores };
    }, { setup, verify });
}

const record = (id, payload, encoding = "utf8") => ({
    recordVersion: 1,
    contentId: id,
    encoding,
    payload,
    byteLength: encoding === "utf8" ? new TextEncoder().encode(payload).byteLength : payload.byteLength,
    hashAlgorithm: null,
    hash: null
});
const snapshot = files => ({
    contentFormatVersion: 2,
    root: { type: "folder", files, folders: {} }
});
const fileRef = (id, locator, encoding = "utf8") => ({
    type: "file", contentId: id, contentEncoding: encoding, contentLocator: locator
});
const index = (id, locator, payload, encoding = "utf8") => ({
    contentId: id, locator, encoding,
    byteLength: encoding === "utf8" ? new TextEncoder().encode(payload).byteLength : payload.byteLength
});

test("GC retains live legacy content and mixed packs, removes dead data, and repairs missing live indexes", async ({ page }) => {
    await loadCollector(page);
    const legacyLocator = { kind: "legacy", contentId: "legacy-live" };
    const packLocator = { kind: "pack", packId: "mixed-pack", entryIndex: 0 };
    const liveLegacy = record("legacy-live", "keep legacy");
    const livePacked = record("packed-live", "keep packed");
    const deadPacked = record("packed-dead", "dead packed");
    const setup = {
        filesystems: [[0, snapshot({
            legacy: fileRef("legacy-live", legacyLocator),
            packed: fileRef("packed-live", packLocator)
        })]],
        contents: [
            ["legacy-live", liveLegacy],
            ["legacy-dead", record("legacy-dead", "dead legacy")]
        ],
        contentPacks: [
            ["mixed-pack", { packVersion: 1, packId: "mixed-pack", entries: [livePacked, deadPacked] }],
            ["dead-pack", { packVersion: 1, packId: "dead-pack", entries: [record("orphan", "orphan")] }]
        ],
        contentIndex: [
            ["legacy-live", index("legacy-live", legacyLocator, liveLegacy.payload)],
            ["legacy-dead", index("legacy-dead", { kind: "legacy", contentId: "legacy-dead" }, "dead legacy")],
            ["packed-dead", index("packed-dead", { kind: "pack", packId: "mixed-pack", entryIndex: 1 }, "dead packed")]
        ]
    };
    const output = await runInDatabase(page, setup, {});
    expect(output.result.status).toBe("collected");
    expect(output.result.deletedLegacyRecords).toBe(1);
    expect(output.result.deletedPacks).toBe(1);
    expect(output.result.deletedIndexEntries).toBe(2);
    expect(output.result.repairedIndexEntries).toBe(1);
    expect(output.secondResult.deletedLegacyRecords).toBe(0);
    expect(output.secondResult.deletedPacks).toBe(0);
    expect(output.secondResult.deletedIndexEntries).toBe(0);
    expect(output.secondResult.repairedIndexEntries).toBe(0);
    expect(output.stores.contents.map(row => row[0])).toEqual(["legacy-live"]);
    expect(output.stores.contentPacks.map(row => row[0])).toEqual(["mixed-pack"]);
    expect(output.stores.contentPacks[0][1].entries).toHaveLength(2);
    expect(output.stores.contentIndex.map(row => row[0]).sort()).toEqual(["legacy-live", "packed-live"]);
});

test("GC treats inline snapshots as roots but does not infer external content liveness", async ({ page }) => {
    await loadCollector(page);
    const setup = {
        filesystems: [[1, { root: { type: "folder", files: {
            old: { type: "file", content: "inline payload" }
        }, folders: {} } }]],
        contents: [["orphan", record("orphan", "orphan")]],
        contentPacks: [["orphan-pack", { packVersion: 1, packId: "orphan-pack", entries: [] }]],
        contentIndex: [["orphan", index("orphan", { kind: "legacy", contentId: "orphan" }, "orphan")]]
    };
    const output = await runInDatabase(page, setup, {});
    expect(output.result.status).toBe("collected");
    expect(output.stores.contents).toEqual([]);
    expect(output.stores.contentPacks).toEqual([]);
    expect(output.stores.contentIndex).toEqual([]);
});

test("GC aborts without sweeping when a live payload is missing", async ({ page }) => {
    await loadCollector(page);
    const locator = { kind: "legacy", contentId: "missing-payload" };
    const setup = {
        filesystems: [[0, snapshot({ live: fileRef("missing-payload", locator) })]],
        contents: [["unrelated", record("unrelated", "must survive")]],
        contentIndex: [["unrelated", index("unrelated", { kind: "legacy", contentId: "unrelated" }, "must survive")]]
    };
    const result = await page.evaluate(async setup => {
        const name = "h2k-gc-abort-" + crypto.randomUUID();
        const open = () => new Promise((resolve, reject) => {
            const request = indexedDB.open(name, 4);
            request.onupgradeneeded = () => {
                for (const store of ["filesystems", "contents", "contentPacks", "contentIndex"]) {
                    request.result.createObjectStore(store);
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const db = await open();
        const tx = db.transaction(["filesystems", "contents", "contentIndex"], "readwrite");
        tx.objectStore("filesystems").put(setup.filesystems[0][1], 0);
        tx.objectStore("contents").put(setup.contents[0][1], "unrelated");
        tx.objectStore("contentIndex").put(setup.contentIndex[0][1], "unrelated");
        await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
        db.close();
        let error = null;
        try { await H2KContentGarbageCollector.collect({ openDatabase: open }); }
        catch (caught) { error = caught.message; }
        const check = await open();
        const read = check.transaction(["contents", "contentIndex"], "readonly");
        const contents = await new Promise((resolve, reject) => {
            const request = read.objectStore("contents").getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const indexRows = await new Promise((resolve, reject) => {
            const request = read.objectStore("contentIndex").getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        check.close();
        indexedDB.deleteDatabase(name);
        return { error, contents, indexRows };
    }, setup);
    expect(result.error).toContain("Referenced legacy content is missing");
    expect(result.contents).toHaveLength(1);
    expect(result.indexRows).toHaveLength(1);
});

test("GC rejects a conflicting live index mapping and preserves all records", async ({ page }) => {
    await loadCollector(page);
    const expected = { kind: "legacy", contentId: "live" };
    const wrong = { kind: "legacy", contentId: "other" };
    const live = record("live", "payload");
    const setup = {
        filesystems: [[0, snapshot({ live: fileRef("live", expected) })]],
        contents: [["live", live], ["dead", record("dead", "dead")]],
        contentIndex: [["live", index("live", wrong, "payload")]]
    };
    const result = await page.evaluate(async setup => {
        const name = "h2k-gc-index-" + crypto.randomUUID();
        const open = () => new Promise((resolve, reject) => {
            const request = indexedDB.open(name, 4);
            request.onupgradeneeded = () => {
                for (const store of ["filesystems", "contents", "contentIndex", "contentPacks"]) {
                    request.result.createObjectStore(store);
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const db = await open();
        const tx = db.transaction(["filesystems", "contents", "contentIndex"], "readwrite");
        tx.objectStore("filesystems").put(setup.filesystems[0][1], 0);
        for (const [key, value] of setup.contents) tx.objectStore("contents").put(value, key);
        tx.objectStore("contentIndex").put(setup.contentIndex[0][1], "live");
        await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
        db.close();
        let error = null;
        try { await H2KContentGarbageCollector.collect({ openDatabase: open }); }
        catch (caught) { error = caught.message; }
        const check = await open();
        const read = check.transaction(["contents"], "readonly");
        const rows = await new Promise((resolve, reject) => {
            const request = read.objectStore("contents").getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        check.close();
        indexedDB.deleteDatabase(name);
        return { error, rows };
    }, setup);
    expect(result.error).toContain("Legacy content index identity mismatch");
    expect(result.rows).toHaveLength(2);
});

test("GC releases its maintenance admission after completion", async ({ page }) => {
    await loadCollector(page);
    const locator = { kind: "legacy", contentId: "live" };
    const live = record("live", "payload");
    const setup = {
        filesystems: [[0, snapshot({ live: fileRef("live", locator) })]],
        contents: [["live", live], ["dead", record("dead", "dead")]]
    };
    const output = await runInDatabase(page, setup, {});
    expect(output.result.deletedLegacyRecords).toBe(1);
    const barrier = await page.evaluate(() => ({
        active: H2KMaintenanceBarrier.active,
        accepting: H2KMaintenanceBarrier.accepting
    }));
    expect(barrier).toEqual({ active: 0, accepting: true });
});



test("GC aborts before sweeping when a live legacy record is malformed", async ({ page }) => {
    await loadCollector(page);
    const locator = { kind: "legacy", contentId: "live-corrupt" };
    const malformed = record("live-corrupt", "payload");
    malformed.byteLength += 7;
    const setup = {
        filesystems: [[0, snapshot({ live: fileRef("live-corrupt", locator) })]],
        contents: [["live-corrupt", malformed], ["dead", record("dead", "must survive")]],
        contentIndex: [["dead", index("dead", { kind: "legacy", contentId: "dead" }, "must survive")]]
    };
    const result = await page.evaluate(async setup => {
        const name = "h2k-gc-malformed-" + crypto.randomUUID();
        const open = () => new Promise((resolve, reject) => {
            const request = indexedDB.open(name, 4);
            request.onupgradeneeded = () => {
                for (const store of ["filesystems", "contents", "contentIndex", "contentPacks"]) {
                    request.result.createObjectStore(store);
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const db = await open();
        const seed = db.transaction(["filesystems", "contents", "contentIndex"], "readwrite");
        seed.objectStore("filesystems").put(setup.filesystems[0][1], 0);
        for (const [key, value] of setup.contents) seed.objectStore("contents").put(value, key);
        for (const [key, value] of setup.contentIndex) seed.objectStore("contentIndex").put(value, key);
        await new Promise((resolve, reject) => {
            seed.oncomplete = resolve;
            seed.onerror = () => reject(seed.error);
            seed.onabort = () => reject(seed.error || new Error("seed aborted"));
        });
        db.close();
        let error = null;
        try { await H2KContentGarbageCollector.collect({ openDatabase: open }); }
        catch (caught) { error = caught.message; }
        const check = await open();
        const tx = check.transaction(["contents", "contentIndex"], "readonly");
        const readAll = store => new Promise((resolve, reject) => {
            const request = tx.objectStore(store).getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const [contents, indexes] = await Promise.all([
            readAll("contents"), readAll("contentIndex")
        ]);
        await new Promise((resolve, reject) => {
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error("readback aborted"));
        });
        check.close();
        indexedDB.deleteDatabase(name);
        return { error, contents, indexes };
    }, setup);
    expect(result.error).toBeTruthy();
    expect(result.contents).toHaveLength(2);
    expect(result.indexes).toHaveLength(1);
});
