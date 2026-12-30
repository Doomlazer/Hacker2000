const { test, expect } = require("@playwright/test");

async function installTemporaryFilesystemDatabase(page, dbName) {
    await page.goto("/tests/fixtures/persistence.html");
    await page.waitForFunction(() => typeof FileSystem !== "undefined" &&
        typeof H2KContentRepository !== "undefined");
    return page.evaluate(async name => {
        const originalOpenDatabase = FileSystem.openDatabase;
        const originalGate = H2K_PERSISTENCE_DISABLED;
        window.__h2kOriginalPersistenceState = { originalOpenDatabase, originalGate };
        window.__h2kTemporaryDatabaseConnections = new Set();
        const openTestDatabase = () => new Promise((resolve, reject) => {
            const request = indexedDB.open(name, 1);
            request.onupgradeneeded = () => {
                request.result.createObjectStore("filesystems");
                request.result.createObjectStore("contents");
                const packs = request.result.createObjectStore("contentPacks");
                packs.createIndex("byContentId", "contentIds", { unique: false, multiEntry: true });
                request.result.createObjectStore("contentIndex");
            };
            request.onsuccess = () => {
                const db = request.result;
                window.__h2kTemporaryDatabaseConnections.add(db);
                db.addEventListener("close", () => window.__h2kTemporaryDatabaseConnections.delete(db), { once: true });
                resolve(db);
            };
            request.onerror = () => reject(request.error);
        });
        FileSystem.openDatabase = openTestDatabase;
        H2K_PERSISTENCE_DISABLED = false;
        return { isolated: true };
    }, dbName);
}

async function cleanupTemporaryFilesystemDatabase(page, dbName) {
    await page.evaluate(async name => {
        // Close admission before draining so no late test save can race teardown.
        H2K_PERSISTENCE_DISABLED = true;
        await FileSystem.drainPersistence();
        for (const db of window.__h2kTemporaryDatabaseConnections || []) db.close();
        window.__h2kTemporaryDatabaseConnections?.clear();
        await new Promise((resolve, reject) => {
            const request = indexedDB.deleteDatabase(name);
            const timeout = setTimeout(() => reject(new Error(
                "Timed out deleting temporary filesystem database; a connection remained open."
            )), 10000);
            request.onsuccess = () => {
                clearTimeout(timeout);
                resolve();
            };
            request.onerror = () => {
                clearTimeout(timeout);
                reject(request.error);
            };
            // A blocked notification is advisory: close() may still be waiting
            // for an already-running transaction. Keep waiting for success.
            request.onblocked = () => {};
        });
        const original = window.__h2kOriginalPersistenceState;
        if (original) {
            FileSystem.openDatabase = original.originalOpenDatabase;
            H2K_PERSISTENCE_DISABLED = original.originalGate;
            delete window.__h2kOriginalPersistenceState;
        }
    }, dbName);
}

test("fresh-world content saves avoid per-payload index and legacy reads", async ({ page }) => {
    const dbName = "__h2k_fresh_world_index_fast_path__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const originalGet = IDBObjectStore.prototype.get;
        const originalGetKey = IDBIndex.prototype.getKey;
        const reads = { contentIndex: 0, contents: 0, packIndex: 0 };
        IDBObjectStore.prototype.get = function (...args) {
            if (this.name === "contentIndex") reads.contentIndex++;
            if (this.name === "contents") reads.contents++;
            return originalGet.apply(this, args);
        };
        IDBIndex.prototype.getKey = function (...args) {
            if (this.name === "byContentId") reads.packIndex++;
            return originalGetKey.apply(this, args);
        };
        const make = (nodeID, content) => {
            const fs = new FileSystem(nodeID);
            fs.root.files["value.txt"] = {
                type: "file", name: "value.txt", owner: 0, extension: "txt",
                size: content.length, attributes: {}, permissions: {}, content
            };
            return fs;
        };
        try {
            await FileSystem.saveMany([make("fast-path-a", "same immutable payload")]);
            const firstSaveReads = { ...reads };
            await FileSystem.saveMany([make("fast-path-b", "same immutable payload")]);
            const secondSaveReads = { ...reads };
            const loaded = await FileSystem.loadMany(["fast-path-a", "fast-path-b"]);
            const packs = await H2KIndexedDB.withTransactionStores(
                ["contentPacks"], "readonly",
                (stores, transaction, setResult, fail) => {
                    const request = stores.contentPacks.getAll();
                    request.onsuccess = () => setResult(request.result);
                    request.onerror = () => fail(request.error);
                },
                () => FileSystem.openDatabase()
            );
            return {
                firstSaveReads,
                secondSaveReads: {
                    contentIndex: secondSaveReads.contentIndex - firstSaveReads.contentIndex,
                    contents: secondSaveReads.contents - firstSaveReads.contents,
                    packIndex: secondSaveReads.packIndex - firstSaveReads.packIndex
                },
                contents: loaded.map(fs => fs.root.files["value.txt"].content),
                contentIds: loaded.map(fs => fs.root.files["value.txt"].contentId),
                packCount: packs.length,
                storedPayloadCount: packs.reduce((count, pack) =>
                    count + pack.entries.filter(entry => entry !== null && entry !== undefined).length, 0)
            };
        } finally {
            IDBObjectStore.prototype.get = originalGet;
            IDBIndex.prototype.getKey = originalGetKey;
        }
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.firstSaveReads).toEqual({ contentIndex: 0, contents: 0, packIndex: 0 });
    expect(result.secondSaveReads).toEqual({ contentIndex: 0, contents: 0, packIndex: 1 });
    expect(result.contents).toEqual(["same immutable payload", "same immutable payload"]);
    expect(result.contentIds[0]).toBe(result.contentIds[1]);
    expect(result.packCount).toBe(1);
    expect(result.storedPayloadCount).toBe(1);
});

