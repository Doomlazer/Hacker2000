var H2K_PERSISTENCE_DISABLED = false;

/** Same-tab admission barrier for maintenance operations that must finish before reset. */
class H2KMaintenanceBarrier {
    static accepting = true;
    static active = 0;
    static drainWaiters = [];
    static tryAcquire() {
        if (!H2KMaintenanceBarrier.accepting) return null;
        H2KMaintenanceBarrier.active++;
        let released = false;
        return function release() {
            if (released) return;
            released = true;
            H2KMaintenanceBarrier.active--;
            if (H2KMaintenanceBarrier.active === 0) {
                const waiters = H2KMaintenanceBarrier.drainWaiters.splice(0);
                for (const resolve of waiters) resolve();
            }
        };
    }
    static close() {
        H2KMaintenanceBarrier.accepting = false;
        return H2KMaintenanceBarrier.drain();
    }
    static drain() {
        if (H2KMaintenanceBarrier.active === 0) return Promise.resolve();
        return new Promise(resolve => H2KMaintenanceBarrier.drainWaiters.push(resolve));
    }
}

/**
 * Shared IndexedDB boundary for the game's persistence stores.
 * Schema v5 retains legacy filesystem/content records and indexes immutable pack entries by content ID.
 */
class H2KIndexedDB {
    static DB_NAME = "VirtualFileSystemDB";
    static DB_VERSION = 5;

    static openDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(H2KIndexedDB.DB_NAME, H2KIndexedDB.DB_VERSION);
            request.onupgradeneeded = function (event) {
                const db = event.target.result;
                if (!db.objectStoreNames.contains("filesystems")) db.createObjectStore("filesystems");
                if (!db.objectStoreNames.contains("arrays")) db.createObjectStore("arrays");
                if (!db.objectStoreNames.contains("contents")) db.createObjectStore("contents");
                if (!db.objectStoreNames.contains("contentPacks")) {
                    const packs = db.createObjectStore("contentPacks");
                    packs.createIndex("byContentId", "contentIds", { unique: false, multiEntry: true });
                } else if (!request.transaction.objectStore("contentPacks").indexNames.contains("byContentId")) {
                    request.transaction.objectStore("contentPacks").createIndex(
                        "byContentId", "contentIds", { unique: false, multiEntry: true }
                    );
                }
                if (!db.objectStoreNames.contains("contentIndex")) db.createObjectStore("contentIndex");
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    // Multi-store transactions are a separate compatibility surface. Existing
    // single-store callers retain their callback signature and injection point.
    static async withTransactionStores(
        storeNames,
        mode,
        enqueue,
        openDatabase = () => H2KIndexedDB.openDatabase()
    ) {
        if (!Array.isArray(storeNames) || storeNames.length === 0 ||
            storeNames.some(name => typeof name !== "string" || name.length === 0)) {
            throw new TypeError("H2KIndexedDB.withTransactionStores requires a non-empty array of store names.");
        }
        if (new Set(storeNames).size !== storeNames.length) {
            throw new TypeError("H2KIndexedDB.withTransactionStores store names must be unique.");
        }
        if (typeof enqueue !== "function") {
            throw new TypeError("H2KIndexedDB.withTransactionStores requires an enqueue callback.");
        }

        const db = await openDatabase();
        try {
            return await new Promise((resolve, reject) => {
                let result;
                let settled = false;
                let transaction;
                const finishWithError = error => {
                    if (settled) return;
                    settled = true;
                    reject(error || new Error("IndexedDB transaction failed."));
                };

                try {
                    transaction = db.transaction(storeNames, mode);
                } catch (error) {
                    finishWithError(error);
                    return;
                }

                transaction.oncomplete = () => {
                    if (!settled) {
                        settled = true;
                        resolve(result);
                    }
                };
                transaction.onerror = () => finishWithError(
                    transaction.error || new Error("IndexedDB transaction failed.")
                );
                transaction.onabort = () => finishWithError(
                    transaction.error || new Error("IndexedDB transaction aborted.")
                );

                const stores = Object.create(null);
                try {
                    for (const storeName of storeNames) {
                        stores[storeName] = transaction.objectStore(storeName);
                    }
                } catch (error) {
                    finishWithError(error);
                    try { transaction.abort(); } catch (_) {
                        // The transaction may already have completed or aborted.
                    }
                    return;
                }

                const setResult = value => { result = value; };
                const fail = error => {
                    if (settled) return;
                    finishWithError(error);
                    try { transaction.abort(); } catch (_) {
                        // The transaction may already have completed or aborted.
                    }
                };

                try {
                    enqueue(stores, transaction, setResult, fail);
                } catch (error) {
                    fail(error);
                }
            });
        } finally {
            db.close();
        }
    }

    static async withTransaction(storeName, mode, enqueue, openDatabase = () => H2KIndexedDB.openDatabase()) {
        const db = await openDatabase();
        try {
            return await new Promise((resolve, reject) => {
                let result;
                let settled = false;
                const transaction = db.transaction(storeName, mode);
                const finishWithError = error => {
                    if (settled) return;
                    settled = true;
                    reject(error || new Error("IndexedDB transaction failed."));
                };

                transaction.oncomplete = () => {
                    if (!settled) resolve(result);
                };
                transaction.onerror = () => finishWithError(
                    transaction.error || new Error("IndexedDB transaction failed.")
                );
                transaction.onabort = () => finishWithError(
                    transaction.error || new Error("IndexedDB transaction aborted.")
                );

                const setResult = value => { result = value; };
                const fail = error => {
                    if (settled) return;
                    finishWithError(error);
                    try { transaction.abort(); } catch (_) {
                        // The transaction may already have completed or aborted.
                    }
                };

                try {
                    enqueue(transaction.objectStore(storeName), transaction, setResult, fail);
                } catch (error) {
                    fail(error);
                }
            });
        } finally {
            db.close();
        }
    }
}


/**
 * Isolated immutable-content repository primitives.
 *
 * The repository supports both isolated test primitives and the production
 * FileSystem save/load path. Payloads are prepared before opening a transaction;
 * putPrepared() is called only from an active contents-store request callback chain.
 */
class H2KContentRepository {
    static RECORD_VERSION = 1;
    // Keep individual immutable packs small enough to bound read/write amplification.
    static MAX_PACK_ENTRIES = 128;
    static MAX_PACK_BYTES = 1024 * 1024;

    static async preparePayload(payload, encoding = "utf8", digest = null) {
        if (encoding !== "utf8" && encoding !== "bytes") {
            throw new TypeError("Content encoding must be utf8 or bytes.");
        }

        let storedPayload;
        let byteLength;
        if (encoding === "utf8") {
            if (typeof payload !== "string") {
                throw new TypeError("UTF-8 content payload must be a string.");
            }
            storedPayload = payload;
            byteLength = new TextEncoder().encode(payload).byteLength;
        } else {
            if (!(payload instanceof Uint8Array)) {
                throw new TypeError("Binary content payload must be a Uint8Array.");
            }
            storedPayload = new Uint8Array(payload);
            byteLength = storedPayload.byteLength;
        }

        let hash = null;
        let contentId;
        if (typeof digest === "function") {
            hash = await digest(storedPayload, encoding);
        } else if (globalThis.crypto && globalThis.crypto.subtle &&
                   typeof globalThis.crypto.subtle.digest === "function") {
            const bytes = encoding === "utf8"
                ? new TextEncoder().encode(storedPayload)
                : storedPayload;
            const digestBuffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
            hash = Array.from(new Uint8Array(digestBuffer), value =>
                value.toString(16).padStart(2, "0")
            ).join("");
        }

        if (hash !== null && (typeof hash !== "string" || hash.length === 0)) {
            throw new TypeError("Content digest must be a non-empty string.");
        }
        if (hash) {
            contentId = "sha256:" + hash.toLowerCase();
        } else {
            const randomId = globalThis.crypto && typeof globalThis.crypto.randomUUID === "function"
                ? globalThis.crypto.randomUUID()
                : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) +
                  "-" + H2KContentRepository._fallbackSequence++;
            contentId = "unique:" + randomId;
        }

        return {
            contentId,
            record: {
                recordVersion: H2KContentRepository.RECORD_VERSION,
                encoding,
                payload: storedPayload,
                byteLength,
                hashAlgorithm: hash ? "SHA-256" : null,
                hash: hash ? hash.toLowerCase() : null
            }
        };
    }

    static _fallbackSequence = 0;

    static _payloadsEqual(left, right) {
        if (!left || !right || left.encoding !== right.encoding) return false;
        if (left.encoding === "utf8") return left.payload === right.payload;
        if (!(left.payload instanceof Uint8Array) ||
            !(right.payload instanceof Uint8Array) ||
            left.payload.byteLength !== right.payload.byteLength) return false;
        for (let i = 0; i < left.payload.byteLength; i++) {
            if (left.payload[i] !== right.payload[i]) return false;
        }
        return true;
    }

    /**
     * Validate and defensively copy a stored immutable-content record.
     * The digest is metadata for identity/deduplication, not authentication.
     */
    static validateRecord(record, expectedContentId = null) {
        if (!record || typeof record !== "object" ||
            record.recordVersion !== H2KContentRepository.RECORD_VERSION) {
            throw new Error("Unsupported or malformed content record version.");
        }
        if (typeof record.contentId !== "string" || record.contentId.length === 0 ||
            (expectedContentId !== null && record.contentId !== expectedContentId)) {
            throw new Error("Content record identity does not match its reference.");
        }
        if (record.encoding !== "utf8" && record.encoding !== "bytes") {
            throw new Error("Content record has an unsupported encoding.");
        }

        let payload;
        let actualByteLength;
        if (record.encoding === "utf8") {
            if (typeof record.payload !== "string") {
                throw new Error("UTF-8 content record payload is malformed.");
            }
            payload = record.payload;
            actualByteLength = new TextEncoder().encode(payload).byteLength;
        } else {
            if (!(record.payload instanceof Uint8Array)) {
                throw new Error("Binary content record payload is malformed.");
            }
            payload = new Uint8Array(record.payload);
            actualByteLength = payload.byteLength;
        }

        if (!Number.isSafeInteger(record.byteLength) ||
            record.byteLength < 0 || record.byteLength !== actualByteLength) {
            throw new Error("Content record byte length does not match its payload.");
        }
        const hasHash = record.hash !== null && record.hash !== undefined;
        const hasAlgorithm = record.hashAlgorithm !== null && record.hashAlgorithm !== undefined;
        if (hasHash !== hasAlgorithm ||
            (hasHash && (typeof record.hash !== "string" || record.hash.length === 0 ||
                         typeof record.hashAlgorithm !== "string" || record.hashAlgorithm.length === 0))) {
            throw new Error("Content record digest metadata is malformed.");
        }

        return {
            contentId: record.contentId,
            recordVersion: record.recordVersion,
            encoding: record.encoding,
            payload,
            byteLength: actualByteLength,
            hashAlgorithm: hasAlgorithm ? record.hashAlgorithm : null,
            hash: hasHash ? record.hash : null
        };
    }

