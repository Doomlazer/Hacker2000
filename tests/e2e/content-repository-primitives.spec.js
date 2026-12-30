const { test, expect } = require("@playwright/test");

test("content repository prepares UTF-8 and binary payloads with byte lengths", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof H2KContentRepository !== "undefined");

    const result = await page.evaluate(async () => {
        const text = await H2KContentRepository.preparePayload("café 🌍");
        const binary = await H2KContentRepository.preparePayload(new Uint8Array([0, 127, 128, 255]), "bytes");
        let invalidEncodingRejected = false;
        let invalidPayloadRejected = false;
        try { await H2KContentRepository.preparePayload("x", "binary"); }
        catch (error) { invalidEncodingRejected = error instanceof TypeError; }
        try { await H2KContentRepository.preparePayload("x", "bytes"); }
        catch (error) { invalidPayloadRejected = error instanceof TypeError; }
        return {
            textByteLength: text.record.byteLength,
            textHash: text.record.hash,
            textId: text.contentId,
            binaryByteLength: binary.record.byteLength,
            binaryPayload: Array.from(binary.record.payload),
            invalidEncodingRejected,
            invalidPayloadRejected
        };
    });

    expect(result.textByteLength).toBe(new TextEncoder().encode("café 🌍").byteLength);
    expect(result.textHash).toMatch(/^[0-9a-f]{64}$/);
    expect(result.textId).toBe("sha256:" + result.textHash);
    expect(result.binaryByteLength).toBe(4);
    expect(result.binaryPayload).toEqual([0, 127, 128, 255]);
    expect(result.invalidEncodingRejected).toBe(true);
    expect(result.invalidPayloadRejected).toBe(true);
});

test("content repository deduplicates equal payloads and allocates collision slots safely", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof H2KContentRepository !== "undefined");

    const result = await page.evaluate(async () => {
        const dbName = "__h2k_content_repository_test__";
        const openTestDatabase = () => new Promise((resolve, reject) => {
            const request = indexedDB.open(dbName, 1);
            request.onupgradeneeded = () => request.result.createObjectStore("contents");
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const put = (store, prepared, setResult, fail) => {
            H2KContentRepository.putPrepared(
                store, prepared,
                (contentId, inserted) => setResult({ contentId, inserted }),
                fail
            );
        };

        try {
            const first = await H2KContentRepository.preparePayload("same payload", "utf8", async () => "forced-collision");
            const duplicate = await H2KContentRepository.preparePayload("same payload", "utf8", async () => "forced-collision");
            const different = await H2KContentRepository.preparePayload("different payload", "utf8", async () => "forced-collision");

            const firstResult = await H2KIndexedDB.withTransactionStores(
                ["contents"], "readwrite",
                (stores, transaction, setResult, fail) => put(stores.contents, first, setResult, fail),
                openTestDatabase
            );
            const duplicateResult = await H2KIndexedDB.withTransactionStores(
                ["contents"], "readwrite",
                (stores, transaction, setResult, fail) => put(stores.contents, duplicate, setResult, fail),
                openTestDatabase
            );
            const collisionResult = await H2KIndexedDB.withTransactionStores(
                ["contents"], "readwrite",
                (stores, transaction, setResult, fail) => put(stores.contents, different, setResult, fail),
                openTestDatabase
            );

            const stored = await H2KIndexedDB.withTransactionStores(
                ["contents"], "readonly",
                (stores, transaction, setResult) => {
                    const request = stores.contents.getAll();
                    request.onsuccess = () => setResult(request.result);
                },
                openTestDatabase
            );

            return {
                firstResult, duplicateResult, collisionResult,
                stored: stored.map(record => ({
                    contentId: record.contentId,
                    payload: record.payload
                }))
            };
        } finally {
            await new Promise((resolve, reject) => {
                const request = indexedDB.deleteDatabase(dbName);
                request.onsuccess = resolve;
                request.onerror = () => reject(request.error);
                request.onblocked = () => reject(new Error("Test database deletion was blocked."));
            });
        }
    });

    expect(result.firstResult).toEqual({ contentId: "sha256:forced-collision", inserted: true });
    expect(result.duplicateResult).toEqual({ contentId: "sha256:forced-collision", inserted: false });
    expect(result.collisionResult).toEqual({ contentId: "sha256:forced-collision~1", inserted: true });
    expect(result.stored).toEqual([
        { contentId: "sha256:forced-collision", payload: "same payload" },
        { contentId: "sha256:forced-collision~1", payload: "different payload" }
    ]);
});