test("fresh-world pack-index resolution retains full-payload collision handling", async ({ page }) => {
    const dbName = "__h2k_fresh_world_index_collision__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const originalPrepare = H2KContentRepository.preparePayload;
        const collisionId = "sha256:forced-fresh-world-collision";
        H2KContentRepository.preparePayload = async (payload, encoding, digest) => {
            const prepared = await originalPrepare.call(H2KContentRepository, payload, encoding, digest);
            if (payload === "collision-first" || payload === "collision-second") {
                prepared.contentId = collisionId;
            }
            return prepared;
        };
        const make = (nodeID, content) => {
            const fs = new FileSystem(nodeID);
            fs.root.files["value.txt"] = {
                type: "file", name: "value.txt", owner: 0, extension: "txt",
                size: content.length, attributes: {}, permissions: {}, content
            };
            return fs;
        };
        try {
            await FileSystem.saveMany([make("fast-collision-a", "collision-first")]);
            await FileSystem.saveMany([make("fast-collision-b", "collision-second")]);
            const loaded = await FileSystem.loadMany(["fast-collision-a", "fast-collision-b"]);
            const snapshots = await H2KIndexedDB.withTransactionStores(
                ["filesystems"], "readonly",
                (stores, transaction, setResult, fail) => {
                    const first = stores.filesystems.get("fast-collision-a");
                    const second = stores.filesystems.get("fast-collision-b");
                    first.onerror = () => fail(first.error);
                    second.onerror = () => fail(second.error);
                    let pending = 2;
                    const values = [];
                    const finish = () => { if (--pending === 0) setResult(values); };
                    first.onsuccess = () => { values[0] = first.result; finish(); };
                    second.onsuccess = () => { values[1] = second.result; finish(); };
                },
                () => FileSystem.openDatabase()
            );
            return loaded.map((fs, index) => ({
                content: fs.root.files["value.txt"].content,
                contentId: snapshots[index].root.files["value.txt"].contentId
            }));
        } finally {
            H2KContentRepository.preparePayload = originalPrepare;
        }
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.map(item => item.content)).toEqual(["collision-first", "collision-second"]);
    expect(result[0].contentId).toBe("sha256:forced-fresh-world-collision");
    expect(result[1].contentId).toBe("sha256:forced-fresh-world-collision~1");
});

test("production batch save atomically persists 50 filesystems and deduplicates content across nodes", async ({ page }) => {
    const dbName = "__h2k_production_content_batch_save__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const filesystems = Array.from({ length: 50 }, (_, index) => {
            const fs = new FileSystem("batch-node-" + index);
            fs.root.files["shared.txt"] = {
                type: "file", name: "shared.txt", owner: 0, extension: "txt",
                size: 14, attributes: {}, permissions: {}, content: "shared-payload"
            };
            for (const suffix of ["a", "b", "c"]) {
                const name = "local-" + suffix + ".txt";
                const content = "node-" + index + "-" + suffix;
                fs.root.files[name] = {
                    type: "file", name, owner: 0, extension: "txt",
                    size: content.length, attributes: {}, permissions: {}, content
                };
            }
            return fs;
        });
        let timing = null;
        await FileSystem.saveMany(filesystems, {
            onTiming: metrics => { timing = metrics; }
        });
        const gc = await H2KContentGarbageCollector.collect({
            openDatabase: () => FileSystem.openDatabase()
        });
        const loaded = await FileSystem.loadMany(filesystems.map(fs => fs.nodeID));
        const records = await H2KIndexedDB.withTransactionStores(
            ["filesystems", "contentIndex", "contentPacks"], "readonly",
            (stores, transaction, setResult, fail) => {
                const snapshots = stores.filesystems.getAll();
                const keys = stores.filesystems.getAllKeys();
                const indexes = stores.contentIndex.getAll();
                const packs = stores.contentPacks.getAll();
                const value = {};
                let pending = 4;
                const finish = () => { if (--pending === 0) setResult(value); };
                snapshots.onsuccess = () => { value.snapshots = snapshots.result; finish(); };
                keys.onsuccess = () => { value.keys = keys.result; finish(); };
                indexes.onsuccess = () => { value.indexes = indexes.result; finish(); };
                packs.onsuccess = () => { value.packs = packs.result; finish(); };
                snapshots.onerror = () => fail(snapshots.error);
                keys.onerror = () => fail(keys.error);
                indexes.onerror = () => fail(indexes.error);
                packs.onerror = () => fail(packs.error);
            },
            () => FileSystem.openDatabase()
        );
        const snapshotsByNode = new Map(records.keys.map((nodeID, index) =>
            [nodeID, records.snapshots[index]]
        ));
        const shared = filesystems.map(fs => snapshotsByNode.get(fs.nodeID).root.files["shared.txt"]);
        return {
            timing,
            loadedCount: loaded.length,
            snapshotCount: records.snapshots.length,
            gcStatus: gc.status,
            sharedContent: loaded.every(fs => fs.root.files["shared.txt"].content === "shared-payload"),
            sharedContentIds: [...new Set(shared.map(file => file.contentId))].length,
            sharedLocators: [...new Set(shared.map(file =>
                file.contentLocator.kind === "legacy"
                    ? "legacy:" + file.contentLocator.contentId
                    : file.contentLocator.packId + ":" + file.contentLocator.entryIndex
            ))].length,
            packSizes: records.packs.map(pack => pack.entries.length),
            localContents: loaded.every((fs, index) =>
                ["a", "b", "c"].every(suffix =>
                    fs.root.files["local-" + suffix + ".txt"].content === "node-" + index + "-" + suffix
                )
            )
        };
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.timing.filesystemCount).toBe(50);
    expect(result.timing.transaction).not.toBeNull();
    expect(result.timing.transaction.preparedEntryCount).toBe(200);
    expect(result.timing.transaction.payloadGroupCount).toBe(151);
    expect(result.timing.transaction.contentIndexLookupCount).toBe(151);
    expect(result.timing.transaction.contentIndexWriteCount).toBe(0);
    expect(result.timing.transaction.packWriteCount).toBeGreaterThan(1);
    expect(result.timing.transaction.filesystemPutCount).toBe(50);
    expect(result.timing.transaction.databaseOpenMs).toBeGreaterThanOrEqual(0);
    expect(result.timing.transaction.payloadResolutionWallMs).toBeGreaterThan(0);
    expect(result.timing.transaction.filesystemPutWallMs).toBeGreaterThan(0);
    expect(result.loadedCount).toBe(50);
    expect(result.snapshotCount).toBe(50);
    expect(result.gcStatus).toBe("collected");
    expect(result.sharedContent).toBe(true);
    expect(result.sharedContentIds).toBe(1);
    expect(result.sharedLocators).toBe(1);
    expect(result.packSizes.length).toBeGreaterThan(1);
    expect(result.packSizes.every(size => size <= 128)).toBe(true);
    expect(result.localContents).toBe(true);
});