    /**
     * Validate write-time index metadata before following its storage locator.
     * The index is an optimization, so malformed entries fail the save rather
     * than being trusted or silently replaced.
     */
    static validateIndexRecord(indexed, expectedContentId) {
        if (!indexed || typeof indexed !== "object" ||
            indexed.contentId !== expectedContentId ||
            (indexed.encoding !== "utf8" && indexed.encoding !== "bytes") ||
            !Number.isSafeInteger(indexed.byteLength) || indexed.byteLength < 0) {
            throw new Error("Content index record is malformed: " + expectedContentId);
        }
        const locator = indexed.locator;
        if (!locator || typeof locator !== "object") {
            throw new Error("Content index locator is malformed: " + expectedContentId);
        }
        if (locator.kind === "legacy") {
            if (locator.contentId !== expectedContentId) {
                throw new Error("Legacy content index identity mismatch: " + expectedContentId);
            }
        } else if (locator.kind === "pack") {
            if (typeof locator.packId !== "string" || locator.packId.length === 0 ||
                !Number.isSafeInteger(locator.entryIndex) || locator.entryIndex < 0) {
                throw new Error("Packed content index locator is malformed: " + expectedContentId);
            }
        } else {
            throw new Error("Content index locator kind is unsupported: " + expectedContentId);
        }
        return {
            contentId: indexed.contentId,
            encoding: indexed.encoding,
            byteLength: indexed.byteLength,
            locator: locator.kind === "legacy"
                ? { kind: "legacy", contentId: locator.contentId }
                : { kind: "pack", packId: locator.packId, entryIndex: locator.entryIndex }
        };
    }

    /**
     * Read one content record from an active transaction's request callback
     * chain. Missing or malformed references are explicit errors.
     */
    static readPrepared(store, contentId, onResolved, onError) {
        if (!store || typeof store.get !== "function") {
            throw new TypeError("A content object store is required.");
        }
        if (typeof contentId !== "string" || contentId.length === 0 ||
            typeof onResolved !== "function" || typeof onError !== "function") {
            throw new TypeError("A content ID and read callbacks are required.");
        }

        try {
            const request = store.get(contentId);
            request.onerror = () => onError(request.error || new Error("Content lookup failed."));
            request.onsuccess = () => {
                try {
                    if (request.result === undefined) {
                        throw new Error("Content record not found: " + contentId);
                    }
                    onResolved(H2KContentRepository.validateRecord(request.result, contentId));
                } catch (error) {
                    onError(error);
                }
            };
        } catch (error) {
            onError(error);
        }
    }

    /**
     * Materialize a validated immutable payload into a runtime file entry.
     * Entry metadata remains local; only its content property is hydrated.
     */
    static hydrateEntry(entry, record) {
        if (!entry || typeof entry !== "object" ||
            typeof entry.contentId !== "string" || entry.contentId.length === 0) {
            throw new TypeError("A filesystem entry with a contentId is required.");
        }
        const validated = H2KContentRepository.validateRecord(record, entry.contentId);
        return Object.assign({}, entry, {
            content: validated.encoding === "bytes"
                ? new Uint8Array(validated.payload)
                : validated.payload
        });
    }

    /**
     * Prepare a detached filesystem root for content-addressed persistence.
     * The returned plan contains payloads prepared outside IndexedDB and a
     * synchronous builder that replaces inline file bodies with references.
     * It does not mutate the caller's live tree.
     */
    static async prepareFilesystemSnapshot(root) {
        if (!root || typeof root !== "object" || root.type !== "folder") {
            throw new TypeError("A filesystem root folder is required.");
        }
        const detachedRoot = structuredClone(root);
        const preparedEntries = [];
        const fileEntries = [];
        const visited = new WeakSet();
        // Keep traversal deterministic and await all digest preparation before
        // opening IndexedDB; recursion is walked synchronously below.
        const collect = folder => {
            if (!folder || typeof folder !== "object" || folder.type !== "folder" ||
                !folder.folders || typeof folder.folders !== "object" ||
                !folder.files || typeof folder.files !== "object" || visited.has(folder)) {
                throw new TypeError("Filesystem snapshot contains a malformed or repeated folder.");
            }
            visited.add(folder);
            for (const name of Object.keys(folder.files)) {
                const file = folder.files[name];
                if (!file || typeof file !== "object" || file.type !== "file" ||
                    !Object.prototype.hasOwnProperty.call(file, "content")) {
                    throw new TypeError("Filesystem snapshot contains a malformed file: " + name);
                }
                const encoding = file.content instanceof Uint8Array ? "bytes" : "utf8";
                if (encoding === "utf8" && typeof file.content !== "string") {
                    throw new TypeError("Filesystem file content must be a string or Uint8Array: " + name);
                }
                const referenceKey = "file-" + preparedEntries.length;
                fileEntries.push({ referenceKey, encoding });
                preparedEntries.push({ referenceKey, payload: file.content, encoding });
            }
            for (const name of Object.keys(folder.folders)) collect(folder.folders[name]);
        };
        collect(detachedRoot);
        const resolvedEntries = await Promise.all(preparedEntries.map(async entry => ({
            referenceKey: entry.referenceKey,
            prepared: await H2KContentRepository.preparePayload(entry.payload, entry.encoding)
        })));
        return {
            preparedEntries: resolvedEntries,
            buildSnapshot(references) {
                const persistedRoot = structuredClone(detachedRoot);
                let fileIndex = 0;
                const encode = folder => {
                    for (const name of Object.keys(folder.files)) {
                        const file = folder.files[name];
                        const metadata = fileEntries[fileIndex++];
                        const reference = references[metadata.referenceKey];
                        if (!reference || typeof reference.contentId !== "string" ||
                            !reference.locator || reference.encoding !== metadata.encoding) {
                            throw new Error("Missing resolved content locator: " + metadata.referenceKey);
                        }
                        delete file.content;
                        file.contentId = reference.contentId;
                        file.contentEncoding = reference.encoding;
                        file.contentLocator = structuredClone(reference.locator);
                    }
                    for (const name of Object.keys(folder.folders)) encode(folder.folders[name]);
                };
                encode(persistedRoot);
                return { contentFormatVersion: 2, root: persistedRoot };
            }
        };
    }

    /**
     * Hydrate a content-format filesystem snapshot into a detached runtime
     * tree. Legacy inline-content snapshots are cloned and returned unchanged.
     * Every file receives its own payload object, even when references dedupe.
     */
    static async hydrateFilesystemSnapshots(
        snapshots,
        openDatabase = () => H2KIndexedDB.openDatabase(),
        cloneSnapshots = true
    ) {
        if (!Array.isArray(snapshots)) throw new TypeError("Filesystem snapshots must be provided as an array.");
        const hydratedSnapshots = snapshots.map(snapshot => {
            if (!snapshot || typeof snapshot !== "object") throw new TypeError("A filesystem snapshot object is required.");
            if (snapshot.contentFormatVersion === undefined) return cloneSnapshots ? structuredClone(snapshot) : snapshot;
            if (![1, 2].includes(snapshot.contentFormatVersion) || !snapshot.root ||
                typeof snapshot.root !== "object" || snapshot.root.type !== "folder") {
                throw new Error("Unsupported or malformed content filesystem snapshot.");
            }
            return cloneSnapshots ? structuredClone(snapshot) : snapshot;
        });
        const references = [];
        const packIds = new Set();
        const legacyIds = new Set();
        for (const snapshot of hydratedSnapshots) {
            if (snapshot.contentFormatVersion === undefined) continue;
            const version = snapshot.contentFormatVersion;
            const visited = new WeakSet();
            const visit = folder => {
                if (!folder || typeof folder !== "object" || folder.type !== "folder" ||
                    !folder.folders || typeof folder.folders !== "object" ||
                    !folder.files || typeof folder.files !== "object" || visited.has(folder)) {
                    throw new Error("Content filesystem snapshot contains a malformed folder tree.");
                }
                visited.add(folder);
                for (const name of Object.keys(folder.files)) {
                    const file = folder.files[name];
                    if (!file || typeof file !== "object" ||
                        typeof file.contentId !== "string" || !file.contentId ||
                        (file.contentEncoding !== "utf8" && file.contentEncoding !== "bytes") ||
                        Object.prototype.hasOwnProperty.call(file, "content")) {
                        throw new Error("Content filesystem snapshot contains a malformed file reference: " + name);
                    }
                    let locator;
                    if (version === 1) {
                        locator = { kind: "legacy", contentId: file.contentId };
                        legacyIds.add(file.contentId);
                    } else {
                        locator = file.contentLocator;
                        if (!locator || typeof locator !== "object") {
                            throw new Error("Version-2 content reference is missing its storage locator.");
                        }
                        if (locator.kind === "legacy" && typeof locator.contentId === "string") {
                            legacyIds.add(locator.contentId);
                        } else if (locator.kind === "pack" && typeof locator.packId === "string" &&
                                   Number.isSafeInteger(locator.entryIndex) && locator.entryIndex >= 0) {
                            packIds.add(locator.packId);
                        } else {
                            throw new Error("Version-2 content locator is malformed.");
                        }
                    }
                    references.push({ file, locator, contentId: file.contentId, encoding: file.contentEncoding });
                }
                for (const name of Object.keys(folder.folders)) visit(folder.folders[name]);
            };
            visit(snapshot.root);
        }
        if (references.length === 0) return hydratedSnapshots;
        return H2KIndexedDB.withTransactionStores(
            ["contents", "contentPacks"], "readonly",
            (stores, transaction, setResult, fail) => {
                const legacyRecords = new Map();
                const packs = new Map();
                let pending = legacyIds.size + packIds.size;
                const finish = () => {
                    if (pending !== 0) return;
                    try {
                        for (const ref of references) {
                            let record;
                            if (ref.locator.kind === "legacy") {
                                record = legacyRecords.get(ref.locator.contentId);
                            } else {
                                const pack = packs.get(ref.locator.packId);
                                const entry = pack?.entries?.[ref.locator.entryIndex];
                                if (!pack || pack.packVersion !== 1 || !entry ||
                                    entry.contentId !== ref.contentId) {
                                    throw new Error("Content pack locator is missing or invalid: " + ref.contentId);
                                }
                                record = entry;
                            }
                            const validated = H2KContentRepository.validateRecord(record, ref.contentId);
                            if (validated.encoding !== ref.encoding) {
                                throw new Error("Content reference encoding mismatch: " + ref.contentId);
                            }
                            ref.file.content = validated.encoding === "bytes"
                                ? new Uint8Array(validated.payload) : validated.payload;
                            delete ref.file.contentId;
                            delete ref.file.contentEncoding;
                            delete ref.file.contentLocator;
                        }
                        setResult(hydratedSnapshots);
                    } catch (error) { fail(error); }
                };
                for (const id of legacyIds) {
                    const request = stores.contents.get(id);
                    request.onerror = () => fail(request.error || new Error("Legacy content lookup failed: " + id));
                    request.onsuccess = () => {
                        if (request.result === undefined) { fail(new Error("Legacy content record not found: " + id)); return; }
                        legacyRecords.set(id, request.result);
                        pending--;
                        finish();
                    };
                }
                for (const id of packIds) {
                    const request = stores.contentPacks.get(id);
                    request.onerror = () => fail(request.error || new Error("Content pack lookup failed: " + id));
                    request.onsuccess = () => {
                        if (request.result === undefined) { fail(new Error("Content pack not found: " + id)); return; }
                        packs.set(id, request.result);
                        pending--;
                        finish();
                    };
                }
            },
            openDatabase
        );
    }

    static async hydrateFilesystemSnapshot(
        snapshot,
        openDatabase = () => H2KIndexedDB.openDatabase()
    ) {
        return (await H2KContentRepository.hydrateFilesystemSnapshots(
            [snapshot], openDatabase
        ))[0];
    }