test("content repository insertion participates in transaction rollback", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof H2KContentRepository !== "undefined");

    const result = await page.evaluate(async () => {
        const dbName = "__h2k_content_repository_abort_test__";
        const openTestDatabase = () => new Promise((resolve, reject) => {
            const request = indexedDB.open(dbName, 1);
            request.onupgradeneeded = () => request.result.createObjectStore("contents");
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const prepared = await H2KContentRepository.preparePayload("rollback me");
        let rejected = false;
        let message = null;
        try {
            await H2KIndexedDB.withTransactionStores(
                ["contents"], "readwrite",
                (stores, transaction, setResult, fail) => {
                    H2KContentRepository.putPrepared(
                        stores.contents, prepared,
                        () => fail(new Error("intentional content abort")),
                        fail
                    );
                },
                openTestDatabase
            );
        } catch (error) {
            rejected = true;
            message = error.message;
        }

        const records = await H2KIndexedDB.withTransactionStores(
            ["contents"], "readonly",
            (stores, transaction, setResult) => {
                const request = stores.contents.getAll();
                request.onsuccess = () => setResult(request.result);
            },
            openTestDatabase
        );
        await new Promise((resolve, reject) => {
            const request = indexedDB.deleteDatabase(dbName);
            request.onsuccess = resolve;
            request.onerror = () => reject(request.error);
            request.onblocked = () => reject(new Error("Test database deletion was blocked."));
        });
        return { rejected, message, recordCount: records.length };
    });

    expect(result.rejected).toBe(true);
    expect(result.message).toBe("intentional content abort");
    expect(result.recordCount).toBe(0);
});


test("content repository reads and hydrates UTF-8 and binary entries without sharing mutable metadata", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof H2KContentRepository !== "undefined");

    const result = await page.evaluate(async () => {
        const dbName = "__h2k_content_read_test__";
        const openTestDatabase = () => new Promise((resolve, reject) => {
            const request = indexedDB.open(dbName, 1);
            request.onupgradeneeded = () => request.result.createObjectStore("contents");
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const textPrepared = await H2KContentRepository.preparePayload("café 🌍");
        const binaryPrepared = await H2KContentRepository.preparePayload(new Uint8Array([0, 128, 255]), "bytes");

        try {
            await H2KIndexedDB.withTransactionStores(
                ["contents"], "readwrite",
                (stores, transaction, setResult, fail) => {
                    H2KContentRepository.putPrepared(
                        stores.contents, textPrepared,
                        textId => H2KContentRepository.putPrepared(
                            stores.contents, binaryPrepared,
                            binaryId => setResult({ textId, binaryId }), fail
                        ), fail
                    );
                },
                openTestDatabase
            );

            return await H2KIndexedDB.withTransactionStores(
                ["contents"], "readonly",
                (stores, transaction, setResult, fail) => {
                    H2KContentRepository.readPrepared(stores.contents, textPrepared.contentId, textRecord => {
                        H2KContentRepository.readPrepared(stores.contents, binaryPrepared.contentId, binaryRecord => {
                            const firstEntry = H2KContentRepository.hydrateEntry({
                                contentId: textRecord.contentId, name: "readme.txt", owner: 10, permissions: "rw-"
                            }, textRecord);
                            const secondEntry = H2KContentRepository.hydrateEntry({
                                contentId: textRecord.contentId, name: "copy.txt", owner: 20, permissions: "r--"
                            }, textRecord);
                            const binaryEntry = H2KContentRepository.hydrateEntry({
                                contentId: binaryRecord.contentId, name: "asset.bin", owner: 30
                            }, binaryRecord);
                            binaryEntry.content[0] = 42;
                            setResult({
                                firstEntry, secondEntry,
                                binaryEntryBytes: Array.from(binaryEntry.content),
                                originalBinaryBytes: Array.from(binaryRecord.payload),
                                firstAndSecondAreDistinct: firstEntry !== secondEntry
                            });
                        }, fail);
                    }, fail);
                },
                openTestDatabase
            );
        } finally {
            await new Promise((resolve, reject) => {
                const request = indexedDB.deleteDatabase(dbName);
                request.onsuccess = resolve;
                request.onerror = () => reject(request.error);
                request.onblocked = () => reject(new Error("Test database deletion was blocked."));
            });
        }
    });

    expect(result.firstEntry).toMatchObject({
        name: "readme.txt", owner: 10, permissions: "rw-", content: "café 🌍"
    });
    expect(result.secondEntry).toMatchObject({
        name: "copy.txt", owner: 20, permissions: "r--", content: "café 🌍"
    });
    expect(result.firstAndSecondAreDistinct).toBe(true);
    expect(result.binaryEntryBytes).toEqual([42, 128, 255]);
    expect(result.originalBinaryBytes).toEqual([0, 128, 255]);
});

