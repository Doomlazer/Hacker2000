/**
 * World persistence orchestration.
 *
 * Coordinates world/player snapshots and resumable brute-force checkpoints.
 * Low-level IndexedDB transaction mechanics live in H2KIndexedDB; per-node
 * filesystem records remain owned by FileSystem.
 *
 * Load this as a classic script after main.js and the computer subsystem
 * scripts. Its functions intentionally share the legacy runtime's globals.
 */

function closeBruteForceWindows() {
    const windows = new Set();
    if (player && Array.isArray(player.bruteWindow)) {
        for (const window of player.bruteWindow) windows.add(window);
    }
    const liveCast = typeof cast !== "undefined" && Array.isArray(cast) ? cast : null;
    if (liveCast) {
        for (const window of liveCast) {
            if (window?.type === "brute") windows.add(window);
        }
    }

    for (const window of windows) {
        window.delete = true;
        window.toOpen = false;
        if (liveCast) {
            const castIndex = liveCast.indexOf(window);
            if (castIndex !== -1) liveCast.splice(castIndex, 1);
        }
    }
    if (player) player.bruteWindow = [];
    return Array.from(windows);
}

function restoreBruteForceWindows() {
    if (!Array.isArray(player.bruteWindow)) player.bruteWindow = [];

    const savedCount = player.bruteWindow.length;
    const restoredWindows = [];
    let invalidTypeCount = 0;
    let invalidTargetCount = 0;
    let closedWindowCount = 0;
    for (const savedWindow of player.bruteWindow) {
        if (savedWindow?.type === "brute" &&
            (savedWindow.delete === true || savedWindow.toOpen === false)) {
            closedWindowCount++;
            continue;
        }
        if (!savedWindow || typeof savedWindow !== "object" || savedWindow.type !== "brute") {
            invalidTypeCount++;
            continue;
        }

        const targetNode = nodes[savedWindow.bNode];
        if (!targetNode || !targetNode.accounts?.[savedWindow.authAccountIndex]) {
            invalidTargetCount++;
            console.warn("[Hacker2000] Skipping a saved brute-force job with an invalid target.", {
                ip: savedWindow.ip,
                bNode: savedWindow.bNode,
                authAccountIndex: savedWindow.authAccountIndex,
                targetNodeFound: !!targetNode,
                targetAccountFound: !!targetNode?.accounts?.[savedWindow.authAccountIndex]
            });
            continue;
        }

        savedWindow.displayLines = Array.isArray(savedWindow.displayLines)
            ? savedWindow.displayLines.filter(line => typeof line === "string" && line !== "undefined")
            : [];
        Object.setPrototypeOf(savedWindow, aniRect.prototype);
        restoredWindows.push(savedWindow);
        cast.push(savedWindow);
    }

    player.bruteWindow = restoredWindows;
    h2kStartupMark("brute-windows-restored", {
        savedCount,
        restoredCount: restoredWindows.length,
        invalidTypeCount,
        invalidTargetCount
    });
    if (savedCount !== restoredWindows.length) {
        console.warn("[Hacker2000] Brute-force window restore was incomplete.", {
            savedCount,
            restoredCount: restoredWindows.length,
            invalidTypeCount,
            invalidTargetCount,
            closedWindowCount
        });
        persistBruteJobs(true);
    }
}
let H2K_BRUTE_SAVE_PROMISE = Promise.resolve();
let H2K_BRUTE_SAVE_LAST_AT = 0;
let H2K_BRUTE_SAVE_DISABLED = false;

// Brute-force progress changes every frame. Persist a compact snapshot at a
// one-second cadence rather than rewriting the entire world snapshot each tick.
function persistBruteJobs(force = false) {
    if (H2K_BRUTE_SAVE_DISABLED || !player || !Array.isArray(player.bruteWindow)) {
        return Promise.resolve();
    }

    const now = Date.now();
    if (!force && now - H2K_BRUTE_SAVE_LAST_AT < 250) {
        return H2K_BRUTE_SAVE_PROMISE;
    }
    H2K_BRUTE_SAVE_LAST_AT = now;

    const snapshot = JSON.parse(JSON.stringify(player.bruteWindow));
    const serializedSnapshot = JSON.stringify(snapshot);
    writeLocalRecovery(H2K_BRUTE_RECOVERY_KEY, snapshot);
    H2K_BRUTE_SAVE_PROMISE = H2K_BRUTE_SAVE_PROMISE
        .catch(() => {})
        .then(async () => {
            await ArrayStorage.save("bruteJobs", snapshot);
            clearLocalRecoveryIfUnchanged(H2K_BRUTE_RECOVERY_KEY, serializedSnapshot);
        });

    return handleBackgroundPersistence(H2K_BRUTE_SAVE_PROMISE, "Brute-force progress");
}