test("batch save preserves legacy reuse and resolves true hash collisions across nodes", async ({ page }) => {
    const dbName = "__h2k_production_content_batch_collisions__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const originalPrepare = H2KContentRepository.preparePayload;
        const legacyPrepared = await originalPrepare.call(H2KContentRepository, "legacy-payload", "utf8");
        const legacyId = "sha256:legacy-reuse";
        const collisionId = "sha256:forced-batch-collision";
        await H2KIndexedDB.withTransactionStores(
            ["contents"], "readwrite",
            (stores, transaction, setResult, fail) => {
                const request = stores.contents.put(
                    Object.assign({}, legacyPrepared.record, { contentId: legacyId }),
                    legacyId
                );
                request.onsuccess = () => setResult(true);
                request.onerror = () => fail(request.error);
            },
            () => FileSystem.openDatabase()
        );
        H2KContentRepository.preparePayload = async (payload, encoding, digest) => {
            const prepared = await originalPrepare.call(H2KContentRepository, payload, encoding, digest);
            if (payload === "legacy-payload") prepared.contentId = legacyId;
            if (payload === "collision-a" || payload === "collision-b") prepared.contentId = collisionId;
            return prepared;
        };
        try {
            const filesystems = [
                ["legacy-batch-node", "legacy-payload"],
                ["collision-batch-a", "collision-a"],
                ["collision-batch-b", "collision-b"],
                ["collision-batch-c", "collision-b"]
            ].map(([nodeID, content]) => {
                const fs = new FileSystem(nodeID);
                fs.root.files["value.txt"] = {
                    type: "file", name: "value.txt", owner: 0, extension: "txt",
                    size: content.length, attributes: {}, permissions: {}, content
                };
                return fs;
            });
            await FileSystem.saveMany(filesystems);
            const loaded = await FileSystem.loadMany(filesystems.map(fs => fs.nodeID));
            const stored = await FileSystem.withTransaction(
                "readonly",
                (store, transaction, setResult, fail) => {
                    const keys = store.getAllKeys();
                    const values = store.getAll();
                    let pending = 2;
                    const result = {};
                    const finish = () => { if (--pending === 0) setResult(result); };
                    keys.onsuccess = () => { result.keys = keys.result; finish(); };
                    values.onsuccess = () => { result.values = values.result; finish(); };
                    keys.onerror = () => fail(keys.error);
                    values.onerror = () => fail(values.error);
                }
            );
            const byNode = new Map(stored.keys.map((nodeID, index) => [nodeID, stored.values[index]]));
            const persistedFiles = filesystems.map(fs => byNode.get(fs.nodeID).root.files["value.txt"]);
            return {
                contents: loaded.map(fs => fs.root.files["value.txt"].content),
                contentIds: persistedFiles.map(file => file.contentId),
                locatorKinds: persistedFiles.map(file => file.contentLocator.kind)
            };
        } finally {
            H2KContentRepository.preparePayload = originalPrepare;
        }
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.contents).toEqual(["legacy-payload", "collision-a", "collision-b", "collision-b"]);
    expect(result.contentIds[0]).toBe("sha256:legacy-reuse");
    expect(result.locatorKinds[0]).toBe("legacy");
    expect(result.contentIds[1]).toBe("sha256:forced-batch-collision");
    expect(result.contentIds[2]).toBe("sha256:forced-batch-collision~1");
    expect(result.contentIds[3]).toBe(result.contentIds[2]);
    expect(result.locatorKinds.slice(1)).toEqual(["pack", "pack", "pack"]);
});