test("content repository rejects missing and malformed content references", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof H2KContentRepository !== "undefined");

    const result = await page.evaluate(async () => {
        const dbName = "__h2k_content_invalid_read_test__";
        const openTestDatabase = () => new Promise((resolve, reject) => {
            const request = indexedDB.open(dbName, 1);
            request.onupgradeneeded = () => request.result.createObjectStore("contents");
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const readError = async contentId => {
            try {
                await H2KIndexedDB.withTransactionStores(
                    ["contents"], "readonly",
                    (stores, transaction, setResult, fail) =>
                        H2KContentRepository.readPrepared(stores.contents, contentId, setResult, fail),
                    openTestDatabase
                );
                return null;
            } catch (error) {
                return error.message;
            }
        };

        try {
            await H2KIndexedDB.withTransactionStores(
                ["contents"], "readwrite",
                (stores, transaction, setResult) => stores.contents.add({
                    contentId: "bad-record", recordVersion: 99, encoding: "utf8",
                    payload: "not valid", byteLength: 9, hashAlgorithm: null, hash: null
                }, "bad-record"),
                openTestDatabase
            );
            const missingError = await readError("missing-record");
            const malformedError = await readError("bad-record");
            let hydrationRejected = false;
            try {
                H2KContentRepository.hydrateEntry(
                    { contentId: "bad-record", name: "bad.txt" },
                    { contentId: "bad-record", recordVersion: 1, encoding: "utf8",
                      payload: "wrong length", byteLength: 1, hashAlgorithm: null, hash: null }
                );
            } catch (error) {
                hydrationRejected = /byte length/.test(error.message);
            }
            return { missingError, malformedError, hydrationRejected };
        } finally {
            await new Promise((resolve, reject) => {
                const request = indexedDB.deleteDatabase(dbName);
                request.onsuccess = resolve;
                request.onerror = () => reject(request.error);
                request.onblocked = () => reject(new Error("Test database deletion was blocked."));
            });
        }
    });

    expect(result.missingError).toBe("Content record not found: missing-record");
    expect(result.malformedError).toBe("Unsupported or malformed content record version.");
    expect(result.hydrationRejected).toBe(true);
});