    /**
     * Resolve or insert a prepared record without awaiting inside the
     * IndexedDB transaction. Must be called while the transaction is active.
     * Result is delivered through onResolved; errors abort through onError.
     */
    static putPrepared(store, prepared, onResolved, onError) {
        if (!store || typeof store.get !== "function" || typeof store.add !== "function") {
            throw new TypeError("A content object store is required.");
        }
        if (!prepared || typeof prepared.contentId !== "string" ||
            !prepared.record || typeof onResolved !== "function" ||
            typeof onError !== "function") {
            throw new TypeError("Invalid prepared content record or callbacks.");
        }

        const tryKey = (key, collisionIndex) => {
            const request = store.get(key);
            request.onerror = () => onError(request.error || new Error("Content lookup failed."));
            request.onsuccess = () => {
                const existing = request.result;
                if (existing !== undefined) {
                    if (H2KContentRepository._payloadsEqual(existing, prepared.record)) {
                        onResolved(key, false);
                        return;
                    }
                    tryKey(prepared.contentId + "~" + (collisionIndex + 1), collisionIndex + 1);
                    return;
                }

                const record = Object.assign({}, prepared.record, { contentId: key });
                const addRequest = store.add(record, key);
                addRequest.onerror = () => onError(addRequest.error || new Error("Content insertion failed."));
                addRequest.onsuccess = () => onResolved(key, true);
            };
        };

        try {
            tryKey(prepared.contentId, 0);
        } catch (error) {
            onError(error);
        }
    }

    // Per-node ordering for the isolated batch API. This queue is deliberately
    // separate from FileSystem's production save queue until integration.
    static _batchQueues = new Map();

    static _enqueueBatch(nodeID, operation) {
        const previous = H2KContentRepository._batchQueues.get(nodeID) || Promise.resolve();
        const current = previous.catch(() => undefined).then(operation);
        const tail = current.catch(() => undefined);
        H2KContentRepository._batchQueues.set(nodeID, tail);
        tail.finally(() => {
            if (H2KContentRepository._batchQueues.get(nodeID) === tail) {
                H2KContentRepository._batchQueues.delete(nodeID);
            }
        });
        return current;
    }

    /**
     * Atomically persist prepared immutable payloads and the filesystem
     * snapshot that references them. Payload preparation and snapshot capture
     * belong to the caller and must finish before this method is invoked.
     *
     * buildSnapshot receives a map from each caller-supplied referenceKey to
     * its collision-resolved contentId. It must be synchronous and return the
     * complete persisted filesystem snapshot. This API is test-isolated: it
     * does not create stores or alter FileSystem.save().
     */
    static commitPreparedBatch(
        nodeID,
        preparedEntries,
        buildSnapshot,
        openDatabase = () => H2KIndexedDB.openDatabase()
    ) {
        const validationError = H2KContentRepository._validateBatch(
            nodeID, preparedEntries, buildSnapshot
        );
        if (validationError) return Promise.reject(validationError);

        // Isolated convenience API retains its own queue. Production-style
        // coordinators call the unqueued transaction body from their queue.
        return H2KContentRepository._enqueueBatch(nodeID, () =>
            H2KContentRepository.commitPreparedBatchUnqueued(
                nodeID, preparedEntries, buildSnapshot, openDatabase
            )
        );
    }

    static _validateBatch(nodeID, preparedEntries, buildSnapshot) {
        if ((typeof nodeID !== "string" && typeof nodeID !== "number") || nodeID === "") {
            return new TypeError("A filesystem node ID is required.");
        }
        if (!Array.isArray(preparedEntries) || typeof buildSnapshot !== "function") {
            return new TypeError("Prepared entries and a snapshot builder are required.");
        }
        const seenKeys = new Set();
        for (const entry of preparedEntries) {
            if (!entry || typeof entry.referenceKey !== "string" ||
                entry.referenceKey.length === 0 || seenKeys.has(entry.referenceKey) ||
                !entry.prepared || typeof entry.prepared.contentId !== "string" ||
                !entry.prepared.record) {
                return new TypeError("Batch entries require unique reference keys and prepared payloads.");
            }
            seenKeys.add(entry.referenceKey);
        }
        return null;
    }

    // Transaction body with no queue of its own. The caller must provide
    // ordering and ensure preparation is complete before calling this method.
    // Preserve the historical single-filesystem result shape for existing callers.
    static commitPreparedBatchUnqueued(
        nodeID,
        preparedEntries,
        buildSnapshot,
        openDatabase = () => H2KIndexedDB.openDatabase()
    ) {
        const validationError = H2KContentRepository._validateBatch(nodeID, preparedEntries, buildSnapshot);
        if (validationError) return Promise.reject(validationError);
        return H2KContentRepository.commitPreparedFilesystemBatchUnqueued(
            [{ nodeID, preparedEntries, buildSnapshot }], openDatabase
        ).then(results => results[0]);
    }

