const { test, expect } = require("@playwright/test");

async function loadScanner(page) {
    await page.goto("/tests/fixtures/persistence.html");
    await page.waitForFunction(() => typeof H2KContentReferenceScanner !== "undefined");
}

function root(files = {}, folders = {}) {
    return { type: "folder", name: "C:", owner: 0, files, folders };
}

function inlineFile(content) {
    return { type: "file", name: "inline.txt", content };
}

function referenceFile(contentId, encoding = "utf8", locator = undefined) {
    const file = {
        type: "file",
        name: contentId + ".dat",
        contentId,
        contentEncoding: encoding
    };
    if (locator !== undefined) file.contentLocator = locator;
    return file;
}

test("scanner treats legacy inline snapshots as roots without external references", async ({ page }) => {
    await loadScanner(page);
    const result = await page.evaluate(() => H2KContentReferenceScanner.scanFilesystemSnapshots([
        { root: {
            type: "folder",
            files: { "text.txt": { type: "file", content: "legacy" } },
            folders: { nested: {
                type: "folder", files: { "binary.bin": { type: "file", content: new Uint8Array([1, 2, 3]) } },
                folders: {}
            } }
        } }
    ]));
    expect(result.snapshotCount).toBe(1);
    expect(result.fileCount).toBe(2);
    expect(result.contentReferences).toEqual([]);
    expect(result.legacyContentIds).toEqual([]);
    expect(result.livePackIds).toEqual([]);
});

test("scanner recognizes v1 and v2 legacy references and deduplicates matching references", async ({ page }) => {
    await loadScanner(page);
    const result = await page.evaluate(() => {
        const v1 = { contentFormatVersion: 1, root: {
            type: "folder",
            files: { a: {
                type: "file", contentId: "legacy-a", contentEncoding: "utf8"
            } },
            folders: {}
        } };
        const v2 = { contentFormatVersion: 2, root: {
            type: "folder",
            files: {
                b: {
                    type: "file", contentId: "legacy-a", contentEncoding: "utf8",
                    contentLocator: { kind: "legacy", contentId: "legacy-a" }
                }
            },
            folders: {}
        } };
        const scan = H2KContentReferenceScanner.scanFilesystemSnapshots([v1, v2]);
        return {
            refs: Array.from(scan.contentReferences.values()),
            legacyIds: Array.from(scan.legacyContentIds),
            packIds: Array.from(scan.livePackIds),
            fileCount: scan.fileCount
        };
    });
    expect(result.refs).toEqual([{
        contentId: "legacy-a",
        encoding: "utf8",
        locator: { kind: "legacy", contentId: "legacy-a" }
    }]);
    expect(result.legacyIds).toEqual(["legacy-a"]);
    expect(result.packIds).toEqual([]);
    expect(result.fileCount).toBe(2);
});

test("scanner marks v2 packed entries and preserves duplicate references", async ({ page }) => {
    await loadScanner(page);
    const result = await page.evaluate(() => {
        const locator = { kind: "pack", packId: "pack-one", entryIndex: 3 };
        const makeSnapshot = name => ({
            contentFormatVersion: 2,
            root: {
                type: "folder",
                files: { [name]: {
                    type: "file", contentId: "payload-a", contentEncoding: "bytes",
                    contentLocator: locator
                } },
                folders: {}
            }
        });
        const scan = H2KContentReferenceScanner.scanFilesystemSnapshots([
            makeSnapshot("a"), makeSnapshot("b")
        ]);
        return {
            refs: Array.from(scan.contentReferences.values()),
            packIds: Array.from(scan.livePackIds),
            entries: Array.from(scan.packEntries.get("pack-one").entries())
        };
    });
    expect(result.refs).toEqual([{
        contentId: "payload-a",
        encoding: "bytes",
        locator: { kind: "pack", packId: "pack-one", entryIndex: 3 }
    }]);
    expect(result.packIds).toEqual(["pack-one"]);
    expect(result.entries).toEqual([[3, "payload-a"]]);
});

test("scanner rejects conflicting locators or encodings for one content ID", async ({ page }) => {
    await loadScanner(page);
    const results = await page.evaluate(() => {
        const make = (encoding, locator) => ({
            contentFormatVersion: 2,
            root: {
                type: "folder",
                files: { a: {
                    type: "file", contentId: "same-id", contentEncoding: encoding,
                    contentLocator: locator
                } },
                folders: {}
            }
        });
        const errors = [];
        for (const pair of [
            [make("utf8", { kind: "pack", packId: "p1", entryIndex: 0 }),
             make("utf8", { kind: "pack", packId: "p2", entryIndex: 0 })],
            [make("utf8", { kind: "pack", packId: "p1", entryIndex: 0 }),
             make("bytes", { kind: "pack", packId: "p1", entryIndex: 0 })]
        ]) {
            try { H2KContentReferenceScanner.scanFilesystemSnapshots(pair); errors.push(null); }
            catch (error) { errors.push(error.message); }
        }
        return errors;
    });
    expect(results.every(message => typeof message === "string" && message.length > 0)).toBe(true);
});

test("scanner rejects malformed snapshots, folder trees, references and pack locators", async ({ page }) => {
    await loadScanner(page);
    const errors = await page.evaluate(() => {
        const malformed = [
            null,
            { contentFormatVersion: 9, root: { type: "folder", files: {}, folders: {} } },
            { root: { type: "folder", files: {}, folders: { bad: null } } },
            { root: { type: "folder", files: { bad: { type: "file" } }, folders: {} } },
            { contentFormatVersion: 1, root: { type: "folder", files: {
                bad: { type: "file", contentId: "id", contentEncoding: "utf8", content: "inline" }
            }, folders: {} } },
            { contentFormatVersion: 2, root: { type: "folder", files: {
                bad: { type: "file", contentId: "id", contentEncoding: "utf8",
                    contentLocator: { kind: "pack", packId: "", entryIndex: -1 } }
            }, folders: {} } }
        ];
        return malformed.map(snapshot => {
            try { H2KContentReferenceScanner.scanFilesystemSnapshots([snapshot]); return null; }
            catch (error) { return error.message; }
        });
    });
    expect(errors.every(message => typeof message === "string" && message.length > 0)).toBe(true);
});

test("scanner rejects conflicting IDs assigned to the same packed entry", async ({ page }) => {
    await loadScanner(page);
    const result = await page.evaluate(() => {
        const make = id => ({
            contentFormatVersion: 2,
            root: {
                type: "folder",
                files: { [id]: {
                    type: "file", contentId: id, contentEncoding: "utf8",
                    contentLocator: { kind: "pack", packId: "one-pack", entryIndex: 0 }
                } },
                folders: {}
            }
        });
        try {
            H2KContentReferenceScanner.scanFilesystemSnapshots([make("id-a"), make("id-b")]);
            return null;
        } catch (error) { return error.message; }
    });
    expect(result).toContain("Conflicting content IDs");
});