test("production batch save aborts all filesystem and content writes when one snapshot fails", async ({ page }) => {
    const dbName = "__h2k_production_content_batch_atomicity__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const originalPrepare = H2KContentRepository.prepareFilesystemSnapshot;
        H2KContentRepository.prepareFilesystemSnapshot = async root => {
            const plan = await originalPrepare.call(H2KContentRepository, root);
            if (root.name === "reject-this-snapshot") {
                return {
                    preparedEntries: plan.preparedEntries,
                    buildSnapshot() { throw new Error("injected batch snapshot failure"); }
                };
            }
            return plan;
        };
        try {
            const filesystems = ["batch-atomic-a", "batch-atomic-b", "batch-atomic-c"].map((nodeID, index) => {
                const fs = new FileSystem(nodeID);
                fs.root.name = index === 1 ? "reject-this-snapshot" : "C:";
                fs.root.files["value.txt"] = {
                    type: "file", name: "value.txt", owner: 0, extension: "txt",
                    size: 10, attributes: {}, permissions: {}, content: "payload-" + index
                };
                return fs;
            });
            const rejected = await FileSystem.saveMany(filesystems).then(
                () => false,
                error => error.message === "injected batch snapshot failure"
            );
            const counts = await H2KIndexedDB.withTransactionStores(
                ["filesystems", "contents", "contentIndex", "contentPacks"], "readonly",
                (stores, transaction, setResult, fail) => {
                    const requests = [
                        stores.filesystems.count(), stores.contents.count(),
                        stores.contentIndex.count(), stores.contentPacks.count()
                    ];
                    const values = [];
                    let pending = requests.length;
                    requests.forEach((request, index) => {
                        request.onsuccess = () => {
                            values[index] = request.result;
                            if (--pending === 0) setResult(values);
                        };
                        request.onerror = () => fail(request.error);
                    });
                },
                () => FileSystem.openDatabase()
            );
            return { rejected, counts };
        } finally {
            H2KContentRepository.prepareFilesystemSnapshot = originalPrepare;
        }
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.rejected).toBe(true);
    expect(result.counts).toEqual([0, 0, 0, 0]);
});

test("batch saves hold every node queue lane until the shared transaction completes", async ({ page }) => {
    const dbName = "__h2k_production_content_batch_ordering__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const originalPrepare = H2KContentRepository.prepareFilesystemSnapshot;
        let releaseFirst;
        let releaseBatch;
        let firstStartedResolve;
        let batchStartedResolve;
        let laterStarted = false;
        const firstStarted = new Promise(resolve => { firstStartedResolve = resolve; });
        const batchStarted = new Promise(resolve => { batchStartedResolve = resolve; });
        const firstGate = new Promise(resolve => { releaseFirst = resolve; });
        const batchGate = new Promise(resolve => { releaseBatch = resolve; });
        H2KContentRepository.prepareFilesystemSnapshot = async root => {
            const content = root.files["value.txt"].content;
            if (content === "older") {
                firstStartedResolve();
                await firstGate;
            } else if (content === "batch") {
                batchStartedResolve();
                await batchGate;
            } else if (content === "later") {
                laterStarted = true;
            }
            return originalPrepare.call(H2KContentRepository, root);
        };
        const make = (nodeID, content) => {
            const fs = new FileSystem(nodeID);
            fs.root.files["value.txt"] = {
                type: "file", name: "value.txt", owner: 0, extension: "txt",
                size: content.length, attributes: {}, permissions: {}, content
            };
            return fs;
        };
        try {
            const older = make("ordered-batch-a", "older");
            const batchA = make("ordered-batch-a", "batch");
            const batchB = make("ordered-batch-b", "batch");
            const firstSave = older.save();
            await firstStarted;
            const batchSave = FileSystem.saveMany([batchA, batchB]);
            releaseFirst();
            await batchStarted;
            const later = make("ordered-batch-a", "later");
            const laterSave = later.save();
            await Promise.resolve();
            const laterStartedBeforeBatchCommit = laterStarted;
            releaseBatch();
            await Promise.all([firstSave, batchSave, laterSave]);
            const finalA = await FileSystem.load("ordered-batch-a");
            const finalB = await FileSystem.load("ordered-batch-b");
            return {
                laterStartedBeforeBatchCommit,
                finalA: finalA.root.files["value.txt"].content,
                finalB: finalB.root.files["value.txt"].content
            };
        } finally {
            releaseFirst();
            releaseBatch();
            H2KContentRepository.prepareFilesystemSnapshot = originalPrepare;
        }
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.laterStartedBeforeBatchCommit).toBe(false);
    expect(result.finalA).toBe("later");
    expect(result.finalB).toBe("batch");
});