    // One atomic transaction for multiple filesystems. Reference keys are
    // namespaced internally so identical per-filesystem keys remain distinct.
    static commitPreparedFilesystemBatchUnqueued(
        plans,
        openDatabase = () => H2KIndexedDB.openDatabase(),
        { onTiming = null } = {}
    ) {
        if (onTiming !== null && typeof onTiming !== "function") {
            return Promise.reject(new TypeError("Batch transaction onTiming must be a function."));
        }
        if (!Array.isArray(plans) || plans.length === 0) {
            return Promise.reject(new TypeError("A non-empty filesystem batch is required."));
        }
        const seenNodeIDs = new Set();
        const normalizedPlans = [];
        const preparedEntries = [];
        for (let planIndex = 0; planIndex < plans.length; planIndex++) {
            const plan = plans[planIndex];
            if (!plan || seenNodeIDs.has(plan.nodeID)) {
                return Promise.reject(new TypeError("Filesystem batch node IDs must be unique."));
            }
            seenNodeIDs.add(plan.nodeID);
            const validationError = H2KContentRepository._validateBatch(
                plan.nodeID, plan.preparedEntries, plan.buildSnapshot
            );
            if (validationError) return Promise.reject(validationError);
            const normalizedEntries = plan.preparedEntries.map(entry => {
                const normalized = {
                    referenceKey: "filesystem-" + planIndex + "-" + entry.referenceKey,
                    localReferenceKey: entry.referenceKey,
                    prepared: entry.prepared
                };
                preparedEntries.push(normalized);
                return normalized;
            });
            normalizedPlans.push({
                nodeID: plan.nodeID,
                buildSnapshot: plan.buildSnapshot,
                preparedEntries: normalizedEntries
            });
        }

        const timingEnabled = typeof onTiming === "function";
        const timing = timingEnabled ? {
            filesystemCount: normalizedPlans.length,
            preparedEntryCount: preparedEntries.length,
            hashGroupCount: 0,
            payloadGroupCount: 0,
            contentIndexLookupCount: 0,
            legacyLookupCount: 0,
            locatorLookupCount: 0,
            contentIndexWriteCount: 0,
            packWriteCount: 0,
            filesystemPutCount: 0,
            groupingMs: 0,
            payloadResolutionWallMs: 0,
            packWriteWallMs: 0,
            snapshotBuildMs: 0,
            filesystemPutWallMs: 0,
            databaseOpenMs: 0,
            transactionWallMs: 0
        } : null;
        const transactionStartedAt = timingEnabled ? performance.now() : 0;
        const timedOpenDatabase = timingEnabled
            ? async () => {
                const startedAt = performance.now();
                try {
                    return await openDatabase();
                } finally {
                    timing.databaseOpenMs += performance.now() - startedAt;
                }
            }
            : openDatabase;

        return H2KIndexedDB.withTransactionStores(
            ["filesystems", "contents", "contentIndex", "contentPacks"], "readwrite",
            (stores, transaction, setResult, fail) => {
                const transactionCallbackStartedAt = timingEnabled ? performance.now() : 0;
                const resolved = Object.create(null);
                const newPacks = [];
                const stagedContentById = new Map();
                const packCache = new Map();
                const pendingPackReads = new Map();
                let activePackId = null;
                let activePackEntries = [];
                let activePackBytes = 0;
                let completedGroups = 0;
                let payloadGroupsTotal = 0;
                let failed = false;

                const createPackId = () => "pack:" + (globalThis.crypto?.randomUUID
                    ? globalThis.crypto.randomUUID()
                    : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
                const finishActivePack = () => {
                    if (activePackEntries.length === 0) return;
                    newPacks.push({
                        packVersion: 1,
                        packId: activePackId,
                        contentIds: activePackEntries
                            .filter(entry => entry !== null && entry !== undefined)
                            .map(entry => entry.contentId),
                        entries: activePackEntries
                    });
                    activePackId = null;
                    activePackEntries = [];
                    activePackBytes = 0;
                };
                const readLocatorRecord = (locator, callback) => {
                    if (locator.kind === "legacy") {
                        if (timingEnabled) timing.locatorLookupCount++;
                        const request = stores.contents.get(locator.contentId);
                        request.onerror = () => fail(request.error || new Error("Legacy content lookup failed."));
                        request.onsuccess = () => callback(request.result);
                    } else if (locator.kind === "pack") {
                        if (timingEnabled) timing.locatorLookupCount++;
                        // New packs are staged in memory until all payload groups
                        // resolve. A collision lookup may point at an earlier entry
                        // from this same transaction, so consult staged entries first.
                        if (activePackId === locator.packId) {
                            callback(activePackEntries[locator.entryIndex]);
                            return;
                        }
                        const stagedPack = newPacks.find(pack => pack.packId === locator.packId);
                        if (stagedPack) {
                            callback(stagedPack.entries[locator.entryIndex]);
                            return;
                        }
                        const request = stores.contentPacks.get(locator.packId);
                        request.onerror = () => fail(request.error || new Error("Content pack lookup failed."));
                        request.onsuccess = () => callback(request.result?.entries?.[locator.entryIndex]);
                    } else {
                        fail(new Error("Unknown content index locator."));
                    }
                };

                const finish = () => {
                    if (failed || completedGroups !== payloadGroupsTotal) return;
                    finishActivePack();

                    const writeFilesystem = () => {
                        const results = [];
                        const filesystemPutStartedAt = timingEnabled ? performance.now() : 0;
                        const writeAt = planIndex => {
                            if (planIndex >= normalizedPlans.length) {
                                if (timingEnabled) {
                                    timing.filesystemPutWallMs = performance.now() - filesystemPutStartedAt;
                                }
                                setResult(results);
                                return;
                            }
                            const plan = normalizedPlans[planIndex];
                            const localReferences = Object.create(null);
                            for (const entry of plan.preparedEntries) {
                                localReferences[entry.localReferenceKey] = resolved[entry.referenceKey];
                            }
                            let snapshot;
                            try {
                                const buildStartedAt = timingEnabled ? performance.now() : 0;
                                snapshot = plan.buildSnapshot(localReferences);
                                if (timingEnabled) timing.snapshotBuildMs += performance.now() - buildStartedAt;
                                if (snapshot === undefined) {
                                    throw new TypeError("The filesystem snapshot builder returned undefined.");
                                }
                            } catch (error) {
                                failed = true;
                                fail(error);
                                return;
                            }
                            if (timingEnabled) timing.filesystemPutCount++;
                            const request = stores.filesystems.put(snapshot, plan.nodeID);
                            request.onerror = () => {
                                failed = true;
                                fail(request.error || new Error("Filesystem snapshot write failed."));
                            };
                            request.onsuccess = () => {
                                results.push({
                                    nodeID: plan.nodeID,
                                    references: Object.assign({}, localReferences)
                                });
                                writeAt(planIndex + 1);
                            };
                        };
                        writeAt(0);
                    };

                    const writePackAt = packIndex => {
                        if (packIndex >= newPacks.length) {
                            if (timingEnabled) {
                                timing.packWriteWallMs = performance.now() - packWriteStartedAt;
                            }
                            writeFilesystem();
                            return;
                        }
                        const pack = newPacks[packIndex];
                        if (!pack.entries.some(entry => entry !== null && entry !== undefined)) {
                            writePackAt(packIndex + 1);
                            return;
                        }
                        if (timingEnabled) timing.packWriteCount++;
                        const request = stores.contentPacks.add(pack, pack.packId);
                        request.onerror = () => {
                            failed = true;
                            fail(request.error || new Error("Content pack insertion failed."));
                        };
                        request.onsuccess = () => writePackAt(packIndex + 1);
                    };
                    const packWriteStartedAt = timingEnabled ? performance.now() : 0;
                    writePackAt(0);
                };

                // Resolve one payload group. Every group's initial index lookup is
                // enqueued immediately, rather than serializing all file lookups
                // behind the previous file's index/content/index-write callbacks.
                // This keeps IndexedDB work concurrent while preserving atomicity.
                const resolvePayloadGroup = (group, candidate, collision, onResolved) => {
                    if (failed) return;

                    const prepared = group.prepared;
                    if (timingEnabled) timing.contentIndexLookupCount++;
                    const indexRequest = stores.contentIndex.get(candidate);
                    indexRequest.onerror = () => {
                        failed = true;
                        fail(indexRequest.error || new Error("Content index lookup failed."));
                    };
                    indexRequest.onsuccess = () => {
                        if (failed) return;
                        const indexed = indexRequest.result;

                        const reuseLegacyOrCreate = () => {
                            if (timingEnabled) timing.legacyLookupCount++;
                            const legacyRequest = stores.contents.get(candidate);
                            legacyRequest.onerror = () => {
                                failed = true;
                                fail(legacyRequest.error || new Error("Legacy content lookup failed."));
                            };
                            legacyRequest.onsuccess = () => {
                                if (failed) return;
                                const legacy = legacyRequest.result;
                                if (legacy !== undefined) {
                                    if (H2KContentRepository._payloadsEqual(legacy, prepared.record)) {
                                        const locator = { kind: "legacy", contentId: candidate };
                                        if (timingEnabled) timing.contentIndexWriteCount++;
                                        const putIndex = stores.contentIndex.put({
                                            contentId: candidate,
                                            locator,
                                            encoding: prepared.record.encoding,
                                            byteLength: prepared.record.byteLength
                                        }, candidate);
                                        putIndex.onerror = () => {
                                            failed = true;
                                            fail(putIndex.error || new Error("Content index write failed."));
                                        };
                                        putIndex.onsuccess = () => onResolved({
                                            contentId: candidate,
                                            encoding: prepared.record.encoding,
                                            locator
                                        });
                                        return;
                                    }
                                    resolvePayloadGroup(group, prepared.contentId + "~" + (collision + 1),
                                        collision + 1, onResolved);
                                    return;
                                }

                                if (activePackEntries.length > 0 &&
                                    (activePackEntries.length >= H2KContentRepository.MAX_PACK_ENTRIES ||
                                     activePackBytes + prepared.record.byteLength > H2KContentRepository.MAX_PACK_BYTES)) {
                                    finishActivePack();
                                }
                                if (!activePackId) activePackId = createPackId();
                                const locator = {
                                    kind: "pack",
                                    packId: activePackId,
                                    entryIndex: activePackEntries.length
                                };
                                const record = Object.assign({}, prepared.record, { contentId: candidate });
                                activePackEntries.push(record);
                                activePackBytes += record.byteLength;
                                if (timingEnabled) timing.contentIndexWriteCount++;
                                const putIndex = stores.contentIndex.put({
                                    contentId: candidate,
                                    locator,
                                    encoding: record.encoding,
                                    byteLength: record.byteLength
                                }, candidate);
                                putIndex.onerror = () => {
                                    failed = true;
                                    fail(putIndex.error || new Error("Content index write failed."));
                                };
                                putIndex.onsuccess = () => onResolved({
                                    contentId: candidate,
                                    encoding: record.encoding,
                                    locator
                                });
                            };
                        };

                        if (indexed === undefined) {
                            reuseLegacyOrCreate();
                            return;
                        }

                        let validatedIndex;
                        try {
                            validatedIndex = H2KContentRepository.validateIndexRecord(indexed, candidate);
                        } catch (error) {
                            failed = true;
                            fail(error);
                            return;
                        }
                        readLocatorRecord(validatedIndex.locator, record => {
                            if (failed) return;
                            try {
                                if (!record) {
                                    throw new Error("Indexed content locator points to a missing payload: " + candidate);
                                }
                                const validated = H2KContentRepository.validateRecord(record, candidate);
                                if (validated.encoding !== validatedIndex.encoding ||
                                    validated.byteLength !== validatedIndex.byteLength) {
                                    throw new Error("Content index metadata does not match its payload: " + candidate);
                                }
                                if (H2KContentRepository._payloadsEqual(validated, prepared.record)) {
                                    onResolved({
                                        contentId: candidate,
                                        encoding: prepared.record.encoding,
                                        locator: validatedIndex.locator
                                    });
                                } else {
                                    resolvePayloadGroup(group, prepared.contentId + "~" + (collision + 1),
                                        collision + 1, onResolved);
                                }
                            } catch (error) {
                                failed = true;
                                fail(error);
                            }
                        });
                    };
                };

                // Fresh v5 databases resolve through the multi-entry pack index.
                // Existing v4/legacy index mappings remain a compatibility fallback.
                const readIndexedPack = (packId, callback) => {
                    const cached = packCache.get(packId);
                    if (cached) {
                        callback(cached);
                        return;
                    }
                    const waiters = pendingPackReads.get(packId);
                    if (waiters) {
                        waiters.push(callback);
                        return;
                    }
                    pendingPackReads.set(packId, [callback]);
                    const request = stores.contentPacks.get(packId);
                    request.onerror = () => {
                        pendingPackReads.delete(packId);
                        failed = true;
                        fail(request.error || new Error("Content pack read failed."));
                    };
                    request.onsuccess = () => {
                        const pack = request.result;
                        if (!pack) {
                            pendingPackReads.delete(packId);
                            failed = true;
                            fail(new Error("Indexed content pack is missing: " + packId));
                            return;
                        }
                        packCache.set(packId, pack);
                        const callbacks = pendingPackReads.get(packId) || [];
                        pendingPackReads.delete(packId);
                        for (const resolve of callbacks) resolve(pack);
                    };
                };

                const resolvePayloadGroupFast = (group, candidate, collision, onResolved) => {
                    if (failed) return;
                    const prepared = group.prepared;
                    const createPackEntry = () => {
                        if (activePackEntries.length > 0 &&
                            (activePackEntries.length >= H2KContentRepository.MAX_PACK_ENTRIES ||
                             activePackBytes + prepared.record.byteLength > H2KContentRepository.MAX_PACK_BYTES)) {
                            finishActivePack();
                        }
                        if (!activePackId) activePackId = createPackId();
                        const locator = {
                            kind: "pack",
                            packId: activePackId,
                            entryIndex: activePackEntries.length
                        };
                        const record = Object.assign({}, prepared.record, { contentId: candidate });
                        activePackEntries.push(record);
                        activePackBytes += record.byteLength;
                        stagedContentById.set(candidate, { record, locator });
                        onResolved({
                            contentId: candidate,
                            encoding: record.encoding,
                            locator
                        });
                    };
                    const staged = stagedContentById.get(candidate);
                    if (staged) {
                        const existing = staged.record;
                        if (H2KContentRepository._payloadsEqual(existing, prepared.record)) {
                            onResolved({ contentId: candidate, encoding: prepared.record.encoding, locator: staged.locator });
                        } else {
                            resolvePayloadGroupFast(group, prepared.contentId + "~" + (collision + 1),
                                collision + 1, onResolved);
                        }
                        return;
                    }

                    // An empty content database cannot contain a reusable payload.
                    // The transaction-local staged map handles duplicates and collisions,
                    // so avoid issuing one multi-entry index read per fresh-world payload.
                    if (!hasExistingPacks && !hasLegacyRecords && !hasLegacyIndexRecords) {
                        createPackEntry();
                        return;
                    }

                    // New-format packs are indexed by their contentIds array.
                    // IndexedDB maintains these multi-entry entries as part of
                    // the single pack insertion; no per-payload index write.
                    if (timingEnabled) timing.contentIndexLookupCount++;
                    const packRequest = stores.contentPacks.index("byContentId").getKey(candidate);
                    packRequest.onerror = () => {
                        failed = true;
                        fail(packRequest.error || new Error("Packed content lookup failed."));
                    };
                    packRequest.onsuccess = () => {
                        if (failed) return;
                        const packId = packRequest.result;
                        if (packId !== undefined) {
                            readIndexedPack(packId, pack => {
                                if (failed) return;
                            const entryIndex = pack.entries?.findIndex(entry =>
                                entry && entry.contentId === candidate
                            ) ?? -1;
                            if (pack.packVersion !== 1 || entryIndex < 0) {
                                failed = true;
                                fail(new Error("Multi-entry content index points to a malformed pack: " + candidate));
                                return;
                            }
                            const existing = pack.entries[entryIndex];
                            try {
                                const validated = H2KContentRepository.validateRecord(existing, candidate);
                                if (H2KContentRepository._payloadsEqual(validated, prepared.record)) {
                                    onResolved({
                                        contentId: candidate,
                                        encoding: prepared.record.encoding,
                                        locator: { kind: "pack", packId: pack.packId, entryIndex }
                                    });
                                } else {
                                    resolvePayloadGroupFast(group, prepared.contentId + "~" + (collision + 1),
                                        collision + 1, onResolved);
                                }
                            } catch (error) {
                                failed = true;
                                fail(error);
                            }
                                return;
                            });
                            return;
                        }

                        // Only query the compatibility index when this database
                        // already contains v4/legacy mappings. Fresh v5 worlds do
                        // one multi-entry lookup and no per-payload object-store read.
                        if (!hasLegacyIndexRecords) {
                            createPackEntry();
                            return;
                        }
                        if (timingEnabled) timing.contentIndexLookupCount++;
                        const oldIndexRequest = stores.contentIndex.get(candidate);
                        oldIndexRequest.onerror = () => {
                            failed = true;
                            fail(oldIndexRequest.error || new Error("Content index lookup failed."));
                        };
                        oldIndexRequest.onsuccess = () => {
                            if (failed) return;
                            if (oldIndexRequest.result !== undefined) {
                                let indexed;
                                try {
                                    indexed = H2KContentRepository.validateIndexRecord(
                                        oldIndexRequest.result, candidate
                                    );
                                } catch (error) {
                                    failed = true;
                                    fail(error);
                                    return;
                                }
                                readLocatorRecord(indexed.locator, existingRecord => {
                                    try {
                                        if (!existingRecord) throw new Error(
                                            "Indexed content locator points to a missing payload: " + candidate
                                        );
                                        const validated = H2KContentRepository.validateRecord(existingRecord, candidate);
                                        if (validated.encoding !== indexed.encoding ||
                                            validated.byteLength !== indexed.byteLength) {
                                            throw new Error("Content index metadata does not match its payload: " + candidate);
                                        }
                                        if (H2KContentRepository._payloadsEqual(validated, prepared.record)) {
                                            onResolved({
                                                contentId: candidate,
                                                encoding: prepared.record.encoding,
                                                locator: indexed.locator
                                            });
                                        } else {
                                            resolvePayloadGroupFast(group, prepared.contentId + "~" + (collision + 1),
                                                collision + 1, onResolved);
                                        }
                                    } catch (error) {
                                        failed = true;
                                        fail(error);
                                    }
                                });
                                return;
                            }

                            createPackEntry();
                        };
                    };
                };

                // Group equal content IDs before issuing requests. This avoids
                // duplicate concurrent writes for repeated payloads within one
                // filesystem while retaining collision-slot handling.
                const groupingStartedAt = timingEnabled ? performance.now() : 0;
                const groupsByContentId = new Map();
                for (const entry of preparedEntries) {
                    let entries = groupsByContentId.get(entry.prepared.contentId);
                    if (!entries) {
                        entries = [];
                        groupsByContentId.set(entry.prepared.contentId, entries);
                    }
                    entries.push(entry);
                }

                const payloadGroups = [];
                for (const entries of groupsByContentId.values()) {
                    const distinctPayloads = [];
                    for (const entry of entries) {
                        let group = distinctPayloads.find(candidate =>
                            H2KContentRepository._payloadsEqual(candidate.prepared.record, entry.prepared.record)
                        );
                        if (!group) {
                            group = { prepared: entry.prepared, entries: [] };
                            distinctPayloads.push(group);
                        }
                        group.entries.push(entry);
                    }
                    // A true hash collision is exceptionally rare. Keep its
                    // distinct payloads sequential so they receive deterministic
                    // collision suffixes; ordinary unique hashes run in parallel.
                    payloadGroups.push({ contentId: entries[0].prepared.contentId, groups: distinctPayloads });
                }

                // Count payload groups rather than hash groups because a
                // collision group may contain multiple distinct payloads.
                const totalPayloadGroups = payloadGroups.reduce((count, group) => count + group.groups.length, 0);
                if (timingEnabled) {
                    timing.hashGroupCount = payloadGroups.length;
                    timing.payloadGroupCount = totalPayloadGroups;
                    timing.groupingMs = performance.now() - groupingStartedAt;
                }
                const finishPayloadGroup = () => {
                    completedGroups++;
                    if (timingEnabled && completedGroups === payloadGroupsTotal) {
                        timing.payloadResolutionWallMs = performance.now() - payloadResolutionStartedAt;
                    }
                    finish();
                };

                let hasLegacyRecords = true;
                let hasLegacyIndexRecords = true;
                let hasExistingPacks = true;
                const resolveHashGroup = (hashGroup, groupIndex = 0) => {
                    if (failed) return;
                    if (groupIndex >= hashGroup.groups.length) return;
                    const group = hashGroup.groups[groupIndex];
                    const resolve = hasLegacyRecords ? resolvePayloadGroup : resolvePayloadGroupFast;
                    resolve(group, hashGroup.contentId, 0, reference => {
                        for (const entry of group.entries) {
                            resolved[entry.referenceKey] = reference;
                        }
                        finishPayloadGroup();
                        resolveHashGroup(hashGroup, groupIndex + 1);
                    });
                };

                // One count per store selects the legacy compatibility path once
                // per transaction; fresh v5 saves avoid per-payload object-store reads.
                payloadGroupsTotal = totalPayloadGroups;
                const payloadResolutionStartedAt = timingEnabled ? performance.now() : 0;
                if (timingEnabled) {
                    timing.transactionCallbackSetupMs = payloadResolutionStartedAt - transactionCallbackStartedAt;
                }
                const legacyCountRequest = stores.contents.count();
                const legacyIndexCountRequest = stores.contentIndex.count();
                const packCountRequest = stores.contentPacks.count();
                let pendingStoreCounts = 3;
                const finishStoreCounts = () => {
                    if (--pendingStoreCounts !== 0 || failed) return;
                    hasLegacyRecords = legacyCountRequest.result > 0;
                    hasLegacyIndexRecords = legacyIndexCountRequest.result > 0;
                    hasExistingPacks = packCountRequest.result > 0;
                    for (const hashGroup of payloadGroups) resolveHashGroup(hashGroup);
                    if (payloadGroupsTotal === 0) finish();
                };
                legacyCountRequest.onerror = () => {
                    failed = true;
                    fail(legacyCountRequest.error || new Error("Legacy content count failed."));
                };
                legacyIndexCountRequest.onerror = () => {
                    failed = true;
                    fail(legacyIndexCountRequest.error || new Error("Legacy content index count failed."));
                };
                packCountRequest.onerror = () => {
                    failed = true;
                    fail(packCountRequest.error || new Error("Content pack count failed."));
                };
                legacyCountRequest.onsuccess = finishStoreCounts;
                legacyIndexCountRequest.onsuccess = finishStoreCounts;
                packCountRequest.onsuccess = finishStoreCounts;
            },
            timedOpenDatabase
        ).then(result => {
            if (timingEnabled) {
                timing.transactionWallMs = performance.now() - transactionStartedAt;
                try {
                    onTiming(Object.assign({}, timing));
                } catch (error) {
                    console.warn("Filesystem batch transaction timing callback failed:", error);
                }
            }
            return result;
        });
    }

}


/**
 * Isolated content-aware save coordinator.
 *
 * Captures a detached root synchronously, serializes by node ID, performs
 * asynchronous payload preparation inside the queue, and commits through the
 * unqueued atomic transaction primitive. Closing admission prevents new work;
 * drain waits for preparation and transactions already admitted.
 *
 * This class is not connected to FileSystem.save() or DELETEALL.
 */
class H2KContentSaveCoordinator {
    constructor({
        openDatabase = () => H2KIndexedDB.openDatabase(),
        prepareSnapshot = root => H2KContentRepository.prepareFilesystemSnapshot(root),
        commitPrepared = (...args) => H2KContentRepository.commitPreparedBatchUnqueued(...args),
        isPersistenceDisabled = () =>
            typeof H2K_PERSISTENCE_DISABLED !== "undefined" && H2K_PERSISTENCE_DISABLED
    } = {}) {
        this.openDatabase = openDatabase;
        this.prepareSnapshot = prepareSnapshot;
        this.commitPrepared = commitPrepared;
        this.isPersistenceDisabled = isPersistenceDisabled;
        this.queues = new Map();
        this.accepting = true;
    }