test("filesystem content adapter round-trips a detached tree and preserves local metadata", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof H2KContentRepository !== "undefined");

    const result = await page.evaluate(async () => {
        const dbName = "__h2k_filesystem_adapter_test__";
        const openTestDatabase = () => new Promise((resolve, reject) => {
            const request = indexedDB.open(dbName, 1);
            request.onupgradeneeded = () => { request.result.createObjectStore("contents"); request.result.createObjectStore("filesystems"); const packs = request.result.createObjectStore("contentPacks"); packs.createIndex("byContentId", "contentIds", { unique: false, multiEntry: true }); request.result.createObjectStore("contentIndex"); };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        const root = {
            type: "folder", name: "C:", owner: 0,
            attributes: { hidden: false }, permissions: { "0": { read: true } },
            folders: {
                Docs: {
                    type: "folder", name: "Docs", owner: 10,
                    attributes: { hidden: true }, permissions: { "10": { read: true } },
                    folders: {},
                    files: {
                        "readme.txt": {
                            type: "file", name: "readme.txt", owner: 10, size: 9,
                            content: "café 🌍", extension: "txt",
                            attributes: { archive: true }, permissions: { "10": { write: true } }
                        },
                        "copy.txt": {
                            type: "file", name: "copy.txt", owner: 20, size: 9,
                            content: "café 🌍", extension: "txt",
                            attributes: { archive: false }, permissions: { "20": { read: true } }
                        }
                    }
                }
            },
            files: {
                "asset.bin": {
                    type: "file", name: "asset.bin", owner: 0, size: 3,
                    content: new Uint8Array([0, 128, 255]), extension: "bin",
                    attributes: { system: true }, permissions: { "0": { read: true } }
                }
            }
        };
        try {
            const plan = await H2KContentRepository.prepareFilesystemSnapshot(root);
            const saved = await H2KContentRepository.commitPreparedBatch(
                "adapter-node", plan.preparedEntries, plan.buildSnapshot, openTestDatabase
            );
            const persisted = await H2KIndexedDB.withTransactionStores(
                ["filesystems"], "readonly",
                (stores, transaction, setResult) => {
                    const request = stores.filesystems.get("adapter-node");
                    request.onsuccess = () => setResult(request.result);
                },
                async () => {
                    const db = await openTestDatabase();
                    if (!db.objectStoreNames.contains("filesystems")) {
                        db.close();
                        throw new Error("Test filesystem store missing");
                    }
                    return db;
                }
            );
            const hydrated = await H2KContentRepository.hydrateFilesystemSnapshot(
                persisted, openTestDatabase
            );
            const legacy = await H2KContentRepository.hydrateFilesystemSnapshot(
                { root: { type: "folder", name: "C:", folders: {}, files: {
                    "legacy.txt": { type: "file", name: "legacy.txt", content: "legacy" }
                } } },
                openTestDatabase
            );
            const docs = hydrated.root.folders.Docs.files;
            return {
                originalStillInline: root.files["asset.bin"].content instanceof Uint8Array,
                formatVersion: persisted.contentFormatVersion,
                persistedFileHasNoInlineContent: !Object.prototype.hasOwnProperty.call(persisted.root.files["asset.bin"], "content"),
                deduplicatedCopies: docs["readme.txt"].content === docs["copy.txt"].content,
                idsShared: docs["readme.txt"].contentId === docs["copy.txt"].contentId,
                textA: docs["readme.txt"].content,
                textB: docs["copy.txt"].content,
                binary: Array.from(hydrated.root.files["asset.bin"].content),
                metadata: {
                    owner: docs["copy.txt"].owner,
                    size: docs["copy.txt"].size,
                    attributes: docs["copy.txt"].attributes,
                    permissions: docs["copy.txt"].permissions
                },
                runtimeRefsRemoved: !("contentId" in docs["readme.txt"]) && !("contentEncoding" in docs["readme.txt"]),
                legacyContent: legacy.root.files["legacy.txt"].content,
                savedReferenceCount: Object.keys(saved.references).length
            };
        } finally {
            await new Promise((resolve, reject) => {
                const request = indexedDB.deleteDatabase(dbName);
                request.onsuccess = resolve;
                request.onerror = () => reject(request.error);
                request.onblocked = () => reject(new Error("Test database deletion was blocked."));
            });
        }
    });

    expect(result.originalStillInline).toBe(true);
    expect(result.formatVersion).toBe(2);
    expect(result.persistedFileHasNoInlineContent).toBe(true);
    expect(result.deduplicatedCopies).toBe(true);
    expect(result.idsShared).toBe(true);
    expect(result.textA).toBe("café 🌍");
    expect(result.textB).toBe("café 🌍");
    expect(result.binary).toEqual([0, 128, 255]);
    expect(result.metadata).toEqual({
        owner: 20, size: 9,
        attributes: { archive: false },
        permissions: { "20": { read: true } }
    });
    expect(result.runtimeRefsRemoved).toBe(true);
    expect(result.savedReferenceCount).toBe(3);
    expect(result.legacyContent).toBe("legacy");
});