test("DELETEALL drain waits for every admitted batch lane and blocks its transaction", async ({ page }) => {
    const dbName = "__h2k_production_content_batch_deleteall__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const originalPrepare = H2KContentRepository.prepareFilesystemSnapshot;
        let release;
        let startedResolve;
        const started = new Promise(resolve => { startedResolve = resolve; });
        const gate = new Promise(resolve => { release = resolve; });
        H2KContentRepository.prepareFilesystemSnapshot = async root => {
            startedResolve();
            await gate;
            return originalPrepare.call(H2KContentRepository, root);
        };
        try {
            const filesystems = ["batch-reset-a", "batch-reset-b"].map(nodeID => {
                const fs = new FileSystem(nodeID);
                fs.root.files["value.txt"] = {
                    type: "file", name: "value.txt", owner: 0, extension: "txt",
                    size: 4, attributes: {}, permissions: {}, content: "data"
                };
                return fs;
            });
            const save = FileSystem.saveMany(filesystems);
            await started;
            H2K_PERSISTENCE_DISABLED = true;
            let drained = false;
            const drain = FileSystem.drainPersistence().then(() => { drained = true; });
            await Promise.resolve();
            const waitedForPreparation = !drained;
            release();
            const rejected = await save.then(() => false, () => true);
            await drain;
            const count = await FileSystem.withTransaction("readonly", (store, transaction, setResult, fail) => {
                const request = store.count();
                request.onsuccess = () => setResult(request.result);
                request.onerror = () => fail(request.error);
            });
            return { waitedForPreparation, rejected, drained, count };
        } finally {
            release();
            H2K_PERSISTENCE_DISABLED = false;
            H2KContentRepository.prepareFilesystemSnapshot = originalPrepare;
        }
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.waitedForPreparation).toBe(true);
    expect(result.rejected).toBe(true);
    expect(result.drained).toBe(true);
    expect(result.count).toBe(0);
});

test("production FileSystem save and load use content references while retaining legacy reads", async ({ page }) => {
    const dbName = "__h2k_production_content_save_load__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const makeFile = (content, owner = 0) => ({
            type: "file", name: "note.txt", owner, extension: "txt",
            size: content.length, attributes: {}, permissions: {}, content
        });
        const fs = new FileSystem("content-node");
        fs.root.files["note.txt"] = makeFile("new content");
        await fs.save();

        const stored = await H2KIndexedDB.withTransactionStores(
            ["filesystems", "contents", "contentPacks"], "readonly",
            (stores, transaction, setResult, fail) => {
                const fsRequest = stores.filesystems.get("content-node");
                const contentRequest = stores.contents.getAll();
                const packsRequest = stores.contentPacks.getAll();
                const values = {};
                let count = 0;
                const finish = () => { if (++count === 3) setResult(values); };
                fsRequest.onsuccess = () => { values.snapshot = fsRequest.result; finish(); };
                contentRequest.onsuccess = () => { values.contents = contentRequest.result; finish(); };
                packsRequest.onsuccess = () => { values.packs = packsRequest.result; finish(); };
                fsRequest.onerror = () => fail(fsRequest.error);
                contentRequest.onerror = () => fail(contentRequest.error);
                packsRequest.onerror = () => fail(packsRequest.error);
            },
            () => FileSystem.openDatabase()
        );

        const loaded = await FileSystem.load("content-node");
        await FileSystem.withTransaction("readwrite", (store, transaction) => {
            store.put({
                root: {
                    type: "folder", name: "C:", owner: 0, files: {
                        "legacy.txt": makeFile("legacy content")
                    }, folders: {}
                }
            }, "legacy-node");
        });
        const legacy = await FileSystem.load("legacy-node");

        return {
            formatVersion: stored.snapshot.contentFormatVersion,
            hasInlineContent: Object.prototype.hasOwnProperty.call(
                stored.snapshot.root.files["note.txt"], "content"
            ),
            contentId: stored.snapshot.root.files["note.txt"].contentId,
            locator: stored.snapshot.root.files["note.txt"].contentLocator,
            contentCount: stored.contents.length,
            packCount: stored.packs.length,
            loadedContent: loaded.root.files["note.txt"].content,
            legacyContent: legacy.root.files["legacy.txt"].content
        };
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.formatVersion).toBe(2);
    expect(result.hasInlineContent).toBe(false);
    expect(result.contentId).toMatch(/^sha256:/);
    expect(result.contentCount).toBe(0);
    expect(result.packCount).toBe(1);
    expect(result.locator.kind).toBe("pack");
    expect(result.loadedContent).toBe("new content");
    expect(result.legacyContent).toBe("legacy content");
});

test("production saves preserve copy-on-write divergence across computers and same-computer entries", async ({ page }) => {
    const dbName = "__h2k_production_content_divergence__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const file = (name, content, owner) => ({
            type: "file", name, owner, extension: "txt", size: content.length,
            attributes: {}, permissions: {}, content
        });
        const a = new FileSystem("computer-a");
        a.root.files["original.txt"] = file("original.txt", "shared bytes", 10);
        a.root.files["copy.txt"] = file("copy.txt", "shared bytes", 20);
        const b = new FileSystem("computer-b");
        b.root.files["original.txt"] = file("original.txt", "shared bytes", 30);
        await Promise.all([a.save(), b.save()]);

        const before = await H2KIndexedDB.withTransactionStores(
            ["filesystems"], "readonly",
            (stores, transaction, setResult) => {
                const reqA = stores.filesystems.get("computer-a");
                const reqB = stores.filesystems.get("computer-b");
                const values = {};
                let count = 0;
                const finish = () => { if (++count === 2) setResult(values); };
                reqA.onsuccess = () => { values.a = reqA.result; finish(); };
                reqB.onsuccess = () => { values.b = reqB.result; finish(); };
            },
            () => FileSystem.openDatabase()
        );
        const oldAId = before.a.root.files["original.txt"].contentId;
        const oldCopyId = before.a.root.files["copy.txt"].contentId;
        const oldBId = before.b.root.files["original.txt"].contentId;

        a.root.files["original.txt"].content = "computer A changed it";
        await a.save();
        const loadedA = await FileSystem.load("computer-a");
        const loadedB = await FileSystem.load("computer-b");

        const after = await H2KIndexedDB.withTransactionStores(
            ["filesystems"], "readonly",
            (stores, transaction, setResult) => {
                const req = stores.filesystems.get("computer-a");
                req.onsuccess = () => setResult(req.result);
            },
            () => FileSystem.openDatabase()
        );
        return {
            initiallyShared: oldAId === oldCopyId && oldAId === oldBId,
            divergedA: after.root.files["original.txt"].contentId !== oldAId,
            copyRetainedOriginal: after.root.files["copy.txt"].contentId === oldCopyId,
            computerBRetainedOriginal: oldBId === oldAId,
            aOriginal: loadedA.root.files["original.txt"].content,
            aCopy: loadedA.root.files["copy.txt"].content,
            bOriginal: loadedB.root.files["original.txt"].content
        };
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.initiallyShared).toBe(true);
    expect(result.divergedA).toBe(true);
    expect(result.copyRetainedOriginal).toBe(true);
    expect(result.computerBRetainedOriginal).toBe(true);
    expect(result.aOriginal).toBe("computer A changed it");
    expect(result.aCopy).toBe("shared bytes");
    expect(result.bOriginal).toBe("shared bytes");
});