    _assertAdmitted() {
        if (!this.accepting || this.isPersistenceDisabled()) {
            throw new Error("Content persistence is closed.");
        }
    }

    save(nodeID, root) {
        try {
            this._assertAdmitted();
            if ((typeof nodeID !== "string" && typeof nodeID !== "number") || nodeID === "") {
                throw new TypeError("A filesystem node ID is required.");
            }
            // Capture before queueing or any asynchronous preparation.
            const snapshot = structuredClone({ root });
            if (!snapshot.root || snapshot.root.type !== "folder") {
                throw new TypeError("A filesystem root folder is required.");
            }

            const previous = this.queues.get(nodeID) || Promise.resolve();
            const operation = previous.catch(() => undefined).then(async () => {
                this._assertAdmitted();
                const plan = await this.prepareSnapshot(snapshot.root);
                this._assertAdmitted();
                return this.commitPrepared(
                    nodeID,
                    plan.preparedEntries,
                    plan.buildSnapshot,
                    this.openDatabase
                );
            });
            const tail = operation.catch(() => undefined);
            this.queues.set(nodeID, tail);
            tail.then(() => {
                if (this.queues.get(nodeID) === tail) this.queues.delete(nodeID);
            });
            return operation;
        } catch (error) {
            return Promise.reject(error);
        }
    }

    async closeAndDrain() {
        this.accepting = false;
        const pending = Array.from(this.queues.values());
        await Promise.allSettled(pending);
    }

    get pendingNodeCount() {
        return this.queues.size;
    }

    get isAccepting() {
        return this.accepting;
    }
}

class ArrayStorage {
    static DB_NAME = H2KIndexedDB.DB_NAME;
    static DB_VERSION = H2KIndexedDB.DB_VERSION;
    static STORE_NAME = "arrays";

    // Preserve this injection point for the existing failure regression.
    static openDatabase() { return H2KIndexedDB.openDatabase(); }

    static withTransaction(mode, enqueue) {
        return H2KIndexedDB.withTransaction(
            ArrayStorage.STORE_NAME, mode, enqueue, () => ArrayStorage.openDatabase()
        );
    }

    static async save(name, array) {
        if (H2K_PERSISTENCE_DISABLED) {
            throw new Error("Persistence is disabled because DELETEALL is in progress.");
        }
        await ArrayStorage.withTransaction("readwrite", (store, transaction, setResult, fail) => {
            if (H2K_PERSISTENCE_DISABLED) {
                fail(new Error("Persistence is disabled because DELETEALL is in progress."));
                return;
            }
            store.put(JSON.stringify(array), name);
        });
    }

    static async saveMany(entries) {
        if (H2K_PERSISTENCE_DISABLED) {
            throw new Error("Persistence is disabled because DELETEALL is in progress.");
        }
        if (!Array.isArray(entries) || entries.length === 0) {
            throw new TypeError("ArrayStorage.saveMany requires at least one entry.");
        }

        const serializedEntries = entries.map(entry => {
            if (!Array.isArray(entry) || entry.length !== 2 ||
                typeof entry[0] !== "string" || entry[0].length === 0) {
                throw new TypeError("ArrayStorage.saveMany entries must be [name, value] pairs.");
            }
            const serialized = JSON.stringify(entry[1]);
            if (serialized === undefined) {
                throw new TypeError("ArrayStorage.saveMany could not serialize record: " + entry[0]);
            }
            return [entry[0], serialized];
        });

        await ArrayStorage.withTransaction("readwrite", (store, transaction, setResult, fail) => {
            if (H2K_PERSISTENCE_DISABLED) {
                fail(new Error("Persistence is disabled because DELETEALL is in progress."));
                return;
            }
            for (const [name, serialized] of serializedEntries) store.put(serialized, name);
        });
    }

    static async load(name) {
        return ArrayStorage.withTransaction("readonly", (store, transaction, setResult, fail) => {
            const request = store.get(name);
            request.onsuccess = () => {
                try {
                    setResult(request.result === undefined ? null : JSON.parse(request.result));
                } catch (error) { fail(error); }
            };
        });
    }

    static async delete(name) {
        if (H2K_PERSISTENCE_DISABLED) {
            throw new Error("Persistence is disabled because DELETEALL is in progress.");
        }
        await ArrayStorage.withTransaction("readwrite", (store, transaction, setResult, fail) => {
            if (H2K_PERSISTENCE_DISABLED) {
                fail(new Error("Persistence is disabled because DELETEALL is in progress."));
                return;
            }
            store.delete(name);
        });
    }

    static async exists(name) {
        return ArrayStorage.withTransaction("readonly", (store, transaction, setResult) => {
            const request = store.getKey(name);
            request.onsuccess = () => setResult(request.result !== undefined);
        });
    }
}


/**
 * filesystem.js
 *
 * Synchronous in-memory virtual filesystem
 * with asynchronous IndexedDB persistence.
 *
 * Permission model:
 *
 * - User 0 is root/system and has unrestricted access.
 * - Owners can manage permissions and attributes on their objects.
 * - Reading a file requires read permission.
 * - Writing a file requires write permission.
 * - Entering/traversing a directory requires execute permission.
 * - Listing a directory requires read + execute permission.
 * - Creating files/folders requires write + execute on the parent.
 * - Deleting files/folders requires delete on the object
 *   AND write + execute on the parent.
 * - Non-root users automatically own objects they create.
 * - Only root may create objects owned by another user.
 * - Only root or the owner may modify permissions/attributes.
 *
 * Normal filesystem operations remain synchronous.
 * Only IndexedDB persistence is asynchronous.
 */

class FileSystem {

    //=====================================================
    // Constructor
    //=====================================================

