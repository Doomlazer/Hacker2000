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