const H2K_TERMINAL_RECOVERY_KEY = "h2k-terminal-recovery-v1";
const H2K_BRUTE_RECOVERY_KEY = "h2k-brute-recovery-v1";
let H2K_TERMINAL_SAVE_TIMER = null;
let H2K_TERMINAL_SAVE_PROMISE = Promise.resolve();

function writeLocalRecovery(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.warn("[Hacker2000] Local recovery snapshot could not be written:", error);
        return false;
    }
}

function clearLocalRecoveryIfUnchanged(key, serializedSnapshot) {
    try {
        if (localStorage.getItem(key) === serializedSnapshot) localStorage.removeItem(key);
    } catch (error) {
        console.warn("[Hacker2000] Local recovery snapshot could not be cleared:", error);
    }
}

function readLocalRecovery(key) {
    try {
        const raw = localStorage.getItem(key);
        return raw === null ? null : JSON.parse(raw);
    } catch (error) {
        console.warn("[Hacker2000] Local recovery snapshot could not be read:", error);
        return null;
    }
}

function getTerminalStateSnapshot(terminal) {
    return {
        displayLines: Array.isArray(terminal?.displayLines) ? terminal.displayLines.slice() : [],
        inputStr: typeof terminal?.inputStr === "string" ? terminal.inputStr : ""
    };
}

function persistTerminalState(terminal = cast?.[0]) {
    if (!terminal || terminal.type !== "none" || H2K_PERSISTENCE_DISABLED) {
        return Promise.resolve();
    }
    if (H2K_TERMINAL_SAVE_TIMER !== null) {
        clearTimeout(H2K_TERMINAL_SAVE_TIMER);
        H2K_TERMINAL_SAVE_TIMER = null;
    }

    const snapshot = getTerminalStateSnapshot(terminal);
    const serializedSnapshot = JSON.stringify(snapshot);
    writeLocalRecovery(H2K_TERMINAL_RECOVERY_KEY, snapshot);
    H2K_TERMINAL_SAVE_PROMISE = H2K_TERMINAL_SAVE_PROMISE
        .catch(() => {})
        .then(async () => {
            await ArrayStorage.save("terminalState", snapshot);
            clearLocalRecoveryIfUnchanged(H2K_TERMINAL_RECOVERY_KEY, serializedSnapshot);
        });

    const terminalSave = handleBackgroundPersistence(
        H2K_TERMINAL_SAVE_PROMISE,
        "Terminal input/transcript"
    );
    // Persist even an empty list: BRUTE QUIT must replace the previous checkpoint.
    const bruteSave = persistBruteJobs(true);

    return Promise.all([terminalSave, bruteSave]);
}

function scheduleTerminalStateSave(terminal) {
    if (!terminal || terminal !== cast?.[0] || terminal.type !== "none") return;
    writeLocalRecovery(H2K_TERMINAL_RECOVERY_KEY, getTerminalStateSnapshot(terminal));
    if (H2K_TERMINAL_SAVE_TIMER !== null) clearTimeout(H2K_TERMINAL_SAVE_TIMER);
    H2K_TERMINAL_SAVE_TIMER = setTimeout(() => {
        H2K_TERMINAL_SAVE_TIMER = null;
        persistTerminalState(terminal);
    }, 300);
}

window.addEventListener("pagehide", () => {
    if (H2K_TERMINAL_SAVE_TIMER !== null) {
        clearTimeout(H2K_TERMINAL_SAVE_TIMER);
        H2K_TERMINAL_SAVE_TIMER = null;
        persistTerminalState();
    } else if (player?.bruteWindow?.length) {
        persistBruteJobs(true);
    }
});

let H2K_RESET_GAME_DATA_PROMISE = null;

/** Drain admitted work before deleting the shared persistence database. */
function H2K_resetGameData() {
    if (H2K_RESET_GAME_DATA_PROMISE) return H2K_RESET_GAME_DATA_PROMISE;
    // Close all same-tab admission synchronously, before the first await.
    H2K_PERSISTENCE_DISABLED = true;
    const maintenanceDrain = H2KMaintenanceBarrier.close();
    H2K_BRUTE_SAVE_DISABLED = true;
    try {
        localStorage.removeItem(H2K_TERMINAL_RECOVERY_KEY);
        localStorage.removeItem(H2K_BRUTE_RECOVERY_KEY);
    } catch (_) {
        // IndexedDB remains the authoritative reset target if local storage is unavailable.
    }
    closeBruteForceWindows();
    const operation = (async () => {
        await Promise.all([
            FileSystem.drainPersistence(),
            H2K_BRUTE_SAVE_PROMISE.catch(() => {}),
            maintenanceDrain
        ]);
        return await new Promise((resolve, reject) => {
            let request;
            try { request = indexedDB.deleteDatabase(H2KIndexedDB.DB_NAME); }
            catch (error) { reject(error); return; }
            request.onsuccess = () => resolve({ status: "deleted" });
            request.onerror = event => resolve({
                status: "error",
                error: event?.target?.error || request.error || new Error("Database deletion failed.")
            });
            request.onblocked = () => resolve({ status: "blocked" });
        });
    })();
    H2K_RESET_GAME_DATA_PROMISE = operation;
    operation.then(result => {
        if (result.status !== "deleted" && H2K_RESET_GAME_DATA_PROMISE === operation) {
            H2K_RESET_GAME_DATA_PROMISE = null;
        }
    }, () => {
        if (H2K_RESET_GAME_DATA_PROMISE === operation) {
            H2K_RESET_GAME_DATA_PROMISE = null;
        }
    });
    return operation;
}