    constructor(nodeID = 0) {

        this.nodeID = nodeID;

        this.currentPath = "C:\\";

        this.root =
            this.createFolderObject("C:", 0);

        // Retained as an instance-visible promise for compatibility.
        this._savePromise = Promise.resolve();

        this.loaded = false;

        this.existsOnDisk = false;

    }


    //=====================================================
    // IndexedDB
    //=====================================================

    static DB_NAME = H2KIndexedDB.DB_NAME;
    static DB_VERSION = H2KIndexedDB.DB_VERSION;
    static STORE_NAME = "filesystems";

    // One ordered persistence lane per node ID, shared by all instances.
    static _nodePersistenceQueues = new Map();

    static _enqueueNodePersistence(nodeID, operation) {
        const previous = FileSystem._nodePersistenceQueues.get(nodeID) || Promise.resolve();
        const result = previous.catch(error => {
            console.error("Previous filesystem persistence operation failed:", error);
        }).then(operation);
        const tail = result.catch(() => {});
        FileSystem._nodePersistenceQueues.set(nodeID, tail);
        tail.then(() => {
            if (FileSystem._nodePersistenceQueues.get(nodeID) === tail) {
                FileSystem._nodePersistenceQueues.delete(nodeID);
            }
        });
        return result;
    }

    // Preserve this injection point for the existing failure regression.
    static openDatabase() { return H2KIndexedDB.openDatabase(); }

    static withTransaction(mode, enqueue) {
        return H2KIndexedDB.withTransaction(
            FileSystem.STORE_NAME, mode, enqueue, () => FileSystem.openDatabase()
        );
    }

    static async load(nodeID) {
        const fs = new FileSystem(nodeID);
        const data = await FileSystem.withTransaction("readonly", (store, transaction, setResult) => {
            const request = store.get(nodeID);
            request.onsuccess = () => setResult(request.result || null);
        });

        fs.existsOnDisk = !!data;
        if (data) {
            const hydrated = await H2KContentRepository.hydrateFilesystemSnapshot(
                data, () => FileSystem.openDatabase(), false
            );
            fs.root = hydrated.root;
        }
        fs.loaded = true;
        return fs;
    }

    // Restore many node filesystems with one IndexedDB connection and one
    // readonly transaction. Keys and values are requested together so sparse
    // node IDs retain their correct filesystem records.
    static async loadMany(nodeIDs) {
        if (!Array.isArray(nodeIDs)) {
            throw new TypeError("FileSystem.loadMany requires an array of node IDs.");
        }
        if (nodeIDs.length === 0) return [];

        const savedRecords = await FileSystem.withTransaction(
            "readonly",
            (store, transaction, setResult, fail) => {
                const valuesRequest = store.getAll();
                const keysRequest = store.getAllKeys();
                let values;
                let keys;
                let valuesReady = false;
                let keysReady = false;

                const finish = () => {
                    if (valuesReady && keysReady) setResult({ keys, values });
                };

                valuesRequest.onsuccess = () => {
                    values = valuesRequest.result;
                    valuesReady = true;
                    finish();
                };
                keysRequest.onsuccess = () => {
                    keys = keysRequest.result;
                    keysReady = true;
                    finish();
                };
                valuesRequest.onerror = () => fail(valuesRequest.error);
                keysRequest.onerror = () => fail(keysRequest.error);
            }
        );

        const recordsByNode = new Map(
            savedRecords.keys.map((nodeID, index) => [nodeID, savedRecords.values[index]])
        );

        const selectedRecords = nodeIDs.map(nodeID => recordsByNode.get(nodeID) || null);
        const presentIndexes = [];
        const presentRecords = [];
        selectedRecords.forEach((record, index) => {
            if (record) {
                presentIndexes.push(index);
                presentRecords.push(record);
            }
        });
        const hydrated = await H2KContentRepository.hydrateFilesystemSnapshots(
            presentRecords,
            () => FileSystem.openDatabase(),
            false
        );
        const hydratedByRequestedIndex = new Map();
        presentIndexes.forEach((requestedIndex, hydratedIndex) => {
            hydratedByRequestedIndex.set(requestedIndex, hydrated[hydratedIndex]);
        });

        return nodeIDs.map((nodeID, index) => {
            const fs = new FileSystem(nodeID);
            const data = selectedRecords[index];
            fs.existsOnDisk = !!data;
            if (data) fs.root = hydratedByRequestedIndex.get(index).root;
            fs.loaded = true;
            return fs;
        });
    }

    //=====================================================
    // Save
    //=====================================================

    save() {
        if (H2K_PERSISTENCE_DISABLED) {
            return Promise.reject(new Error("Persistence is disabled because DELETEALL is in progress."));
        }

        // Snapshot immediately so later mutations cannot alter this queued save.
        const snapshot = structuredClone({ root: this.root });

        // Queue immediately after the synchronous snapshot so async content
        // preparation cannot reorder saves from separate FileSystem instances.
        const nodeID = this.nodeID;
        const operation = FileSystem._enqueueNodePersistence(nodeID, async () => {
            if (H2K_PERSISTENCE_DISABLED) {
                throw new Error("Persistence is disabled because DELETEALL is in progress.");
            }
            const plan = await H2KContentRepository.prepareFilesystemSnapshot(snapshot.root);
            if (H2K_PERSISTENCE_DISABLED) {
                throw new Error("Persistence is disabled because DELETEALL is in progress.");
            }
            await H2KContentRepository.commitPreparedBatchUnqueued(
                nodeID,
                plan.preparedEntries,
                plan.buildSnapshot,
                () => FileSystem.openDatabase()
            );
        });

        this._savePromise = operation;
        return operation;
    }

    // Capture and queue every filesystem before preparing any payload. Each node
    // lane remains occupied until the shared atomic IndexedDB transaction settles.
    static saveMany(filesystems, { onTiming = null } = {}) {
        if (onTiming !== null && typeof onTiming !== "function") {
            return Promise.reject(new TypeError("FileSystem.saveMany onTiming must be a function."));
        }
        if (H2K_PERSISTENCE_DISABLED) {
            return Promise.reject(new Error("Persistence is disabled because DELETEALL is in progress."));
        }
        if (!Array.isArray(filesystems) || filesystems.length === 0) {
            return Promise.reject(new TypeError("FileSystem.saveMany requires at least one filesystem."));
        }

        let entries;
        try {
            const seenNodeIDs = new Set();
            entries = filesystems.map(fs => {
                if (!(fs instanceof FileSystem)) {
                    throw new TypeError("FileSystem.saveMany entries must be FileSystem instances.");
                }
                if (seenNodeIDs.has(fs.nodeID)) {
                    throw new TypeError("FileSystem.saveMany node IDs must be unique.");
                }
                seenNodeIDs.add(fs.nodeID);
                return {
                    fs,
                    nodeID: fs.nodeID,
                    snapshot: structuredClone({ root: fs.root })
                };
            });
        } catch (error) {
            return Promise.reject(error);
        }

        const batchStartedAt = performance.now();
        let preparationTotalMs = 0;
        let firstPreparationStartedAt = null;
        let lastPreparationCompletedAt = null;
        let resolveCompletion;
        let rejectCompletion;
        const completion = new Promise((resolve, reject) => {
            resolveCompletion = resolve;
            rejectCompletion = reject;
        });
        const readyPromises = [];
        const operations = entries.map(entry => {
            let resolveReady;
            let rejectReady;
            const ready = new Promise((resolve, reject) => {
                resolveReady = resolve;
                rejectReady = reject;
            });
            readyPromises.push(ready);

            const operation = FileSystem._enqueueNodePersistence(entry.nodeID, async () => {
                try {
                    if (H2K_PERSISTENCE_DISABLED) {
                        throw new Error("Persistence is disabled because DELETEALL is in progress.");
                    }
                    const prepareStartedAt = performance.now();
                    if (firstPreparationStartedAt === null ||
                        prepareStartedAt < firstPreparationStartedAt) {
                        firstPreparationStartedAt = prepareStartedAt;
                    }
                    const prepared = await H2KContentRepository.prepareFilesystemSnapshot(entry.snapshot.root);
                    const prepareCompletedAt = performance.now();
                    preparationTotalMs += prepareCompletedAt - prepareStartedAt;
                    if (lastPreparationCompletedAt === null ||
                        prepareCompletedAt > lastPreparationCompletedAt) {
                        lastPreparationCompletedAt = prepareCompletedAt;
                    }
                    if (H2K_PERSISTENCE_DISABLED) {
                        throw new Error("Persistence is disabled because DELETEALL is in progress.");
                    }
                    const plan = {
                        nodeID: entry.nodeID,
                        preparedEntries: prepared.preparedEntries,
                        buildSnapshot: prepared.buildSnapshot
                    };
                    resolveReady(plan);
                    await completion;
                } catch (error) {
                    rejectReady(error);
                    throw error;
                }
            });
            entry.fs._savePromise = operation;
            return operation;
        });

        Promise.all(readyPromises).then(plans => {
            if (H2K_PERSISTENCE_DISABLED) {
                throw new Error("Persistence is disabled because DELETEALL is in progress.");
            }
            const transactionStartedAt = performance.now();
            let transactionStages = null;
            return H2KContentRepository.commitPreparedFilesystemBatchUnqueued(
                plans,
                () => FileSystem.openDatabase(),
                onTiming ? { onTiming: metrics => { transactionStages = metrics; } } : undefined
            ).then(results => {
                if (onTiming) {
                    try {
                        onTiming({
                            filesystemCount: entries.length,
                            preparationTotalMs,
                            preparationWallMs: firstPreparationStartedAt === null ||
                                lastPreparationCompletedAt === null
                                ? 0 : lastPreparationCompletedAt - firstPreparationStartedAt,
                            transactionMs: performance.now() - transactionStartedAt,
                            totalMs: performance.now() - batchStartedAt,
                            transaction: transactionStages
                        });
                    } catch (error) {
                        console.warn("Filesystem batch timing callback failed:", error);
                    }
                }
                resolveCompletion(results);
            });
        }).catch(rejectCompletion);

        return Promise.allSettled(operations).then(results => {
            const failure = results.find(result => result.status === "rejected");
            if (failure) throw failure.reason;
            return results.map(result => result.value);
        });
    }

    // Close the persistence gate before calling this method. Since save/delete
    // admission checks that gate synchronously, this snapshot covers all work
    // that could have been admitted before shutdown.
    static async drainPersistence() {
        const pending = Array.from(FileSystem._nodePersistenceQueues.values());
        await Promise.allSettled(pending);
    }

    //=====================================================
    // Delete Saved Filesystem
    //=====================================================

    static async delete(nodeID) {
        if (H2K_PERSISTENCE_DISABLED) {
            throw new Error("Persistence is disabled because DELETEALL is in progress.");
        }
        await FileSystem._enqueueNodePersistence(nodeID, async () => {
            if (H2K_PERSISTENCE_DISABLED) {
                throw new Error("Persistence is disabled because DELETEALL is in progress.");
            }
            await FileSystem.withTransaction("readwrite", (store, transaction, setResult, fail) => {
                if (H2K_PERSISTENCE_DISABLED) {
                    fail(new Error("Persistence is disabled because DELETEALL is in progress."));
                    return;
                }
                store.delete(nodeID);
            });
        });
    }


    //=====================================================
    // Path Tab Completion
    //=====================================================