test("content save coordinator captures snapshots immediately and preserves per-node invocation order", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof H2KContentSaveCoordinator !== "undefined");

    const result = await page.evaluate(async () => {
        const dbName = "__h2k_content_save_coordinator_order_test__";
        const openTestDatabase = () => new Promise((resolve, reject) => {
            const request = indexedDB.open(dbName, 1);
            request.onupgradeneeded = () => {
                request.result.createObjectStore("contents");
                request.result.createObjectStore("filesystems");
                request.result.createObjectStore("contentPacks");
                request.result.createObjectStore("contentIndex");
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        let releaseFirst;
        let firstStartedResolve;
        const firstStarted = new Promise(resolve => { firstStartedResolve = resolve; });
        const firstGate = new Promise(resolve => { releaseFirst = resolve; });
        let preparationCount = 0;
        const coordinator = new H2KContentSaveCoordinator({
            openDatabase: openTestDatabase,
            prepareSnapshot: async root => {
                preparationCount++;
                if (preparationCount === 1) {
                    firstStartedResolve();
                    await firstGate;
                }
                const capturedValue = root.files.value.content;
                return {
                    preparedEntries: [],
                    buildSnapshot: () => ({ root: { type: "folder", files: { value: { content: capturedValue } }, folders: {} } })
                };
            }
        });
        try {
            const rootA = { type: "folder", files: { value: { type: "file", content: "first" } }, folders: {} };
            const first = coordinator.save("same-node", rootA);
            rootA.files.value.content = "mutated-after-save";
            await firstStarted;
            const secondRoot = { type: "folder", files: { value: { type: "file", content: "second" } }, folders: {} };
            const second = coordinator.save("same-node", secondRoot);
            await Promise.resolve();
            const secondWaited = preparationCount === 1;
            releaseFirst();
            await Promise.all([first, second]);
            const stored = await H2KIndexedDB.withTransactionStores(
                ["filesystems"], "readonly",
                (stores, transaction, setResult) => {
                    const request = stores.filesystems.get("same-node");
                    request.onsuccess = () => setResult(request.result);
                },
                openTestDatabase
            );
            return { secondWaited, preparationCount, finalContent: stored.root.files.value.content };
        } finally {
            await coordinator.closeAndDrain();
            await new Promise((resolve, reject) => {
                const request = indexedDB.deleteDatabase(dbName);
                request.onsuccess = resolve;
                request.onerror = () => reject(request.error);
                request.onblocked = () => reject(new Error("Test database deletion was blocked."));
            });
        }
    });

    expect(result.secondWaited).toBe(true);
    expect(result.preparationCount).toBe(2);
    expect(result.finalContent).toBe("second");
});

test("content save coordinator drain closes admission and waits for preparation already in flight", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof H2KContentSaveCoordinator !== "undefined");

    const result = await page.evaluate(async () => {
        let releasePreparation;
        let startedResolve;
        const started = new Promise(resolve => { startedResolve = resolve; });
        const gate = new Promise(resolve => { releasePreparation = resolve; });
        let commits = 0;
        const coordinator = new H2KContentSaveCoordinator({
            prepareSnapshot: async () => {
                startedResolve();
                await gate;
                return { preparedEntries: [], buildSnapshot: () => ({ root: { type: "folder" } }) };
            },
            commitPrepared: async () => { commits++; }
        });
        const pending = coordinator.save("reset-node", {
            type: "folder", files: {}, folders: {}
        });
        await started;
        let rejectedAfterClose = false;
        const drain = coordinator.closeAndDrain();
        try {
            await coordinator.save("late-node", { type: "folder", files: {}, folders: {} });
        } catch (error) {
            rejectedAfterClose = /closed/.test(error.message);
        }
        let drainSettledEarly = false;
        await Promise.resolve();
        drainSettledEarly = commits > 0;
        releasePreparation();
        const pendingResult = await pending.then(() => "resolved", error => error.message);
        await drain;
        return {
            rejectedAfterClose,
            drainSettledEarly,
            pendingResult,
            commits,
            accepting: coordinator.isAccepting,
            pendingNodeCount: coordinator.pendingNodeCount
        };
    });

    expect(result.rejectedAfterClose).toBe(true);
    expect(result.drainSettledEarly).toBe(false);
    expect(result.pendingResult).toMatch(/closed/);
    expect(result.commits).toBe(0);
    expect(result.accepting).toBe(false);
    expect(result.pendingNodeCount).toBe(0);
});

test("content save coordinator drain waits for an admitted atomic commit to finish", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof H2KContentSaveCoordinator !== "undefined");

    const result = await page.evaluate(async () => {
        let releaseCommit;
        let commitStartedResolve;
        const commitStarted = new Promise(resolve => { commitStartedResolve = resolve; });
        const commitGate = new Promise(resolve => { releaseCommit = resolve; });
        let committed = false;
        const coordinator = new H2KContentSaveCoordinator({
            prepareSnapshot: async () => ({
                preparedEntries: [],
                buildSnapshot: () => ({ root: { type: "folder" } })
            }),
            commitPrepared: async () => {
                commitStartedResolve();
                await commitGate;
                committed = true;
            }
        });
        const pending = coordinator.save("active-node", {
            type: "folder", files: {}, folders: {}
        });
        await commitStarted;
        const drain = coordinator.closeAndDrain();
        await Promise.resolve();
        const drainWaited = !committed;
        releaseCommit();
        await Promise.all([pending, drain]);
        return { drainWaited, committed, pendingNodeCount: coordinator.pendingNodeCount };
    });

    expect(result.drainWaited).toBe(true);
    expect(result.committed).toBe(true);
    expect(result.pendingNodeCount).toBe(0);
});