const H2K_PERSISTENCE_DIAGNOSTICS = [];

function handleBackgroundPersistence(savePromise, context) {
    return Promise.resolve(savePromise).catch(error => {
        const diagnostic = {
            context,
            message: error?.message || String(error),
            timestamp: Date.now()
        };
        if (H2K_TEST_MODE) H2K_PERSISTENCE_DIAGNOSTICS.push(diagnostic);
        console.error(`[Hacker2000] ${context} persistence failed:`, error);
        return false;
    });
}

async function saveAllArrays(terminal = cast?.[0]) {
    // Build the complete world snapshot before opening IndexedDB. ArrayStorage
    // serializes every value first, then commits these records atomically.
    const nodesToSave = nodes.map(node => {
        const copy = { ...node };
        delete copy.fileSystem;
        return copy;
    });

    gUsers[1] = {
        realStartTime: gameTimer.realStartTime,
        startDate: gameTimer.startDate.getTime()
    };
    gUsers[2] = locpnum;
    gUsers[3] = JSON.stringify(Array.isArray(terminal?.displayLines) ? terminal.displayLines : []);
    gUsers[4] = player.t2sVoice;

    // Brute jobs have their own checkpoint record and must not be duplicated
    // inside the slower whole-world/player snapshot. Otherwise a missing or
    // interrupted bruteJobs write can silently resurrect an older password
    // index from gUsers after reload.
    const savedUsers = [...gUsers];
    savedUsers[0] = { ...player };
    delete savedUsers[0].bruteWindow;

    await ArrayStorage.saveMany([
        ["map", map],
        ["locations", locations],
        ["passwords", passwords],
        ["cities", cities],
        ["nodes", nodesToSave],
        ["emailProviders", emailProviders],
        ["DNSServers", DNSServers],
        ["DNSKeys", DNSKeys],
        ["gUsers", savedUsers],
        ["nukes", nukes]
    ]);
}