test("loadMany hydrates referenced and legacy filesystems in requested sparse order", async ({ page }) => {
    const dbName = "__h2k_production_content_load_many__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        window.H2K_CONTENT_PROFILE_ENABLED = true;
        const make = (id, content) => {
            const fs = new FileSystem(id);
            fs.root.files["value.txt"] = {
                type: "file", name: "value.txt", owner: 0, extension: "txt",
                size: content.length, attributes: {}, permissions: {}, content
            };
            return fs;
        };
        await make(8, "eight").save();
        await make(2, "two").save();
        await FileSystem.withTransaction("readwrite", store => {
            store.put({
                root: {
                    type: "folder", name: "C:", owner: 0,
                    files: {
                        "value.txt": {
                            type: "file", name: "value.txt", owner: 0, extension: "txt",
                            size: 6, attributes: {}, permissions: {}, content: "legacy"
                        }
                    },
                    folders: {}
                }
            }, 99);
        });

        const diagnostics = await H2KIndexedDB.withTransactionStores(
            ["filesystems", "contents"], "readonly",
            (stores, transaction, setResult, fail) => {
                const snapshots = {};
                const contentRecords = {};
                let pending = 3;
                const finish = () => { if (--pending === 0) setResult({ snapshots, contentRecords }); };
                for (const nodeID of [2, 8]) {
                    const request = stores.filesystems.get(nodeID);
                    request.onsuccess = () => {
                        const snapshot = request.result;
                        const file = snapshot?.root?.files?.["value.txt"];
                        snapshots[nodeID] = {
                            formatVersion: snapshot?.contentFormatVersion ?? null,
                            contentId: file?.contentId ?? null,
                            contentEncoding: file?.contentEncoding ?? null,
                            inlineContent: file?.content ?? null
                        };
                        const contentRequest = file?.contentId
                            ? stores.contents.get(file.contentId)
                            : null;
                        if (!contentRequest) {
                            contentRecords[nodeID] = null;
                            finish();
                            return;
                        }
                        contentRequest.onsuccess = () => {
                            contentRecords[nodeID] = contentRequest.result ? {
                                contentId: contentRequest.result.contentId,
                                encoding: contentRequest.result.encoding,
                                payload: contentRequest.result.payload
                            } : null;
                            finish();
                        };
                        contentRequest.onerror = () => fail(contentRequest.error);
                    };
                    request.onerror = () => fail(request.error);
                }
                const countRequest = stores.contents.count();
                countRequest.onsuccess = () => { snapshots.contentStoreCount = countRequest.result; finish(); };
                countRequest.onerror = () => fail(countRequest.error);
            },
            () => FileSystem.openDatabase()
        );
        const loaded = await FileSystem.loadMany([99, 8, 404, 2]);
        return {
            loaded: loaded.map(fs => ({
                nodeID: fs.nodeID,
                existsOnDisk: fs.existsOnDisk,
                content: fs.root.files["value.txt"]?.content ?? null,
                contentId: fs.root.files["value.txt"]?.contentId ?? null,
                contentEncoding: fs.root.files["value.txt"]?.contentEncoding ?? null
            })),
            diagnostics
        };
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.loaded, "loadMany diagnostics: " + JSON.stringify(result.diagnostics)).toEqual([
        { nodeID: 99, existsOnDisk: true, content: "legacy", contentId: null, contentEncoding: null },
        { nodeID: 8, existsOnDisk: true, content: "eight", contentId: null, contentEncoding: null },
        { nodeID: 404, existsOnDisk: false, content: null, contentId: null, contentEncoding: null },
        { nodeID: 2, existsOnDisk: true, content: "two", contentId: null, contentEncoding: null }
    ]);
});

