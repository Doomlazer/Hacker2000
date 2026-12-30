const { test, expect } = require("@playwright/test");

test("multi-store IndexedDB transactions commit and abort atomically", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof H2KIndexedDB !== "undefined");

    const result = await page.evaluate(async () => {
        const key = "__h2k_multi_store_transaction_test__";
        const abortMessage = "intentional multi-store abort";
        const outcome = {
            commitResult: null,
            committedArray: null,
            committedFilesystem: null,
            abortRejected: false,
            abortMessage: null,
            abortedArray: null,
            abortedFilesystem: null,
            duplicateStoresRejected: false
        };

        try {
            outcome.commitResult = await H2KIndexedDB.withTransactionStores(
                ["arrays", "filesystems"],
                "readwrite",
                (stores, transaction, setResult) => {
                    stores.arrays.put(JSON.stringify({ marker: "array-committed" }), key);
                    stores.filesystems.put({ marker: "filesystem-committed" }, key);
                    setResult("both stores committed");
                }
            );

            const committed = await H2KIndexedDB.withTransactionStores(
                ["arrays", "filesystems"],
                "readonly",
                (stores, transaction, setResult) => {
                    const values = {};
                    let completed = 0;
                    const finish = () => {
                        if (++completed === 2) setResult(values);
                    };
                    const arrayRequest = stores.arrays.get(key);
                    const filesystemRequest = stores.filesystems.get(key);
                    arrayRequest.onsuccess = () => {
                        values.array = arrayRequest.result;
                        finish();
                    };
                    filesystemRequest.onsuccess = () => {
                        values.filesystem = filesystemRequest.result;
                        finish();
                    };
                }
            );
            outcome.committedArray = committed.array ? JSON.parse(committed.array) : null;
            outcome.committedFilesystem = committed.filesystem;

            try {
                await H2KIndexedDB.withTransactionStores(
                    ["arrays", "filesystems"],
                    "readwrite",
                    (stores, transaction, setResult, fail) => {
                        stores.arrays.put(JSON.stringify({ marker: "array-aborted" }), key);
                        stores.filesystems.put({ marker: "filesystem-aborted" }, key);
                        fail(new Error(abortMessage));
                    }
                );
            } catch (error) {
                outcome.abortRejected = true;
                outcome.abortMessage = error.message;
            }

            const afterAbort = await H2KIndexedDB.withTransactionStores(
                ["arrays", "filesystems"],
                "readonly",
                (stores, transaction, setResult) => {
                    const values = {};
                    let completed = 0;
                    const finish = () => {
                        if (++completed === 2) setResult(values);
                    };
                    const arrayRequest = stores.arrays.get(key);
                    const filesystemRequest = stores.filesystems.get(key);
                    arrayRequest.onsuccess = () => {
                        values.array = arrayRequest.result;
                        finish();
                    };
                    filesystemRequest.onsuccess = () => {
                        values.filesystem = filesystemRequest.result;
                        finish();
                    };
                }
            );
            outcome.abortedArray = afterAbort.array ? JSON.parse(afterAbort.array) : null;
            outcome.abortedFilesystem = afterAbort.filesystem;

            try {
                await H2KIndexedDB.withTransactionStores(
                    ["arrays", "arrays"],
                    "readonly",
                    () => {}
                );
            } catch (error) {
                outcome.duplicateStoresRejected = error instanceof TypeError;
            }

            return outcome;
        } finally {
            await H2KIndexedDB.withTransactionStores(
                ["arrays", "filesystems"],
                "readwrite",
                stores => {
                    stores.arrays.delete(key);
                    stores.filesystems.delete(key);
                }
            );
        }
    });

    expect(result.commitResult).toBe("both stores committed");
    expect(result.committedArray).toEqual({ marker: "array-committed" });
    expect(result.committedFilesystem).toEqual({ marker: "filesystem-committed" });
    expect(result.abortRejected).toBe(true);
    expect(result.abortMessage).toBe("intentional multi-store abort");
    expect(result.abortedArray).toEqual({ marker: "array-committed" });
    expect(result.abortedFilesystem).toEqual({ marker: "filesystem-committed" });
    expect(result.duplicateStoresRejected).toBe(true);
});