async function loadAllArrays() {
    h2kSetStartupPhase("Restoring saved game data");
    const resumeStartedAt = performance.now();
    h2kStartupMark("resume-array-load-start");
    nodes = await ArrayStorage.load("nodes");
    //console.log("nodes loaded", nodes)

    const arrayTotal = 9;
    const fsTotal = nodes.length;
    const total = arrayTotal + fsTotal;
    let done = 0;
    drawFSProgress(++done, total);

    map = await ArrayStorage.load("map");
    //console.log("Map loaded", map)
    drawFSProgress(++done, total);

    locations = await ArrayStorage.load("locations");
    //console.log("locations loaded", locations)
    drawFSProgress(++done, total);

    passwords = await ArrayStorage.load("passwords");
    //console.log("passwords loaded", passwords)
    drawFSProgress(++done, total);

    cities = await ArrayStorage.load("cities");
    //console.log("cities loaded", cities)
    drawFSProgress(++done, total);


    emailProviders = await ArrayStorage.load("emailProviders");
    //console.log("emailProviders loaded", emailProviders)
    drawFSProgress(++done, total);

    const savedDNSServers = await ArrayStorage.load("DNSServers");
    if (Array.isArray(savedDNSServers)) DNSServers = savedDNSServers;
    DNSKeys = await ArrayStorage.load("DNSKeys");
    //console.log("DNSKeys loaded", DNSKeys)
    drawFSProgress(++done, total);

    nukes = await ArrayStorage.load("nukes");
    //console.log("cities loaded", cities)
    drawFSProgress(++done, total);
    //console.log(nukes, " load nukes");


    gUsers = await ArrayStorage.load("gUsers");
    //console.log("gUsers loaded", gUsers)
    drawFSProgress(++done, total);
    player = gUsers[0];
    const legacyBruteJobs = player.bruteWindow;
    const recoveredBruteJobs = readLocalRecovery(H2K_BRUTE_RECOVERY_KEY);
    const savedBruteJobs = Array.isArray(recoveredBruteJobs)
        ? recoveredBruteJobs
        : await ArrayStorage.load("bruteJobs");
    if (Array.isArray(savedBruteJobs)) {
        player.bruteWindow = savedBruteJobs;
        if (Array.isArray(recoveredBruteJobs)) await persistBruteJobs(true);
    } else if (Array.isArray(legacyBruteJobs)) {
        // One-time compatibility path for worlds saved before brute jobs were
        // separated from gUsers. The next whole-world save omits this field.
        player.bruteWindow = legacyBruteJobs;
        if (legacyBruteJobs.length) await persistBruteJobs(true);
    } else {
        player.bruteWindow = [];
    }
    h2kStartupMark("resume-array-load-complete", {
        elapsedMs: Math.round(performance.now() - resumeStartedAt),
        nodeCount: nodes.length
    });
    h2kSetStartupPhase("Restoring saved computer filesystems");
    const filesystemRestoreStartedAt = performance.now();
    h2kStartupMark("resume-filesystem-restore-start", { filesystemCount: nodes.length });
    // Proxy windows are live aniRect instances and cannot be restored from
    // JSON. Clear the serialized copies so the next SSH command recreates one.
    player.proxyWindow = [];
    gameTimer.realStartTime = gUsers[1].realStartTime;
    gameTimer.startDate = new Date(gUsers[1].startDate);
    locpnum = gUsers[2];
    let playersWindow = new aniRect(getWidth()/20, getHeight()/8, getWidth()/3, getHeight()/1.5);
    attachNode(playersWindow, nodes[0]);
    //playersWindow.admins.push(0); // add player as admin to own computer
    cast.push(playersWindow);

    // Restore terminal output from the last completed command save.
    // Keep the existing string-encoded displayLines format for old saves.
    const savedTerminalLines = JSON.parse(gUsers[3] || "[]");
    const savedTerminalState = await ArrayStorage.load("terminalState");
    const recoveredTerminalState = readLocalRecovery(H2K_TERMINAL_RECOVERY_KEY);
    const terminalState = recoveredTerminalState &&
        Array.isArray(recoveredTerminalState.displayLines) &&
        typeof recoveredTerminalState.inputStr === "string"
            ? recoveredTerminalState
            : savedTerminalState;
    cast[0].displayLines = Array.isArray(terminalState?.displayLines)
        ? terminalState.displayLines
        : (Array.isArray(savedTerminalLines) ? savedTerminalLines : []);
    cast[0].inputStr = typeof terminalState?.inputStr === "string"
        ? terminalState.inputStr
        : "";

    player.t2sVoice = gUsers[4];
    player.mailWindow = 0;

    // Restore the complete filesystem store in one readonly transaction,
    // then attach each filesystem to its matching node. Missing records still
    // produce empty in-memory filesystems, as FileSystem.load() did before.
    const restoredFileSystems = await FileSystem.loadMany(
        Array.from({ length: nodes.length }, (_, index) => index)
    );
    for (let i = 0; i < nodes.length; i++) {
        nodes[i].fileSystem = restoredFileSystems[i];
    }
    done += restoredFileSystems.length;
    drawFSProgress(done, total);

    h2kStartupMark("resume-filesystem-restore-complete", {
        elapsedMs: Math.round(performance.now() - filesystemRestoreStartedAt),
        filesystemCount: nodes.length
    });

    h2kSetStartupPhase("Updating saved game compatibility");
    // Add basic file-management utilities to worlds saved before these commands existed.
    for (const node of nodes) {
        const fs = node.fileSystem;
        const binFolder = fs.getFolder("C:\\System\\bin");
        if (!binFolder) continue;
        let changed = false;
        for (const commandName of ["touch", "write", "del"]) {
            if (!binFolder.files[commandName]) {
                const created = fs.createFile("C:\\System\\bin\\" + commandName, 0, 0, "", 0);
                if (created === true) changed = true;
            }
        }
        if (changed) await fs.save();
    }

    h2kSetStartupPhase("Restoring active game activity");
    // Active brute jobs are both simulation state and visible aniRect windows.
    // Reattach their saved state only after the world filesystems are ready.
    restoreBruteForceWindows();
    if (recoveredTerminalState) await persistTerminalState(cast[0]);

    // The welcome line is intentionally last: setText() also speaks it when
    // text-to-speech is enabled, so it must not run until all filesystem loads
    // and compatibility migrations have completed.
    h2kStartupMark("resume-welcome-back", {
        loadedFilesystemCount: nodes.filter(node => !!node.fileSystem).length,
        totalFilesystemCount: nodes.length
    });
    cast[0].setText("Welcome back...");
    showDevelopmentTestCredentials();

    installDevelopmentTestBridge();
    requestAnimationFrame(frame);
}