test("same-node saves remain ordered across asynchronous content preparation", async ({ page }) => {
    const dbName = "__h2k_production_content_save_order__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const originalPrepare = H2KContentRepository.prepareFilesystemSnapshot;
        let releaseFirst;
        let firstStarted;
        const firstStartedPromise = new Promise(resolve => { firstStarted = resolve; });
        const firstGate = new Promise(resolve => { releaseFirst = resolve; });
        H2KContentRepository.prepareFilesystemSnapshot = async root => {
            if (root.files["value.txt"].content === "first") {
                firstStarted();
                await firstGate;
            }
            return originalPrepare.call(H2KContentRepository, root);
        };
        try {
            const make = content => {
                const fs = new FileSystem("ordered-node");
                fs.root.files["value.txt"] = {
                    type: "file", name: "value.txt", owner: 0, extension: "txt",
                    size: content.length, attributes: {}, permissions: {}, content
                };
                return fs;
            };
            const first = make("first");
            const second = make("second");
            const firstSave = first.save();
            await firstStartedPromise;
            const secondSave = second.save();
            releaseFirst();
            await Promise.all([firstSave, secondSave]);
            const loaded = await FileSystem.load("ordered-node");
            return loaded.root.files["value.txt"].content;
        } finally {
            releaseFirst();
            H2KContentRepository.prepareFilesystemSnapshot = originalPrepare;
        }
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result).toBe("second");
});

test("DELETEALL persistence drain waits for content preparation and prevents its commit", async ({ page }) => {
    const dbName = "__h2k_production_content_deleteall_drain__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const originalPrepare = H2KContentRepository.prepareFilesystemSnapshot;
        let release;
        let started;
        const startedPromise = new Promise(resolve => { started = resolve; });
        const gate = new Promise(resolve => { release = resolve; });
        H2KContentRepository.prepareFilesystemSnapshot = async root => {
            started();
            await gate;
            return originalPrepare.call(H2KContentRepository, root);
        };
        try {
            const fs = new FileSystem("reset-node");
            fs.root.files["value.txt"] = {
                type: "file", name: "value.txt", owner: 0, extension: "txt",
                size: 4, attributes: {}, permissions: {}, content: "data"
            };
            const save = fs.save();
            await startedPromise;
            H2K_PERSISTENCE_DISABLED = true;
            let drained = false;
            const drain = FileSystem.drainPersistence().then(() => { drained = true; });
            await Promise.resolve();
            const waitedForPreparation = !drained;
            release();
            const saveRejected = await save.then(() => false, () => true);
            await drain;
            const record = await FileSystem.withTransaction(
                "readonly",
                (store, transaction, setResult) => {
                    const request = store.get("reset-node");
                    request.onsuccess = () => setResult(request.result ?? null);
                }
            );
            return { waitedForPreparation, saveRejected, drained, recordExists: !!record };
        } finally {
            release();
            H2K_PERSISTENCE_DISABLED = false;
            H2KContentRepository.prepareFilesystemSnapshot = originalPrepare;
        }
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.waitedForPreparation).toBe(true);
    expect(result.saveRejected).toBe(true);
    expect(result.drained).toBe(true);
    expect(result.recordExists).toBe(false);
});


test("new immutable content packs stay within entry and byte limits", async ({ page }) => {
    const dbName = "__h2k_bounded_content_packs__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const result = await page.evaluate(async () => {
        const countFs = new FileSystem("pack-entry-bound");
        for (let i = 0; i < H2KContentRepository.MAX_PACK_ENTRIES + 1; i++) {
            const name = "file-" + i + ".txt";
            const content = "unique-payload-" + i;
            countFs.root.files[name] = {
                type: "file", name, owner: 0, extension: "txt",
                size: content.length, attributes: {}, permissions: {}, content
            };
        }
        await countFs.save();
        const countSnapshot = await H2KIndexedDB.withTransactionStores(
            ["filesystems", "contentPacks"], "readonly",
            (stores, transaction, setResult, fail) => {
                const snapshotRequest = stores.filesystems.get("pack-entry-bound");
                const packsRequest = stores.contentPacks.getAll();
                const values = {};
                let pending = 2;
                const finish = () => { if (--pending === 0) setResult(values); };
                snapshotRequest.onsuccess = () => { values.snapshot = snapshotRequest.result; finish(); };
                packsRequest.onsuccess = () => { values.packs = packsRequest.result; finish(); };
                snapshotRequest.onerror = () => fail(snapshotRequest.error);
                packsRequest.onerror = () => fail(packsRequest.error);
            },
            () => FileSystem.openDatabase()
        );
        const countPackIds = new Set(Object.values(countSnapshot.snapshot.root.files)
            .map(file => file.contentLocator.packId));
        const countPacks = countSnapshot.packs.filter(pack => countPackIds.has(pack.packId));
        const countLoaded = await FileSystem.load("pack-entry-bound");

        const byteFs = new FileSystem("pack-byte-bound");
        const largeA = "a".repeat(800 * 1024);
        const largeB = "b".repeat(400 * 1024);
        byteFs.root.files["large-a.txt"] = {
            type: "file", name: "large-a.txt", owner: 0, extension: "txt",
            size: largeA.length, attributes: {}, permissions: {}, content: largeA
        };
        byteFs.root.files["large-b.txt"] = {
            type: "file", name: "large-b.txt", owner: 0, extension: "txt",
            size: largeB.length, attributes: {}, permissions: {}, content: largeB
        };
        await byteFs.save();
        const byteSnapshot = await H2KIndexedDB.withTransactionStores(
            ["filesystems", "contentPacks"], "readonly",
            (stores, transaction, setResult, fail) => {
                const snapshotRequest = stores.filesystems.get("pack-byte-bound");
                const packsRequest = stores.contentPacks.getAll();
                const values = {};
                let pending = 2;
                const finish = () => { if (--pending === 0) setResult(values); };
                snapshotRequest.onsuccess = () => { values.snapshot = snapshotRequest.result; finish(); };
                packsRequest.onsuccess = () => { values.packs = packsRequest.result; finish(); };
                snapshotRequest.onerror = () => fail(snapshotRequest.error);
                packsRequest.onerror = () => fail(packsRequest.error);
            },
            () => FileSystem.openDatabase()
        );
        const bytePackIds = new Set(Object.values(byteSnapshot.snapshot.root.files)
            .map(file => file.contentLocator.packId));
        const bytePacks = byteSnapshot.packs.filter(pack => bytePackIds.has(pack.packId));
        const byteLoaded = await FileSystem.load("pack-byte-bound");
        return {
            maxEntries: H2KContentRepository.MAX_PACK_ENTRIES,
            maxBytes: H2KContentRepository.MAX_PACK_BYTES,
            countPackSizes: countPacks.map(pack => pack.entries.length),
            countTotalEntries: countPacks.reduce((sum, pack) => sum + pack.entries.length, 0),
            countLoaded: Object.keys(countLoaded.root.files).length,
            bytePackSizes: bytePacks.map(pack => pack.entries.reduce((sum, entry) => sum + entry.byteLength, 0)),
            bytePackCount: bytePacks.length,
            largeABytes: byteLoaded.root.files["large-a.txt"].content.length,
            largeBBytes: byteLoaded.root.files["large-b.txt"].content.length
        };
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(result.countPackSizes.length).toBe(2);
    expect(result.countPackSizes.every(size => size <= result.maxEntries)).toBe(true);
    expect(result.countTotalEntries).toBe(result.maxEntries + 1);
    expect(result.countLoaded).toBe(result.maxEntries + 1);
    expect(result.bytePackCount).toBe(2);
    expect(result.bytePackSizes.every(size => size <= result.maxBytes)).toBe(true);
    expect(result.largeABytes).toBe(800 * 1024);
    expect(result.largeBBytes).toBe(400 * 1024);
});

