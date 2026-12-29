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
