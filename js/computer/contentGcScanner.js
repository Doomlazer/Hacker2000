/**
 * Pure reachability scanner for persisted filesystem snapshot formats.
 *
 * This module performs no IndexedDB access and never mutates its inputs.
 * It validates tree/reference structure and returns the authoritative external
 * content references needed by a later, separately implemented GC transaction.
 */
class H2KContentReferenceScanner {
    static scanFilesystemSnapshots(snapshots) {
        if (!Array.isArray(snapshots)) {
            throw new TypeError("Filesystem snapshots must be an array.");
        }

        const contentReferences = new Map();
        const legacyContentIds = new Set();
        const livePackIds = new Set();
        const packEntries = new Map();
        let fileCount = 0;

        const isObjectRecord = value =>
            value !== null && typeof value === "object" && !Array.isArray(value);
        const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
        const locatorKey = locator => locator.kind === "legacy"
            ? JSON.stringify(["legacy", locator.contentId])
            : JSON.stringify(["pack", locator.packId, locator.entryIndex]);

        const addReference = (contentId, encoding, locator, path) => {
            const existing = contentReferences.get(contentId);
            if (existing) {
                if (existing.encoding !== encoding ||
                    locatorKey(existing.locator) !== locatorKey(locator)) {
                    throw new Error("Conflicting filesystem references for content ID " +
                        contentId + " at " + path);
                }
            } else {
                contentReferences.set(contentId, {
                    contentId,
                    encoding,
                    locator: { ...locator }
                });
            }

            if (locator.kind === "legacy") {
                legacyContentIds.add(contentId);
                return;
            }

            livePackIds.add(locator.packId);
            let entries = packEntries.get(locator.packId);
            if (!entries) {
                entries = new Map();
                packEntries.set(locator.packId, entries);
            }
            const previousId = entries.get(locator.entryIndex);
            if (previousId !== undefined && previousId !== contentId) {
                throw new Error("Conflicting content IDs reference pack entry " +
                    locator.packId + "[" + locator.entryIndex + "]");
            }
            entries.set(locator.entryIndex, contentId);
        };

        const validateSnapshotTree = (snapshot, snapshotIndex, version) => {
            if (!isObjectRecord(snapshot) || !isObjectRecord(snapshot.root) ||
                snapshot.root.type !== "folder") {
                throw new Error("Filesystem snapshot " + snapshotIndex + " has no valid root folder.");
            }

            const visited = new WeakSet();
            const visit = (folder, path) => {
                if (!isObjectRecord(folder) || folder.type !== "folder" ||
                    !isObjectRecord(folder.files) || !isObjectRecord(folder.folders) ||
                    visited.has(folder)) {
                    throw new Error("Malformed or repeated filesystem folder at " + path);
                }
                visited.add(folder);

                for (const name of Object.keys(folder.files)) {
                    const file = folder.files[name];
                    const filePath = path + name;
                    if (!isObjectRecord(file) || file.type !== "file") {
                        throw new Error("Malformed filesystem file entry at " + filePath);
                    }
                    fileCount++;

                    if (version === 0) {
                        if (!hasOwn(file, "content") ||
                            !(typeof file.content === "string" || file.content instanceof Uint8Array) ||
                            hasOwn(file, "contentId") || hasOwn(file, "contentEncoding") ||
                            hasOwn(file, "contentLocator")) {
                            throw new Error("Malformed inline filesystem file at " + filePath);
                        }
                        continue;
                    }

                    if (typeof file.contentId !== "string" || file.contentId.length === 0 ||
                        (file.contentEncoding !== "utf8" && file.contentEncoding !== "bytes") ||
                        hasOwn(file, "content")) {
                        throw new Error("Malformed content reference at " + filePath);
                    }

                    let locator;
                    if (version === 1) {
                        if (hasOwn(file, "contentLocator")) {
                            throw new Error("Version-1 reference has an unexpected locator at " + filePath);
                        }
                        locator = { kind: "legacy", contentId: file.contentId };
                    } else {
                        const storedLocator = file.contentLocator;
                        if (!isObjectRecord(storedLocator)) {
                            throw new Error("Version-2 reference is missing its locator at " + filePath);
                        }
                        if (storedLocator.kind === "legacy" &&
                            storedLocator.contentId === file.contentId) {
                            locator = { kind: "legacy", contentId: file.contentId };
                        } else if (storedLocator.kind === "pack" &&
                            typeof storedLocator.packId === "string" &&
                            storedLocator.packId.length > 0 &&
                            Number.isSafeInteger(storedLocator.entryIndex) &&
                            storedLocator.entryIndex >= 0) {
                            locator = {
                                kind: "pack",
                                packId: storedLocator.packId,
                                entryIndex: storedLocator.entryIndex
                            };
                        } else {
                            throw new Error("Malformed version-2 locator at " + filePath);
                        }
                    }
                    addReference(file.contentId, file.contentEncoding, locator, filePath);
                }

                for (const name of Object.keys(folder.folders)) {
                    visit(folder.folders[name], path + name + "\\");
                }
            };

            visit(snapshot.root, "snapshot[" + snapshotIndex + "]:/");
        };

        snapshots.forEach((snapshot, index) => {
            const version = snapshot && snapshot.contentFormatVersion;
            if (version === undefined) {
                validateSnapshotTree(snapshot, index, 0);
            } else if (version === 1 || version === 2) {
                validateSnapshotTree(snapshot, index, version);
            } else {
                throw new Error("Unsupported filesystem content format version in snapshot " + index);
            }
        });

        return {
            snapshotCount: snapshots.length,
            fileCount,
            contentReferences,
            legacyContentIds,
            livePackIds,
            packEntries
        };
    }
}