test("malformed packed content records reject saves without damaging prior snapshots", async ({ page }) => {
    const dbName = "__h2k_malformed_content_pack__";
    await installTemporaryFilesystemDatabase(page, dbName);
    const results = await page.evaluate(async () => {
        const cases = [
            { name: "wrong-content-id", corrupt: record => Object.assign({}, record, { contentId: "wrong-content-id" }) },
            { name: "invalid-encoding", corrupt: record => Object.assign({}, record, { encoding: "binary" }) },
            { name: "negative-byte-length", corrupt: record => Object.assign({}, record, { byteLength: -1 }) },
            { name: "unsupported-version", corrupt: record => Object.assign({}, record, { recordVersion: 99 }) },
            { name: "malformed-payload", corrupt: record => Object.assign({}, record, { payload: 42 }) }
        ];
        const outcomes = [];
        for (const item of cases) {
            const nodeID = "corrupt-pack-" + item.name;
            const content = "payload-" + item.name;
            const original = new FileSystem(nodeID);
            original.root.files["value.txt"] = {
                type: "file", name: "value.txt", owner: 0, extension: "txt",
                size: content.length, attributes: {}, permissions: {}, content
            };
            await original.save();
            const before = await H2KIndexedDB.withTransactionStores(
                ["filesystems"], "readonly",
                (stores, transaction, setResult, fail) => {
                    const request = stores.filesystems.get(nodeID);
                    request.onsuccess = () => setResult(request.result);
                    request.onerror = () => fail(request.error);
                },
                () => FileSystem.openDatabase()
            );
            const locator = before.root.files["value.txt"].contentLocator;
            await H2KIndexedDB.withTransactionStores(
                ["contentPacks"], "readwrite",
                (stores, transaction, setResult, fail) => {
                    const request = stores.contentPacks.get(locator.packId);
                    request.onsuccess = () => {
                        if (!request.result) { fail(new Error("Expected content pack.")); return; }
                        const pack = request.result;
                        pack.entries[locator.entryIndex] = item.corrupt(pack.entries[locator.entryIndex]);
                        const put = stores.contentPacks.put(pack, locator.packId);
                        put.onsuccess = () => setResult(true);
                        put.onerror = () => fail(put.error);
                    };
                    request.onerror = () => fail(request.error);
                },
                () => FileSystem.openDatabase()
            );
            const retry = new FileSystem(nodeID);
            retry.root.files["value.txt"] = {
                type: "file", name: "value.txt", owner: 0, extension: "txt",
                size: content.length, attributes: {}, permissions: {}, content
            };
            const rejected = await retry.save().then(() => false, () => true);
            const after = await H2KIndexedDB.withTransactionStores(
                ["filesystems"], "readonly",
                (stores, transaction, setResult, fail) => {
                    const request = stores.filesystems.get(nodeID);
                    request.onsuccess = () => setResult(request.result);
                    request.onerror = () => fail(request.error);
                },
                () => FileSystem.openDatabase()
            );
            outcomes.push({
                name: item.name,
                rejected,
                snapshotUnchanged: after.root.files["value.txt"].contentLocator.packId ===
                    before.root.files["value.txt"].contentLocator.packId &&
                    after.root.files["value.txt"].contentId === before.root.files["value.txt"].contentId
            });
        }
        return outcomes;
    });
    await cleanupTemporaryFilesystemDatabase(page, dbName);

    expect(results).toHaveLength(5);
    for (const result of results) {
        expect(result.rejected, result.name).toBe(true);
        expect(result.snapshotUnchanged, result.name).toBe(true);
    }
});