test("database version 5 adds the pack content index while preserving version 3 records", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof H2KIndexedDB !== "undefined");

    const result = await page.evaluate(async () => {
        const originalName = H2KIndexedDB.DB_NAME;
        const originalVersion = H2KIndexedDB.DB_VERSION;
        // Playwright gives this test an isolated browser context. Use a unique
        // database name and let the context dispose of it; deleting while the
        // live game page is still active can race with its background saves. 
        const dbName = "__h2k_contents_store_upgrade_test__" + crypto.randomUUID();
        const key = "legacy-node";
        try {
            const legacyDb = await new Promise((resolve, reject) => {
                const request = indexedDB.open(dbName, 3);
                request.onupgradeneeded = () => {
                    request.result.createObjectStore("filesystems");
                    request.result.createObjectStore("arrays");
                    request.result.createObjectStore("contents");
                };
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
            await new Promise((resolve, reject) => {
                const transaction = legacyDb.transaction(["filesystems", "arrays", "contents"], "readwrite");
                transaction.objectStore("filesystems").put({
                    root: { type: "folder", files: {}, folders: {}, legacyMarker: "preserve-filesystem" }
                }, key);
                transaction.objectStore("arrays").put(JSON.stringify({ marker: "preserve-array" }), key);
                transaction.objectStore("contents").put({ contentId: "legacy-content", recordVersion: 1, encoding: "utf8", payload: "preserve-content", byteLength: 16, hashAlgorithm: null, hash: null }, "legacy-content");
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error);
                transaction.onabort = () => reject(transaction.error);
            });
            legacyDb.close();

            H2KIndexedDB.DB_NAME = dbName;
            H2KIndexedDB.DB_VERSION = 5;
            const upgradedDb = await H2KIndexedDB.openDatabase();
            const storeNames = Array.from(upgradedDb.objectStoreNames).sort();
            const records = await new Promise((resolve, reject) => {
                const transaction = upgradedDb.transaction(["filesystems", "arrays", "contents"], "readonly");
                const values = {};
                const fsRequest = transaction.objectStore("filesystems").get(key);
                const arrayRequest = transaction.objectStore("arrays").get(key);
                const contentRequest = transaction.objectStore("contents").get("legacy-content");
                fsRequest.onsuccess = () => { values.filesystem = fsRequest.result; };
                arrayRequest.onsuccess = () => { values.array = arrayRequest.result; };
                contentRequest.onsuccess = () => { values.content = contentRequest.result; };
                transaction.oncomplete = () => resolve(values);
                transaction.onerror = () => reject(transaction.error);
                transaction.onabort = () => reject(transaction.error);
            });
            const version = upgradedDb.version;
            const hasPackIndex = upgradedDb.transaction("contentPacks", "readonly").objectStore("contentPacks").indexNames.contains("byContentId");
            upgradedDb.close();

            return {
                version,
                hasPackIndex,
                storeNames,
                filesystemMarker: records.filesystem.root.legacyMarker,
                arrayMarker: JSON.parse(records.array).marker,
                contentPayload: records.content.payload
            };
        } finally {
            H2KIndexedDB.DB_NAME = originalName;
            H2KIndexedDB.DB_VERSION = originalVersion;
        }
    });

    expect(result.version).toBe(5);
    expect(result.hasPackIndex).toBe(true);
    expect(result.storeNames).toEqual(["arrays", "contentIndex", "contentPacks", "contents", "filesystems"]);
    expect(result.filesystemMarker).toBe("preserve-filesystem");
    expect(result.arrayMarker).toBe("preserve-array");
    expect(result.contentPayload).toBe("preserve-content");
});
