/**
 * Conservative, developer-invoked immutable-content garbage collection.
 *
 * Roots are persisted filesystem snapshots. Marking, integrity validation,
 * index repair, and sweeping share one readwrite transaction across all
 * content-related stores. A failure aborts the transaction before any sweep
 * can commit. This is same-realm coordinated only; it is not a cross-tab lease.
 */
class H2KContentGarbageCollector {
    static STORE_NAMES = ["filesystems", "contents", "contentIndex", "contentPacks"];

    static collect({
        openDatabase = () => H2KIndexedDB.openDatabase(),
        barrier = H2KMaintenanceBarrier
    } = {}) {
        if (!barrier || typeof barrier.tryAcquire !== "function") {
            return Promise.reject(new TypeError("A maintenance admission barrier is required."));
        }

        // Admission must be acquired synchronously, before opening IndexedDB.
        const release = barrier.tryAcquire();
        if (!release) {
            return Promise.reject(new Error("Content collection is unavailable while reset is in progress."));
        }

        return H2KIndexedDB.withTransactionStores(
            H2KContentGarbageCollector.STORE_NAMES,
            "readwrite",
            (stores, transaction, setResult, fail) => {
                const snapshots = [];
                let phase = "mark";
                let deletedIndexEntries = 0;
                let deletedLegacyRecords = 0;
                let deletedPacks = 0;
                let repairedIndexEntries = 0;

                const abort = error => fail(error || new Error("Content collection failed."));
                const requestError = (request, label) =>
                    abort(request.error || new Error(label));

                // Phase 1: read every filesystem snapshot through a cursor.
                const filesystemCursor = stores.filesystems.openCursor();
                filesystemCursor.onerror = () => requestError(filesystemCursor, "Filesystem cursor failed.");
                filesystemCursor.onsuccess = () => {
                    const cursor = filesystemCursor.result;
                    if (cursor) {
                        snapshots.push(cursor.value);
                        cursor.continue();
                        return;
                    }

                    let scan;
                    try {
                        scan = H2KContentReferenceScanner.scanFilesystemSnapshots(snapshots);
                    } catch (error) {
                        abort(error);
                        return;
                    }

                    const references = Array.from(scan.contentReferences.values());
                    const packs = new Map();
                    let validationIndex = 0;

                    // Phase 2: validate every authoritative payload and index
                    // mapping before issuing any deletion request.
                    const validateNext = () => {
                        if (validationIndex >= references.length) {
                            reconcileIndex(0);
                            return;
                        }
                        const reference = references[validationIndex++];
                        const validatePayload = record => {
                            try {
                                const validated = H2KContentRepository.validateRecord(
                                    record, reference.contentId
                                );
                                if (validated.encoding !== reference.encoding) {
                                    throw new Error("Content reference encoding mismatch: " + reference.contentId);
                                }
                                reference.byteLength = validated.byteLength;
                                validateNext();
                            } catch (error) { abort(error); }
                        };

                        if (reference.locator.kind === "legacy") {
                            const request = stores.contents.get(reference.contentId);
                            request.onerror = () => requestError(request, "Legacy content lookup failed.");
                            request.onsuccess = () => {
                                if (request.result === undefined) {
                                    abort(new Error("Referenced legacy content is missing: " + reference.contentId));
                                    return;
                                }
                                validatePayload(request.result);
                            };
                            return;
                        }

                        let pack = packs.get(reference.locator.packId);
                        const validatePackEntry = loadedPack => {
                            try {
                                if (!loadedPack || loadedPack.packVersion !== 1 ||
                                    loadedPack.packId !== reference.locator.packId ||
                                    !Array.isArray(loadedPack.entries)) {
                                    throw new Error("Referenced content pack is malformed: " + reference.locator.packId);
                                }
                                const entry = loadedPack.entries[reference.locator.entryIndex];
                                if (!entry || entry.contentId !== reference.contentId) {
                                    throw new Error("Referenced content pack entry is missing or mismatched: " +
                                        reference.contentId);
                                }
                                validatePayload(entry);
                            } catch (error) { abort(error); }
                        };
                        if (pack) {
                            validatePackEntry(pack);
                            return;
                        }
                        const request = stores.contentPacks.get(reference.locator.packId);
                        request.onerror = () => requestError(request, "Content pack lookup failed.");
                        request.onsuccess = () => {
                            if (request.result === undefined) {
                                abort(new Error("Referenced content pack is missing: " + reference.locator.packId));
                                return;
                            }
                            packs.set(reference.locator.packId, request.result);
                            validatePackEntry(request.result);
                        };
                    };

                    // The index is not a liveness root. Existing live mappings
                    // must agree with the snapshot; missing mappings are repaired.
                    const reconcileIndex = index => {
                        if (index >= references.length) {
                            sweepIndex();
                            return;
                        }
                        const reference = references[index];
                        const request = stores.contentIndex.get(reference.contentId);
                        request.onerror = () => requestError(request, "Content index lookup failed.");
                        request.onsuccess = () => {
                            const indexed = request.result;
                            if (indexed === undefined) {
                                const put = stores.contentIndex.put({
                                    contentId: reference.contentId,
                                    locator: reference.locator,
                                    encoding: reference.encoding,
                                    byteLength: reference.byteLength
                                }, reference.contentId);
                                put.onerror = () => requestError(put, "Live content index repair failed.");
                                put.onsuccess = () => {
                                    repairedIndexEntries++;
                                    reconcileIndex(index + 1);
                                };
                                return;
                            }
                            try {
                                const validated = H2KContentRepository.validateIndexRecord(
                                    indexed, reference.contentId
                                );
                                const expected = reference.locator;
                                const actual = validated.locator;
                                const sameLocator = expected.kind === actual.kind &&
                                    (expected.kind === "legacy"
                                        ? expected.contentId === actual.contentId
                                        : expected.packId === actual.packId &&
                                          expected.entryIndex === actual.entryIndex);
                                if (!sameLocator || validated.encoding !== reference.encoding ||
                                    validated.byteLength !== reference.byteLength) {
                                    throw new Error("Live content index conflicts with filesystem snapshot: " +
                                        reference.contentId);
                                }
                            } catch (error) { abort(error); return; }
                            reconcileIndex(index + 1);
                        };
                    };

                    const sweepIndex = () => {
                        phase = "sweep-index";
                        const request = stores.contentIndex.openCursor();
                        request.onerror = () => requestError(request, "Content index sweep cursor failed.");
                        request.onsuccess = () => {
                            const cursor = request.result;
                            if (!cursor) { sweepLegacy(); return; }
                            if (!scan.contentReferences.has(cursor.primaryKey)) {
                                cursor.delete();
                                deletedIndexEntries++;
                            }
                            cursor.continue();
                        };
                    };

                    const sweepLegacy = () => {
                        phase = "sweep-legacy";
                        const request = stores.contents.openCursor();
                        request.onerror = () => requestError(request, "Legacy content sweep cursor failed.");
                        request.onsuccess = () => {
                            const cursor = request.result;
                            if (!cursor) { sweepPacks(); return; }
                            if (!scan.legacyContentIds.has(cursor.primaryKey)) {
                                cursor.delete();
                                deletedLegacyRecords++;
                            }
                            cursor.continue();
                        };
                    };

                    const sweepPacks = () => {
                        phase = "sweep-packs";
                        const request = stores.contentPacks.openCursor();
                        request.onerror = () => requestError(request, "Content pack sweep cursor failed.");
                        request.onsuccess = () => {
                            const cursor = request.result;
                            if (!cursor) {
                                setResult({
                                    status: "collected",
                                    snapshotCount: scan.snapshotCount,
                                    fileCount: scan.fileCount,
                                    liveContentCount: scan.contentReferences.size,
                                    livePackCount: scan.livePackIds.size,
                                    deletedIndexEntries,
                                    deletedLegacyRecords,
                                    deletedPacks,
                                    repairedIndexEntries
                                });
                                return;
                            }
                            if (!scan.livePackIds.has(cursor.primaryKey)) {
                                cursor.delete();
                                deletedPacks++;
                            }
                            cursor.continue();
                        };
                    };

                    validateNext();
                };
            },
            openDatabase
        ).finally(release);
    }
}