    tabComplete(
        input,
        userID = 0
    ) {

        input =
            String(input)
                .replace(/\//g, "\\");


        /*
        * Determine the directory being searched and
        * the partial path segment being completed.
        *
        * Examples:
        *
        *   "Doc"
        *       directory = "."
        *       partial   = "Doc"
        *
        *   "Documents\\Pro"
        *       directory = "Documents"
        *       partial   = "Pro"
        *
        *   "C:\\Documents\\Pro"
        *       directory = "C:\\Documents"
        *       partial   = "Pro"
        */

        const lastSlash =
            input.lastIndexOf("\\");


        let directory;
        let partial;


        if (lastSlash === -1) {

            directory = ".";

            partial = input;

        } else {

            directory =
                input.slice(
                    0,
                    lastSlash
                );

            partial =
                input.slice(
                    lastSlash + 1
                );

            /*
            * "C:\\" means the root directory.
            */
            if (
                directory === "C:"
            ) {

                directory = "C:\\";

            }

        }


        /*
        * Resolve the directory portion relative to
        * the current working directory.
        */
        const directoryPath =
            this.resolvePath(
                directory || "."
            );


        /*
        * Get the directory while respecting permissions.
        */
        const folder =
            this.getFolderForUser(
                directoryPath,
                userID
            );


        if (!folder) {

            return [];

        }


        /*
        * Listing a directory requires read permission.
        */
        if (
            !this.hasPermission(
                folder,
                userID,
                "read"
            )
        ) {

            return [];

        }


        const lowerPartial =
            partial.toLowerCase();

        const matches = [];


        /*
        * Complete folders.
        */
        for (
            const name of
            Object.keys(folder.folders)
        ) {

            if (
                name
                    .toLowerCase()
                    .startsWith(
                        lowerPartial
                    )
            ) {

                matches.push({

                    name,

                    type: "folder",

                    path:
                        directoryPath === "C:\\"
                            ? `C:\\${name}`
                            : `${directoryPath}\\${name}`

                });

            }

        }


        /*
        * Complete files.
        */
        for (
            const name of
            Object.keys(folder.files)
        ) {

            if (
                name
                    .toLowerCase()
                    .startsWith(
                        lowerPartial
                    )
            ) {

                matches.push({

                    name,

                    type: "file",

                    path:
                        directoryPath === "C:\\"
                            ? `C:\\${name}`
                            : `${directoryPath}\\${name}`

                });

            }

        }


        /*
        * Sort folders before files.
        */
        matches.sort(
            (a, b) => {

                if (
                    a.type !== b.type
                ) {

                    return a.type === "folder"
                        ? -1
                        : 1;

                }

                return a.name.localeCompare(
                    b.name
                );

            }
        );


        return matches;
    }

    //=====================================================
    // Object Creation
    //=====================================================

    createFolderObject(
        name,
        owner
    ) {

        return {

            type: "folder",

            name,

            owner,

            attributes: {

                readOnly: false,
                hidden: false,
                system: false,
                archive: false

            },

            permissions: {

                /*
                 * Root
                 */
                "0": {

                    read: true,
                    write: true,
                    delete: true,
                    execute: true

                },

                /*
                 * Owner
                 */
                [owner]: {

                    read: true,
                    write: true,
                    delete: true,
                    execute: true

                },

                /*
                 * Everyone else
                 */
                "*": {

                    read: true,
                    write: false,
                    delete: false,
                    execute: true

                }

            },

            folders: {},

            files: {}

        };
    }


    createFileObject(
        name,
        owner,
        content
    ) {

        return {

            type: "file",

            name,

            owner,

            extension:
                name.includes(".")
                    ? name
                        .split(".")
                        .pop()
                        .toLowerCase()
                    : "",

            size:
                String(content).length,

            content:
                String(content),

            attributes: {

                readOnly: false,
                hidden: false,
                system: false,
                archive: true

            },

            permissions: {

                /*
                 * Root
                 */
                "0": {

                    read: true,
                    write: true,
                    delete: true,
                    execute: true

                },

                /*
                 * Owner
                 */
                [owner]: {

                    read: true,
                    write: true,
                    delete: true,
                    execute: true

                },

                /*
                 * Everyone else
                 */
                "*": {

                    read: true,
                    write: false,
                    delete: false,
                    execute: true

                }

            }

        };
    }


    //=====================================================
    // Path Helpers
    //=====================================================

    parsePath(path) {

        path =
            this.resolvePath(path);

        path =
            path.replace(/\//g, "\\");


        if (!path.startsWith("C:\\")) {

            return "Path must begin with C:\\";

        }


        return path
            .slice(3)
            .split("\\")
            .filter(Boolean);
    }


    getFolder(path) {

        path =
            this.resolvePath(path);

        const parts =
            this.parsePath(path);


        let current =
            this.root;


        for (const part of parts) {

            if (
                !current.folders[part]
            ) {

                return null;

            }


            current =
                current.folders[part];

        }


        return current;
    }


    /*
     * Same as getFolder(), but checks execute
     * permission while traversing the tree.
     */
    getFolderForUser(
        path,
        userID = 0
    ) {

        path =
            this.resolvePath(path);

        const parts =
            this.parsePath(path);


        let current =
            this.root;


        for (const part of parts) {

            this.requirePermission(
                current,
                userID,
                "execute"
            );


            current =
                current.folders[part];


            if (!current) {

                return null;

            }

        }


        return current;
    }


    getItem(path) {

        path =
            this.resolvePath(path);


        if (
            path === "C:\\" ||
            path === "C:"
        ) {

            return this.root;

        }


        const parts =
            this.parsePath(path);


        let current =
            this.root;


        for (
            let i = 0;
            i < parts.length;
            i++
        ) {

            const part =
                parts[i];


            if (
                i ===
                parts.length - 1
            ) {

                if (
                    current.folders[part]
                ) {

                    return current.folders[part];

                }


                if (
                    current.files[part]
                ) {

                    return current.files[part];

                }


                return null;

            }


            current =
                current.folders[part];


            if (!current) {

                return null;

            }

        }


        return current;
    }


    exists(path) {

        return !!this.getItem(path);
    }


    //=====================================================
    // Permission System
    //=====================================================

    hasPermission(
        item,
        userID,
        permission
    ) {

        /*
         * User 0 is root/system.
         */
        if (userID === 0)
            return true;


        if (!item || !item.permissions)
            return false;


        const perms =
            item.permissions[userID] ||
            item.permissions["*"];


        if (!perms)
            return false;


        return !!perms[permission];
    }


    requirePermission(
        item,
        userID,
        permission
    ) {

        if (!item) {

            return "Object not found.";

        }


        if (
            !this.hasPermission(
                item,
                userID,
                permission
            )
        ) {

            return `User ${userID} lacks '${permission}' permission.`;

        }


        /*
         * Root ignores read-only.
         */
        if (
            userID !== 0 &&
            permission !== "read" &&
            item.attributes.readOnly
        ) {

            return "Object is read-only.";

        }


        return true;
    }


    /*
     * Only root or the owner can administer an object.
     */
    requireOwner(
        item,
        userID
    ) {

        if (!item) {

            return "Object not found.";

        }


        if (userID === 0)
            return true;


        if (
            item.owner !== userID
        ) {

            return `User ${userID} is not the owner.`;

        }


        return true;
    }


    /*
     * Creating/deleting entries inside a directory
     * requires both:
     *
     * execute = allowed to access/traverse directory
     * write   = allowed to modify directory contents
     */
    requireDirectoryWrite(
        folder,
        userID
    ) {

        if (!folder) {

            return "Directory not found.";

        }


        this.requirePermission(
            folder,
            userID,
            "execute"
        );


        this.requirePermission(
            folder,
            userID,
            "write"
        );


        return true;
    }


    getPermissions(
        path,
        userID
    ) {

        const item =
            this.getItem(path);


        if (!item) {
            return null;
        }


        if (userID === 0) {

            return {

                read: true,
                write: true,
                delete: true,
                execute: true

            };

        }


        const perms =
            item.permissions[userID] ||
            item.permissions["*"];


        if (!perms) {

            return {

                read: false,
                write: false,
                delete: false,
                execute: false

            };

        }


        return {

            read: !!perms.read,
            write: !!perms.write,
            delete: !!perms.delete,
            execute: !!perms.execute

        };
    }


    grantPermissions(
        path,
        targetUserID,
        perms,
        actorUserID = 0
    ) {

        const item =
            this.getItem(path);


        if (!item)
            return "Not found.";


        /*
         * Only root or owner can modify permissions.
         */
        this.requireOwner(
            item,
            actorUserID
        );


        const allowedPermissions = [

            "read",
            "write",
            "delete",
            "execute"

        ];


        for (
            const key of
            Object.keys(perms)
        ) {

            if (
                !allowedPermissions.includes(
                    key
                )
            ) {

                return `Invalid permission '${key}'.`;

            }


            if (
                typeof perms[key] !==
                "boolean"
            ) {

                return `Permission '${key}' must be boolean.`;

            }

        }


        /*
         * Owners may only grant permissions they
         * themselves possess.
         *
         * Root is unrestricted.
         */
        if (actorUserID !== 0) {

            const actorPermissions =
                this.getPermissions(
                    path,
                    actorUserID
                );


            for (
                const permission
                of allowedPermissions
            ) {

                if (
                    perms[permission] === true &&
                    !actorPermissions[permission]
                ) {

                    return `Cannot grant '${permission}' permission you do not possess.`;

                }

            }

        }


        /*
         * Owner's permission record must always exist.
         */
        if (
            targetUserID === item.owner
        ) {

            if (
                !item.permissions[targetUserID]
            ) {

                item.permissions[targetUserID] = {

                    read: true,
                    write: true,
                    delete: true,
                    execute: true

                };

            }

        } else {

            if (
                !item.permissions[targetUserID]
            ) {

                item.permissions[targetUserID] = {

                    read: false,
                    write: false,
                    delete: false,
                    execute: false

                };

            }

        }


        Object.assign(
            item.permissions[targetUserID],
            perms
        );


        /*
         * Owner must always retain full control.
         */
        item.permissions[item.owner] = {

            read: true,
            write: true,
            delete: true,
            execute: true

        };

        return true;
    }


    revokeUser(
        path,
        targetUserID,
        actorUserID = 0
    ) {

        const item =
            this.getItem(path);


        if (!item)
            return "Not found.";


        this.requireOwner(
            item,
            actorUserID
        );


        /*
         * Never revoke root.
         */
        if (targetUserID === 0) {

            return "Cannot revoke root permissions.";

        }


        /*
         * Never revoke the owner's permissions.
         */
        if (
            targetUserID === item.owner
        ) {

            return "Cannot revoke the owner's permissions.";

        }


        delete item.permissions[
            targetUserID
        ];

        return true;
    }


    setAttributes(
        path,
        attrs,
        userID = 0
    ) {

        const item =
            this.getItem(path);


        if (!item)
            return "Not found.";


        /*
         * Only owner/root can change attributes.
         */
        this.requireOwner(
            item,
            userID
        );


        const allowedAttributes = [

            "readOnly",
            "hidden",
            "system",
            "archive"

        ];


        for (
            const key of
            Object.keys(attrs)
        ) {

            if (
                !allowedAttributes.includes(
                    key
                )
            ) {

                return `Invalid attribute '${key}'.`;

            }


            if (
                typeof attrs[key] !==
                "boolean"
            ) {

                return `Attribute '${key}' must be boolean.`;

            }

        }


        Object.assign(
            item.attributes,
            attrs
        );

        return true;
    }


    //=====================================================
    // Folder Operations
    //=====================================================

    createFolder(
        path,
        owner = 0,
        userID = 0
    ) {

        path =
            this.resolvePath(path);


        const parts =
            this.parsePath(path);


        if (parts.length === 0) {

            return "Cannot create the root directory.";

        }


        const folderName =
            parts.pop();


        let current =
            this.root;


        /*
         * Traverse to parent.
         */
        for (
            const part of parts
        ) {

            this.requirePermission(
                current,
                userID,
                "execute"
            );


            current =
                current.folders[part];


            if (!current) {

                return `Directory not found: ${part}`;

            }

        }


        /*
         * Parent controls creation.
         */
        this.requireDirectoryWrite(
            current,
            userID
        );


        /*
         * Don't overwrite an existing object.
         */
        if (
            current.folders[folderName]
        ) {

            return "Directory already exists.";

        }


        if (
            current.files[folderName]
        ) {

            return "A file with that name already exists.";

        }


        /*
         * Normal users cannot choose another owner.
         */
        if (userID !== 0) {

            owner =
                userID;

        }


        current.folders[folderName] =
            this.createFolderObject(
                folderName,
                owner
            );

        return true;
    }


    deleteFolder(
        path,
        userID = 0
    ) {

        path =
            this.resolvePath(path);


        const parts =
            this.parsePath(path);


        if (parts.length === 0) {

            return "Cannot delete root.";

        }


        const folderName =
            parts.pop();


        let current =
            this.root;


        /*
         * Traverse to parent.
         */
        for (
            const part of parts
        ) {

            this.requirePermission(
                current,
                userID,
                "execute"
            );


            current =
                current.folders[part];


            if (!current)
                return false;

        }


        const folder =
            current.folders[folderName];


        if (!folder)
            return false;


        /*
         * Permission on the directory itself.
         */
        this.requirePermission(
            folder,
            userID,
            "delete"
        );


        /*
         * Permission to remove it from its parent.
         */
        this.requireDirectoryWrite(
            current,
            userID
        );


        delete current.folders[
            folderName
        ];

        return true;
    }


    //=====================================================
    // File Operations
    //=====================================================

    readFile(
        path,
        userID = 0
    ) {

        path =
            this.resolvePath(path);


        const parts =
            this.parsePath(path);


        const filename =
            parts.pop();


        let current =
            this.root;

        //console.log(`path ${path}`)
        //console.log(`parts ${parts}`)
        //console.log(`filename ${filename}`)
        //console.log(`current ${current}`)

        /*
         * Traversing directories requires execute.
         */
        for (
            const part of parts
        ) {

            this.requirePermission(
                current,
                userID,
                "execute"
            );


            current =
                current.folders[part];


            if (!current) {

                return "File not found";

            }

        }


        const file =
            current.files[filename];


        if (!file) {

            return "File not found";

        }


        this.requirePermission(
            file,
            userID,
            "read"
        );


        return file.content;
    }


    writeFile(
        path,
        text,
        userID = 0
    ) {

        path =
            this.resolvePath(path);


        const parts =
            this.parsePath(path);


        const filename =
            parts.pop();


        let current =
            this.root;


        /*
         * Traversing directories requires execute.
         */
        for (
            const part of parts
        ) {

            this.requirePermission(
                current,
                userID,
                "execute"
            );


            current =
                current.folders[part];


            if (!current) {

                return "File not found";

            }

        }


        const file =
            current.files[filename];


        if (!file) {

            return "File not found";

        }


        this.requirePermission(
            file,
            userID,
            "write"
        );


        file.content =
            String(text);


        file.size =
            file.content.length;

        return "File updated";
    }


    appendFile(
        path,
        text,
        userID = 0
    ) {

        path =
            this.resolvePath(path);


        const parts =
            this.parsePath(path);


        const filename =
            parts.pop();


        let current =
            this.root;


        /*
         * Traversing directories requires execute.
         */
        for (
            const part of parts
        ) {

            this.requirePermission(
                current,
                userID,
                "execute"
            );


            current =
                current.folders[part];


            if (!current) {

                return "File not found";

            }

        }


        const file =
            current.files[filename];


        if (!file) {

            return "File not found";

        }


        this.requirePermission(
            file,
            userID,
            "write"
        );


        file.content +=
            String(text);


        file.size =
            file.content.length;

        return "Text appended";
    }


    createFile(
        path,
        size = 0,
        owner = 0,
        content = "",
        userID = 0
    ) {

        /*
         * Backwards compatibility:
         *
         * createFile(
         *     path,
         *     0,
         *     "hello"
         * )
         *
         * becomes:
         *
         * owner = 0
         * content = "hello"
         */
        if (
            typeof owner === "string" &&
            content === ""
        ) {

            content =
                owner;

            owner =
                0;

        }


        path =
            this.resolvePath(path);


        const parts =
            this.parsePath(path);


        if (parts.length === 0) {

            return "Cannot create a file at the root.";

        }


        const filename =
            parts.pop();


        let current =
            this.root;


        /*
         * Traverse to parent.
         */
        for (
            const part of parts
        ) {

            this.requirePermission(
                current,
                userID,
                "execute"
            );


            current =
                current.folders[part];


            if (!current) {

                return "Folder not found.";

            }

        }


        /*
         * Parent controls file creation.
         */
        this.requireDirectoryWrite(
            current,
            userID
        );


        /*
         * Don't silently overwrite anything.
         */
        if (
            current.files[filename]
        ) {

            return "File already exists.";

        }


        if (
            current.folders[filename]
        ) {

            return "A folder with that name already exists.";

        }


        /*
         * Normal users automatically become the owner.
         */
        if (userID !== 0) {

            owner =
                userID;

        }


        current.files[filename] =
            this.createFileObject(
                filename,
                owner,
                content
            );

        return true;
    }


    deleteFile(
        path,
        userID = 0
    ) {

        path =
            this.resolvePath(path);


        const parts =
            this.parsePath(path);


        const filename =
            parts.pop();


        let current =
            this.root;


        /*
         * Traverse to parent.
         */
        for (
            const part of parts
        ) {

            this.requirePermission(
                current,
                userID,
                "execute"
            );


            current =
                current.folders[part];


            if (!current)
                return false;

        }


        const file =
            current.files[filename];


        if (!file)
            return false;


        /*
         * User must have delete permission on
         * the file.
         */
        this.requirePermission(
            file,
            userID,
            "delete"
        );


        /*
         * User must also have permission to modify
         * the containing directory.
         */
        this.requireDirectoryWrite(
            current,
            userID
        );


        delete current.files[
            filename
        ];

        return true;
    }


    //=====================================================
    // Directory Listing
    //=====================================================

    list(
        path = ".",
        userID = 0,
        showDetails = false
    ) {

        path =
            this.resolvePath(path);


        const folder =
            this.getFolderForUser(
                path,
                userID
            );


        if (!folder) {

            return "Directory not found";

        }


        /*
         * Listing requires read permission.
         *
         * getFolderForUser() already verified
         * execute permission through the path.
         */
        try {

            this.requirePermission(
                folder,
                userID,
                "read"
            );

        } catch (err) {

            return err.message;

        }


        const output = [];


        output.push(
            `Directory of ${path}`
        );


        /*
         * Folders.
         */
        for (
            const child of
            Object.values(folder.folders)
        ) {

            let line =
                `<DIR> ${child.name}`;


            if (showDetails) {

                line +=
                    this.formatDetails(
                        child,
                        userID
                    );

            }


            output.push(line);

        }


        /*
         * Files.
         */
        for (
            const file of
            Object.values(folder.files)
        ) {

            let line =
                `${file.name}`;


            if (showDetails) {

                line +=
                    ` ${file.size} bytes`;


                line +=
                    this.formatDetails(
                        file,
                        userID
                    );

            }


            output.push(line);

        }


        if (
            output.length === 1
        ) {

            output.push(
                "(empty)"
            );

        }


        return output.join("\n");
    }


    //=====================================================
    // Serialization
    //=====================================================

    toJSON() {

        return JSON.stringify(
            this.root,
            null,
            4
        );
    }


    /*
     * Replacing the entire filesystem is a privileged
     * operation.
     */
    fromJSON(
        json,
        userID = 0
    ) {

        if (userID !== 0) {

            return "Only root can import a filesystem.";

        }


        const parsed =
            JSON.parse(json);


        if (
            !parsed ||
            parsed.type !== "folder"
        ) {

            return "Invalid filesystem data.";

        }


        this.root =
            parsed;


        this.currentPath =
            "C:\\";

        return true;
    }


    //=====================================================
    // Tree Printing
    //=====================================================

    print(
        folder = this.root,
        indent = ""
    ) {

        console.log(`${indent}${folder.name}/`);


        for (const child of Object.values(folder.folders)) {
            this.print(child, indent + "    ");
        }


        for (
            const file of
            Object.values(folder.files)
        ) {

            console.log(
                `${indent}    ${file.name}`
            );

        }

    }


    //=====================================================
    // Navigation
    //=====================================================

    getCurrentDirectory() {

        return this.currentPath;
    }


    changeDirectory(
        path,
        userID = 0
    ) {

        const fullPath =
            this.resolvePath(path);


        const folder =
            this.getFolderForUser(
                fullPath,
                userID
            );


        if (!folder) {

            return "Directory not found";

        }


        /*
         * User must be able to execute the destination
         * directory.
         */
        try {

            this.requirePermission(
                folder,
                userID,
                "execute"
            );

        } catch (err) {

            return err.message;

        }


        this.currentPath =
            fullPath;


        return this.currentPath;
    }


    //=====================================================
    // Path Resolution
    //=====================================================

    resolvePath(
        path = "."
    ) {

        path =
            String(path)
                .replace(/\//g, "\\");


        if (
            path === "\\" ||
            path === "C:" ||
            path === "C:\\"
        ) {

            return "C:\\";

        }


        let parts;


        /*
         * Absolute path.
         */
        if (
            path.startsWith("C:\\")
        ) {

            parts =
                path
                    .slice(3)
                    .split("\\")
                    .filter(Boolean);

        }


        /*
         * Relative path.
         */
        else {

            parts =
                this.currentPath
                    .slice(3)
                    .split("\\")
                    .filter(Boolean);


            for (
                const part of
                path.split("\\")
            ) {

                switch (part) {

                    case "":
                    case ".":

                        break;


                    case "..":

                        if (
                            parts.length > 0
                        ) {

                            parts.pop();

                        }

                        break;


                    default:

                        parts.push(part);

                        break;

                }

            }

        }


        return "C:\\" +
            parts.join("\\");
    }


    //=====================================================
    // Formatting
    //=====================================================

    formatDetails(
        item,
        userID
    ) {

        const perms =
            item.permissions[userID] ||
            item.permissions["*"] ||
            {};


        const permissionString = [

            perms.read
                ? "R"
                : "-",

            perms.write
                ? "W"
                : "-",

            perms.delete
                ? "D"
                : "-",

            perms.execute
                ? "X"
                : "-"

        ].join("");


        const attributes = [

            item.attributes.readOnly
                ? "R"
                : "-",

            item.attributes.hidden
                ? "H"
                : "-",

            item.attributes.system
                ? "S"
                : "-",

            item.attributes.archive
                ? "A"
                : "-"

        ].join("");


        let ownerName =
            "unknown";


        /*
         * Keep compatibility with your existing
         * nodes/player/account system.
         */
        if (
            typeof nodes !== "undefined" &&
            typeof player !== "undefined" &&
            player &&
            Array.isArray(
                player.nodeStack
            )
        ) {

            const nodeID =
                player.nodeStack[
                    player.nodeStack.length - 1
                ];


            const node =
                nodes[nodeID];


            if (
                node &&
                Array.isArray(node.accounts)
            ) {

                for (
                    const account
                    of node.accounts
                ) {

                    if (
                        account.userId ==
                        item.owner
                    ) {

                        ownerName =
                            account.user;

                        break;

                    }

                }

            }

        }


        return (
            ` ${permissionString}` +
            `${attributes}` +
            ` ${ownerName}`
        );
    }
}
