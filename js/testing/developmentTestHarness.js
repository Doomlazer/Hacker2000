// Development-only QA accounts and browser test bridge.
// This file is loaded as a classic script; it intentionally uses the game's globals.

function configureDevelopmentTestAccounts() {
    for (const accountConfig of Object.values(H2K_TEST_ACCOUNTS)) {
        const node = nodes[accountConfig.nodeId];
        if (!node || !node.accounts || !node.accounts[1]) {
            throw new Error(`Cannot configure QA account on node ${accountConfig.nodeId}`);
        }
        node.accounts[1].user = accountConfig.username;
        node.accounts[1].pwd = accountConfig.password;
        node.accounts[1].admin = true;
    }
}

function hasDevelopmentTestAccounts() {
    return Object.values(H2K_TEST_ACCOUNTS).every(accountConfig => {
        const account = nodes[accountConfig.nodeId]?.accounts?.[1];
        return account &&
            account.user === accountConfig.username &&
            account.pwd === accountConfig.password;
    });
}

function showDevelopmentTestCredentials() {
    if (!H2K_TEST_MODE || !cast[0]) return;
    if (!hasDevelopmentTestAccounts()) {
        cast[0].setText("QA TEST MODE NOT INITIALIZED\nStart a fresh world with ?testMode=1 in a clean browser profile.");
        return;
    }
    cast[0].setText(
        "DEVELOPMENT QA MODE - TEMPORARY TEST ACCOUNTS\n" +
        "Local: qa-local / H2K-local-2000 @ " + nodes[0].ip_address + "\n" +
        "Remote: qa-remote / H2K-remote-2000 @ " + nodes[3].ip_address + "\n" +
        "These accounts are temporary and will be removed before release."
    );
}

async function verifyWorldInitializationFailurePropagation() {
    const originals = {
        locations, nodes, emailProviders, map, cast,
        createFS, loadMap, createAllEmails, h2kFetchJson, fsDNS, populateEmailServers,
        drawFSProgress, formatBytes, getRetaliationOptions,
        installDevelopmentTestBridge, aniRect, attachNode,
        showDevelopmentTestCredentials, getWidth, getHeight,
        h2kStartupMark, saveAllArrays,
        saveMany: FileSystem.saveMany
    };
    const captureFailure = async operation => {
        try {
            await operation();
            return { rejected: false, message: null };
        } catch (error) {
            return { rejected: true, message: error?.message || String(error) };
        }
    };
    const results = {};

    const prepareMapScenario = () => {
        locations = [{}];
        emailProviders = ["qa-provider.invalid"];
        nodes = Array.from({ length: 257 }, () => ({
            fileSystem: {
                async save() {},
                getFolder() { return null; }
            }
        }));
        map = [];
        cast = [];
        h2kFetchJson = async () => ({ features: [] });
        loadMap = originals.loadMap;
        createAllEmails = originals.createAllEmails;
        aniRect = function () { this.admins = []; };
        attachNode = () => {};
        getWidth = () => 100;
        getHeight = () => 100;
        showDevelopmentTestCredentials = () => {};
        fsDNS = () => {};
        drawFSProgress = () => {};
        h2kStartupMark = () => {};
    };

    try {
        locations = [{}];
        nodes = [{}];
        let mapStarted = false;
        createFS = async () => { throw new Error("QA filesystem generation failure"); };
        loadMap = async () => { mapStarted = true; };
        h2kStartupMark = () => {};
        results.filesystemGeneration = await captureFailure(
            () => createAllFS(),
        );
        results.filesystemGeneration.stoppedBeforeMapSetup = !mapStarted;

        locations = [{}];
        nodes = [{}];
        createFS = async () => new FileSystem("qa-persistence-node");
        FileSystem.saveMany = async () => {
            throw new Error("QA filesystem persistence failure");
        };
        results.filesystemPersistence = await captureFailure(
            () => createAllFS(),
        );
        FileSystem.saveMany = originals.saveMany;

        prepareMapScenario();
        nodes[1].fileSystem.save = async () => { throw new Error("QA DNS filesystem save failure"); };
        let emailPopulationStarted = false;
        createAllEmails = async () => { emailPopulationStarted = true; };
        results.dnsPersistence = await captureFailure(
            () => loadMap(),
        );
        results.dnsPersistence.stoppedBeforeEmailPopulation = !emailPopulationStarted;

        prepareMapScenario();
        populateEmailServers = async () => { throw new Error("QA email population failure"); };
        results.emailPopulation = await captureFailure(
            () => loadMap(),
        );

        prepareMapScenario();
        populateEmailServers = async () => {};
        nodes[256].fileSystem.save = async () => { throw new Error("QA email provider save failure"); };
        results.emailProviderPersistence = await captureFailure(
            () => loadMap(),
        );

        return results;
    } finally {
        locations = originals.locations;
        nodes = originals.nodes;
        emailProviders = originals.emailProviders;
        map = originals.map;
        cast = originals.cast;
        createFS = originals.createFS;
        loadMap = originals.loadMap;
        createAllEmails = originals.createAllEmails;
        h2kFetchJson = originals.h2kFetchJson;
        fsDNS = originals.fsDNS;
        populateEmailServers = originals.populateEmailServers;
        drawFSProgress = originals.drawFSProgress;
        formatBytes = originals.formatBytes;
        getRetaliationOptions = originals.getRetaliationOptions;
        installDevelopmentTestBridge = originals.installDevelopmentTestBridge;
        aniRect = originals.aniRect;
        attachNode = originals.attachNode;
        showDevelopmentTestCredentials = originals.showDevelopmentTestCredentials;
        getWidth = originals.getWidth;
        getHeight = originals.getHeight;
        h2kStartupMark = originals.h2kStartupMark;
        saveAllArrays = originals.saveAllArrays;
        FileSystem.saveMany = originals.saveMany;
    }
}

function installDevelopmentTestBridge() {
    if (!H2K_TEST_MODE || !hasDevelopmentTestAccounts()) {
        if (H2K_TEST_MODE) console.warn("[Hacker2000 QA] Test mode requires a world initialized with ?testMode=1.");
        return;
    }

    window.__H2K_TEST__ = {
        credentials: structuredClone(H2K_TEST_ACCOUNTS),
        isReady: () => H2K_GAME_READY && !!cast[0] && !!nodes[3]?.accounts?.[1],
        getComputerGenerationProbe() {
            const requiredCommands = [
                "exit", "ls", "ulist", "read", "cd", "pwd", "ssh", "clear",
                "su", "mail", "reg", "date", "clock", "touch", "write", "del"
            ];
            const sampleNodeIds = [0, 3, 256, 512];
            const sampleNodes = sampleNodeIds.map(nodeId => {
                const node = nodes[nodeId];
                const fs = node?.fileSystem;
                const account = node?.accounts?.[1];
                const bin = fs?.getFolder("C:\\System\\bin");
                return {
                    nodeId,
                    idMatches: node?.id === nodeId,
                    hasIpAddress: typeof node?.ip_address === "string" && node.ip_address.length > 0,
                    hasRootAccount: node?.accounts?.[0]?.user === "root",
                    hasUserAccount: !!account?.user && !!account?.pwd && account.userId === 1,
                    hasFilesystem: !!fs,
                    hasSystemFolder: !!fs?.getFolder("C:\\System"),
                    hasRootUsersFolder: !!fs?.getFolder("C:\\Users\\root"),
                    hasHomeFolder: !!(account?.user && fs?.getFolder("C:\\Users\\" + account.user)),
                    missingCommands: requiredCommands.filter(command => !bin?.files?.[command])
                };
            });

            const accountDataErrors = [];
            for (let i = 0; i < locations.length; i++) {
                const node = nodes[i];
                const account = node?.accounts?.[1];
                const emailParts = typeof locations[i]?.email === "string"
                    ? locations[i].email.split("@")
                    : [];
                if (!node || node.id !== i || !node.ip_address ||
                    !Array.isArray(node.accounts) || !account?.user || !account?.pwd ||
                    account.userId !== 1 || !Array.isArray(node.dns) || node.dns.length !== 2 ||
                    node.logFile !== "C:\\System\\logs\\logs.txt" ||
                    emailParts.length !== 2 || !emailParts[0] || !emailProviders.includes(emailParts[1])) {
                    accountDataErrors.push(i);
                }
            }

            const providerMappings = emailProviders.map((provider, index) => {
                const nodeId = (index + 1) * 256;
                const node = nodes[nodeId];
                const fs = node?.fileSystem;
                return {
                    provider,
                    nodeId,
                    nodeIsEmailServer: node?.type === "eMail Server",
                    dnsMatches: DNSKeys[provider.toLocaleLowerCase()] === node?.ip_address,
                    filesystemLoaded: !!fs,
                    emailRootExists: !!fs?.getFolder("C:\\Email")
                };
            });

            const dnsFileSystems = [1, 2].map(nodeId => {
                const fs = nodes[nodeId]?.fileSystem;
                const bin = fs?.getFolder("C:\\System\\bin");
                const contents = fs?.readFile("C:\\System\\DNS\\entries.txt", 0);
                let entries = null;
                try {
                    entries = contents ? JSON.parse(contents) : null;
                } catch (error) {
                    // Missing or malformed DNS data remains a failed invariant.
                }
                return {
                    nodeId,
                    hasDnsFolder: !!fs?.getFolder("C:\\System\\DNS"),
                    hasDnsCommand: !!bin?.files?.dns,
                    dnsEntriesMatch: !!entries && JSON.stringify(entries) === JSON.stringify(DNSKeys)
                };
            });

            const mailboxSamples = [0, 3].map(nodeId => {
                const email = locations[nodeId]?.email;
                const parts = typeof email === "string" ? email.split("@") : [];
                const providerIndex = emailProviders.indexOf(parts[1]);
                const providerNodeId = providerIndex >= 0 ? (providerIndex + 1) * 256 : -1;
                const fs = nodes[providerNodeId]?.fileSystem;
                const basePath = "C:\\Email\\" + parts[0];
                const accountFolder = fs?.getFolder(basePath + "\\Acct");
                const inboxFolder = fs?.getFolder(basePath + "\\Inbox");
                const sentFolder = fs?.getFolder(basePath + "\\Sent");
                const password = fs && fs.readFile(basePath + "\\Acct\\pswd.txt", 0);
                return {
                    nodeId,
                    providerNodeId,
                    hasAccountFolder: !!accountFolder,
                    hasInboxFolder: !!inboxFolder,
                    hasSentFolder: !!sentFolder,
                    passwordMatches: password === nodes[nodeId]?.accounts?.[1]?.pwd
                };
            });

            const specialNode = nodes[locpnum];
            const specialFilesystem = specialNode?.fileSystem;
            const specialBin = specialFilesystem?.getFolder("C:\\System\\bin");
            return {
                nodeCount: nodes.length,
                locationCount: locations.length,
                accountDataErrorCount: accountDataErrors.length,
                accountDataErrors: accountDataErrors.slice(0, 10),
                sampleNodes,
                providerMappings,
                dnsFileSystems,
                mailboxSamples,
                specialNode: {
                    nodeId: locpnum,
                    hasSpecialAccount: !!specialNode?.accounts?.some(account => account.user === "V1d30Dr0m3"),
                    hasSourceFolder: !!specialFilesystem?.getFolder("C:\\Users\\V1d30Dr0m3\\Documents\\mal90\\SourceCode\\TonySoft"),
                    hasNukeCommand: !!specialBin?.files?.nuke
                }
            };
        },
        profileFileContentDeduplication() {
            const encoder = new TextEncoder();
            const contents = new Map();
            const extensionCounts = new Map();
            let fileCount = 0;
            let fileSystemCount = 0;
            let totalUtf16CodeUnits = 0;
            let totalUtf8Bytes = 0;
            let commandFileCount = 0;
            let commandUtf8Bytes = 0;
            const commandPayloads = new Map();
            let emptyContentFileCount = 0;

            for (const node of nodes) {
                const fs = node?.fileSystem;
                if (!fs?.root) continue;
                fileSystemCount++;

                const visit = folder => {
                    for (const file of Object.values(folder.files || {})) {
                        if (!file || file.type !== "file") continue;
                        const content = typeof file.content === "string" ? file.content : String(file.content ?? "");
                        const bytes = encoder.encode(content).byteLength;
                        fileCount++;
                        totalUtf16CodeUnits += content.length;
                        totalUtf8Bytes += bytes;
                        if (content.length === 0) emptyContentFileCount++;

                        const extension = String(file.extension || "").toLowerCase();
                        extensionCounts.set(extension, (extensionCounts.get(extension) || 0) + 1);
                        const isCommandPath = folder === fs.getFolder("C:\\System\\bin");
                        if (isCommandPath) {
                            commandFileCount++;
                            commandUtf8Bytes += bytes;
                            let command = commandPayloads.get(file.name);
                            if (!command) {
                                command = { name: file.name, count: 0, totalBytes: 0, onePayloadBytes: bytes };
                                commandPayloads.set(file.name, command);
                            }
                            command.count++;
                            command.totalBytes += bytes;
                        }

                        let record = contents.get(content);
                        if (!record) {
                            record = { count: 0, nodeIDs: new Set(), bytes };
                            contents.set(content, record);
                        }
                        record.count++;
                        record.nodeIDs.add(node.id);
                    }

                    for (const child of Object.values(folder.folders || {})) visit(child);
                };

                visit(fs.root);
            }

            let uniqueUtf8Bytes = 0;
            const oneExistingPayloadPerCommandNameBytes = Array.from(commandPayloads.values())
                .reduce((total, command) => total + command.onePayloadBytes, 0);
            let duplicateContentGroups = 0;
            let duplicateFileOccurrences = 0;
            let crossNodeDuplicateBytes = 0;
            const largestRepeatedPayloads = [];

            for (const record of contents.values()) {
                uniqueUtf8Bytes += record.bytes;
                if (record.count <= 1) continue;
                duplicateContentGroups++;
                duplicateFileOccurrences += record.count - 1;
                largestRepeatedPayloads.push({
                    bytes: record.bytes,
                    occurrences: record.count,
                    computers: record.nodeIDs.size
                });
                crossNodeDuplicateBytes += Math.max(0, record.nodeIDs.size - 1) * record.bytes;
            }

            largestRepeatedPayloads.sort((a, b) =>
                (b.bytes * (b.occurrences - 1)) - (a.bytes * (a.occurrences - 1))
            );

            return {
                nodeCount: nodes.length,
                fileSystemCount,
                fileCount,
                uniqueContentCount: contents.size,
                totalUtf16CodeUnits,
                totalUtf8Bytes,
                uniqueUtf8Bytes,
                theoreticalDuplicateUtf8Bytes: totalUtf8Bytes - uniqueUtf8Bytes,
                crossNodeDuplicateUtf8Bytes: crossNodeDuplicateBytes,
                duplicateContentGroups,
                duplicateFileOccurrences,
                emptyContentFileCount,
                commandFileCount,
                commandUtf8Bytes,
                commandTypeCount: commandPayloads.size,
                oneExistingPayloadPerCommandNameBytes,
                estimatedCommandPayloadBytesSaved: commandUtf8Bytes - oneExistingPayloadPerCommandNameBytes,
                commandPayloadsByName: Array.from(commandPayloads.values())
                    .sort((a, b) => b.totalBytes - a.totalBytes),
                filesByExtension: Array.from(extensionCounts, ([extension, count]) => ({ extension, count }))
                    .sort((a, b) => b.count - a.count),
                largestRepeatedPayloads: largestRepeatedPayloads.slice(0, 10)
            };
        },
        async verifyStartupPersistenceFailureBoundaries() {
            const originalExists = ArrayStorage.exists;
            const originalDelete = ArrayStorage.delete;
            const expectedWorldCheckMessage = "H2K injected world-check failure";
            const expectedCleanupMessage = "H2K injected fresh-world cleanup failure";
            const events = H2K_STARTUP_DIAGNOSTICS?.events || [];
            const startIndex = events.length;
            const startupErrorScreen = document.getElementById("startupErrorScreen");
            const startupErrorWasHidden = startupErrorScreen?.hidden;
            const originalStartupPhase = H2K_STARTUP_PHASE;
            let worldCheckError = null;
            let cleanupError = null;

            try {
                ArrayStorage.exists = async () => { throw new Error(expectedWorldCheckMessage); };
                await init();
                ArrayStorage.exists = async () => false;
                ArrayStorage.delete = async () => { throw new Error(expectedCleanupMessage); };
                await init();
            } finally {
                ArrayStorage.exists = originalExists;
                ArrayStorage.delete = originalDelete;
                H2K_STARTUP_PHASE = originalStartupPhase;
                if (startupErrorScreen) startupErrorScreen.hidden = startupErrorWasHidden;
            }

            const newEvents = events.slice(startIndex);
            const worldCheckFailure = newEvents.find(event => event.name === "world-check-failed");
            const cleanupFailure = newEvents.find(event =>
                event.name === "fresh-world-startup-failed" &&
                event.details?.message === expectedCleanupMessage
            );
            worldCheckError = worldCheckFailure?.details?.message || null;
            cleanupError = cleanupFailure?.details?.message || null;

            if (worldCheckError !== expectedWorldCheckMessage) {
                throw new Error("World-existence storage failure did not reach its startup diagnostic boundary.");
            }
            if (cleanupError !== expectedCleanupMessage) {
                throw new Error("Fresh-world cleanup storage failure did not reach its startup diagnostic boundary.");
            }
            return { worldCheckError, cleanupError };
        },
        saveWorld: async () => await saveAllArrays(),
        verifyWorldInitializationFailurePropagation,
        prepareBruteScanResumeProbe() {
            const targets = nodes.slice(1).filter(node => {
                const root = node.accounts?.find(account => account.user === "root");
                // Keep this short resume test focused on progress persistence,
                // not successful authentication side effects.
                return !node.nuked && root && !passwords.includes(root.pwd);
            }).slice(0, 3);
            if (targets.length < 2) {
                throw new Error("QA brute-scan resume requires at least two valid root targets.");
            }
            if (player.bruteWindow.length !== 0) {
                throw new Error("QA brute-scan resume requires an empty active-job list.");
            }
            const targetIps = targets.map(node => node.ip_address);
            player.lastScanIP = [...targetIps];
            return { targetIps };
        },
        async checkpointBruteResumeProbe(expected) {
            // Let the real frame loop cross the production one-second autosave
            // cadence. Do not force a checkpoint here: that would hide a broken
            // progress-persistence path.
            await new Promise(resolve => setTimeout(resolve, 1300));
            await H2K_BRUTE_SAVE_PROMISE;
            const savedJobs = await ArrayStorage.load("bruteJobs");
            if (!Array.isArray(savedJobs)) {
                throw new Error("The production brute-progress autosave did not create a job snapshot.");
            }
            const savedUsers = await ArrayStorage.load("gUsers");
            if (Object.hasOwn(savedUsers?.[0] || {}, "bruteWindow")) {
                throw new Error("Whole-world gUsers snapshot still duplicates brute jobs instead of using the dedicated checkpoint.");
            }
            const jobs = expected.targetIps.map(ip => {
                const job = savedJobs.find(entry => entry.ip === ip);
                if (!job) throw new Error("Autosaved brute scan is missing target " + ip + ".");
                if (!job.cracked && job.tryAuthPwd === 0 && job.loops === 0) {
                    throw new Error("Brute scan did not autosave advancing password progress for " + ip + ".");
                }
                return {
                    ip: job.ip,
                    tryAuthPwd: job.tryAuthPwd,
                    loops: job.loops,
                    cracked: !!job.cracked
                };
            });
            return { jobs, passwordCount: passwords.length };
        },
        verifyBruteResumeProbe(expected) {
            if (!expected || !Array.isArray(expected.jobs) || expected.jobs.length < 2) {
                throw new Error("Expected multi-target brute-scan checkpoints were not supplied.");
            }
            const restoredJobs = expected.jobs.map(saved => {
                const win = player.bruteWindow.find(entry => entry.ip === saved.ip);
                if (!win) throw new Error("Saved brute-scan target was not restored: " + saved.ip);
                if (!(win instanceof aniRect) || typeof win.setText !== "function" || !cast.includes(win)) {
                    throw new Error("Restored brute-scan window is not attached to the live window stack: " + saved.ip);
                }
                const restored = {
                    ip: win.ip,
                    tryAuthPwd: win.tryAuthPwd,
                    loops: win.loops,
                    cracked: !!win.cracked
                };
                const savedProgress = saved.loops * expected.passwordCount + saved.tryAuthPwd;
                const restoredProgress = restored.loops * expected.passwordCount + restored.tryAuthPwd;
                if ((saved.cracked && !restored.cracked) ||
                    (!restored.cracked && restoredProgress < savedProgress)) {
                    throw new Error("Brute scan resumed behind its saved checkpoint: " +
                        JSON.stringify({ expected: saved, restored }));
                }
                return restored;
            });
            if (player.bruteWindow.length !== expected.jobs.length) {
                throw new Error("Reload restored a different number of brute-scan windows: " +
                    player.bruteWindow.length + " vs " + expected.jobs.length);
            }

            const resumable = player.bruteWindow.filter(win => !win.cracked);
            const before = resumable.map(win => ({
                ip: win.ip, tryAuthPwd: win.tryAuthPwd, loops: win.loops
            }));
            if (resumable.length) doBrute();
            const progressed = resumable.length === 0 || resumable.every((win, index) =>
                win.cracked || win.tryAuthPwd !== before[index].tryAuthPwd ||
                win.loops !== before[index].loops
            );
            if (resumable.length && !progressed) {
                throw new Error("Restored brute-scan jobs did not continue from their saved progress.");
            }
            return {
                restoredCount: restoredJobs.length,
                restoredJobs,
                notRegressed: true,
                progressed
            };
        },
        async verifyCommandSaveFailureHandling() {
            const expectedMessage = "H2K injected command-save failure";
            const originalOpenDatabase = ArrayStorage.openDatabase;
            const previousCount = H2K_PERSISTENCE_DIAGNOSTICS.length;
            ArrayStorage.openDatabase = async () => {
                throw new Error(expectedMessage);
            };

            try {
                // Exercise the real terminal dispatcher and its background save call.
                const terminal = cast[0];
                terminal.inputStr = "help";
                await commandHandler(terminal);
            } finally {
                ArrayStorage.openDatabase = originalOpenDatabase;
            }

            const diagnostic = H2K_PERSISTENCE_DIAGNOSTICS
                .slice(previousCount)
                .find(entry => entry.context === "World state command save");
            if (!diagnostic || diagnostic.message !== expectedMessage) {
                throw new Error("Command-triggered save failure was not captured by the background handler.");
            }

            await saveAllArrays();
            return { reported: true, message: diagnostic.message, recovered: true };
        },
        async runTerminalCommand(nodeId, commandText) {
            const accountConfig = Object.values(H2K_TEST_ACCOUNTS)
                .find(account => account.nodeId === nodeId);
            const node = nodes[nodeId];
            const win = cast[0];
            if (!accountConfig || !node?.fileSystem || !win) {
                throw new Error("QA terminal target is not ready for node " + nodeId);
            }

            // Node 0 is the local computer; remote QA nodes use the real SSH
            // and username/password command path.
            if (nodeId === 0) {
                const alreadyLocal = player.nodeStack.length === 1 && player.nodeStack[0] === 0;
                if (!alreadyLocal) {
                    player.nodeStack = [0];
                    const localAccountIndex = Number.isInteger(node.authAccountIndex) && node.authAccountIndex >= 0
                        ? node.authAccountIndex
                        : 1;
                    player.authAccountIndex = localAccountIndex;
                    player.authAccountStack = [localAccountIndex];
                    player.pendingAuth = null;
                    player.askedForName = false;
                    player.askedForPwd = false;
                } else if (!Number.isInteger(node.authAccountIndex) || node.authAccountIndex < 0) {
                    const localAccountIndex = Number.isInteger(player.authAccountIndex) && player.authAccountIndex >= 0
                        ? player.authAccountIndex
                        : 1;
                    player.authAccountIndex = localAccountIndex;
                    player.authAccountStack = [localAccountIndex];
                }
                node.authAccountIndex = player.authAccountIndex;
                attachNode(win, node);
            } else {
                win.inputStr = "ssh " + node.ip_address;
                await commandHandler(win);
                if (player.askedForName) {
                    win.inputStr = accountConfig.username;
                    await commandHandler(win);
                }
                if (player.askedForPwd) {
                    win.inputStr = accountConfig.password;
                    await commandHandler(win);
                }

            }

            if (player.askedForName || player.askedForPwd ||
                player.nodeStack[player.nodeStack.length - 1] !== nodeId ||
                win.node !== node || win.fileSystem !== node.fileSystem) {
                throw new Error("QA terminal setup failed for node " + nodeId +
                    " (namePrompt=" + player.askedForName +
                    ", passwordPrompt=" + player.askedForPwd +
                    ", stackTop=" + player.nodeStack[player.nodeStack.length - 1] +
                    ", expectedNodeId=" + nodeId +
                    ", attachedNodeId=" + win.node?.id +
                    ", terminalFilesystemNodeId=" + win.fileSystem?.nodeID +
                    ", expectedFilesystemNodeId=" + node.fileSystem.nodeID + ")");
            }

            const previousLineCount = win.displayLines.length;
            const previousReaderCount = player.readerWindow.length;
            win.inputStr = commandText;
            await commandHandler(win);
            await node.fileSystem._savePromise;
            const output = win.displayLines.slice(previousLineCount).join("\n");
            // READ opens a separate reader window; its terminal transcript is
            // only the "Opening..." status. Capture the actual reader payload.
            const readerOutput = player.readerWindow
                .slice(previousReaderCount)
                .map(reader => reader.originalText)
                .join("\n");

            while (player.nodeStack.length > 1) {
                win.inputStr = "exit";
                await commandHandler(win);
            }
            return { nodeId, commandText, output, readerOutput };
        },
        getFilesystemProbePath(nodeId) {
            const node = nodes[nodeId];
            const usersFolder = node?.fileSystem?.root?.folders?.Users;
            const ownedFolder = usersFolder && Object.values(usersFolder.folders)
                .find(folder => folder.owner === 1);
            if (!ownedFolder || !ownedFolder.folders.Documents) {
                throw new Error("Could not locate the QA account Documents directory on node " + nodeId);
            }
            return "C:\\Users\\" + ownedFolder.name + "\\Documents\\QA-PERSISTENCE-TEST.txt";
        },
        readFilesystemProbe(nodeId, path) {
            const node = nodes[nodeId];
            if (!node?.fileSystem) throw new Error("Filesystem for node " + nodeId + " is not ready.");
            return node.fileSystem.readFile(path, 0);
        },
        filesystemProbeExists(nodeId, path) {
            const fs = nodes[nodeId]?.fileSystem;
            if (!fs) return false;
            const parts = fs.parsePath(fs.resolvePath(path));
            if (!Array.isArray(parts) || !parts.length) return false;
            const filename = parts.pop();
            let folder = fs.root;
            for (const part of parts) {
                folder = folder?.folders?.[part];
                if (!folder) return false;
            }
            return !!folder.files[filename];
        },
        getGameClockProbe() {
            const [datePart, timePart] = gameTimer.formatted().split(" ");
            const [year, month, day] = datePart.split("-").map(Number);
            const [hours, minutes, seconds] = timePart.split(":").map(Number);
            return {
                formatted: gameTimer.formatted(),
                gameTimeMs: new Date(year, month - 1, day, hours, minutes, seconds).getTime(),
                wallTimeMs: Date.now()
            };
        },
        async verifyArraySaveFailureRecovery() {
            const expectedMessage = "H2K injected array-storage open failure";
            const originalOpenDatabase = ArrayStorage.openDatabase;
            let observedMessage = null;
            ArrayStorage.openDatabase = async () => {
                throw new Error(expectedMessage);
            };

            try {
                await saveAllArrays();
            } catch (error) {
                observedMessage = error.message;
            } finally {
                ArrayStorage.openDatabase = originalOpenDatabase;
            }

            if (observedMessage !== expectedMessage) {
                throw new Error("Global array save did not report the injected failure.");
            }

            await saveAllArrays();
            return {
                rejected: true,
                errorMessage: observedMessage,
                recovered: true
            };
        },
        async verifyArraySaveBatchAtomicity() {
            const keyA = "H2K_ATOMICITY_PROBE_A";
            const keyB = "H2K_ATOMICITY_PROBE_B";
            const beforeA = "before-A";
            const beforeB = "before-B";
            await ArrayStorage.saveMany([[keyA, beforeA], [keyB, beforeB]]);

            const originalOpenDatabase = ArrayStorage.openDatabase;
            let putCount = 0;
            let rejected = false;
            let errorMessage = null;

            ArrayStorage.openDatabase = async () => {
                const db = await originalOpenDatabase();
                return new Proxy(db, {
                    get(target, property) {
                        if (property === "transaction") {
                            return (...args) => {
                                const transaction = target.transaction(...args);
                                return new Proxy(transaction, {
                                    get(txTarget, txProperty) {
                                        if (txProperty === "objectStore") {
                                            return name => {
                                                const store = txTarget.objectStore(name);
                                                return new Proxy(store, {
                                                    get(storeTarget, storeProperty) {
                                                        if (storeProperty === "put") {
                                                            return (...putArgs) => {
                                                                const request = storeTarget.put(...putArgs);
                                                                putCount++;
                                                                if (putCount === 2) txTarget.abort();
                                                                return request;
                                                            };
                                                        }
                                                        const value = Reflect.get(storeTarget, storeProperty, storeTarget);
                                                        return typeof value === "function" ? value.bind(storeTarget) : value;
                                                    }
                                                });
                                            };
                                        }
                                        const value = Reflect.get(txTarget, txProperty, txTarget);
                                        return typeof value === "function" ? value.bind(txTarget) : value;
                                    },
                                    set(txTarget, txProperty, value) {
                                        txTarget[txProperty] = value;
                                        return true;
                                    }
                                });
                            };
                        }
                        const value = Reflect.get(target, property, target);
                        return typeof value === "function" ? value.bind(target) : value;
                    }
                });
            };

            try {
                await ArrayStorage.saveMany([[keyA, "after-A"], [keyB, "after-B"]]);
            } catch (error) {
                rejected = true;
                errorMessage = error.message;
            } finally {
                ArrayStorage.openDatabase = originalOpenDatabase;
            }

            const afterA = await ArrayStorage.load(keyA);
            const afterB = await ArrayStorage.load(keyB);
            await Promise.all([ArrayStorage.delete(keyA), ArrayStorage.delete(keyB)]);

            const unchanged = afterA === beforeA && afterB === beforeB;
            if (!rejected || putCount !== 2 || !unchanged) {
                throw new Error("Aborted array batch did not preserve the previous complete snapshot.");
            }

            return { rejected, errorMessage, putCount, unchanged };
        },
        setDnsServersForPersistenceProbe(servers) {
            if (!Array.isArray(servers) || servers.length === 0) {
                throw new Error("DNS persistence probe requires a non-empty server list.");
            }
            DNSServers = [...servers];
            return [...DNSServers];
        },
        getWorldStatePersistenceProbe() {
            return {
                player: {
                    name: player.name,
                    uName: player.uName,
                    cash: player.cash,
                    crypto: player.crypto,
                    cMoney: player.cMoney,
                    compromisedComputers: [...(player.compromisedComputers || [])],
                    selCountry: player.selCountry,
                    drawCities: player.drawCities,
                    drawNodes: player.drawNodes,
                    drawNodeStack: player.drawNodeStack,
                    connectTo: player.connectTo
                },
                map: {
                    featureCount: Array.isArray(map) ? map.length : null,
                    firstFeatureId: map[0]?.id ?? null,
                    firstFeatureGeometryType: map[0]?.geometry?.type ?? null
                },
                dnsServers: [...DNSServers],
                dnsKeys: structuredClone(DNSKeys),
                nukes: (nukes || []).map(nuke => ({
                    launchTime: nuke.launchTime,
                    city0: nuke.city0?.country || nuke.city0?.name || null,
                    city1: nuke.city1?.country || nuke.city1?.name || null,
                    gotResponse: nuke.gotResponse,
                    responseThreshold: nuke.responseThreshold
                }))
            };
        },
        getMailWindowProbe() {
            const win = player.mailWindow;
            return {
                open: !!win && win !== 0,
                authMode: win && win !== 0 ? !!win.authMode : null,
                host: win && win !== 0 ? win.host : null,
                user: win && win !== 0 ? win.user : null,
                inboxCount: win && win !== 0 ? win.inbox.length : 0,
                sentCount: win && win !== 0 ? win.sent.length : 0,
                filesystemAttached: !!(win && win !== 0 && win.fs)
            };
        },
        getPlayerEmailProbe() {
            const email = locations[0]?.email;
            if (!email) throw new Error("Player email address is not initialized.");
            const [username, domain] = email.split("@");
            const providerIndex = emailProviders.indexOf(domain);
            if (providerIndex < 0) throw new Error("Player email provider was not found.");
            const nodeId = (providerIndex + 1) * 256;
            const fs = nodes[nodeId]?.fileSystem;
            if (!fs) throw new Error("Player email provider filesystem is not loaded.");

            const basePath = "C:\\Email\\" + username;
            const inbox = fs.getFolder(basePath + "\\Inbox");
            const sent = fs.getFolder(basePath + "\\Sent");
            if (!inbox || !sent) throw new Error("Player email mailbox folders are missing.");

            const inboxFiles = Object.keys(inbox.files || {}).sort();
            const sentFiles = Object.keys(sent.files || {}).sort();
            const firstInboxFile = inboxFiles.find(name => name !== "H2K-PERSISTENCE-TEST.eml");
            return {
                email,
                username,
                nodeId,
                basePath,
                password: fs.readFile(basePath + "\\Acct\\pswd.txt", 0),
                expectedPassword: nodes[0].accounts[1].pwd,
                inboxFiles,
                sentFiles,
                firstInboxContent: firstInboxFile ? fs.readFile(basePath + "\\Inbox\\" + firstInboxFile, 0) : null,
                firstSentContent: sentFiles.length ? fs.readFile(basePath + "\\Sent\\" + sentFiles[0], 0) : null
            };
        },
        async createEmailPersistenceProbe(content) {
            const email = this.getPlayerEmailProbe();
            const fs = nodes[email.nodeId].fileSystem;
            const path = email.basePath + "\\Inbox\\H2K-PERSISTENCE-TEST.eml";
            if (fs.getFolder(email.basePath + "\\Inbox").files["H2K-PERSISTENCE-TEST.eml"]) {
                throw new Error("Email persistence probe already exists.");
            }
            const created = fs.createFile(path, 0, 0, content, 0);
            if (!created) throw new Error("Could not create email persistence probe.");
            await fs.save();
            return { nodeId: email.nodeId, path, created };
        },
        readEmailPersistenceProbe(path) {
            const email = this.getPlayerEmailProbe();
            return nodes[email.nodeId].fileSystem.readFile(path, 0);
        },
        async deleteEmailPersistenceProbe(path) {
            const email = this.getPlayerEmailProbe();
            const fs = nodes[email.nodeId].fileSystem;
            const deleted = fs.deleteFile(path, 0);
            if (!deleted) throw new Error("Could not delete email persistence probe.");
            await fs.save();
            return deleted;
        },
        async verifyFilesystemSaveFailureRecovery(nodeId = 0) {
            const fs = nodes[nodeId]?.fileSystem;
            if (!fs) throw new Error("Filesystem for save-failure test is not loaded.");

            const expectedMessage = "H2K injected IndexedDB open failure";
            const originalOpenDatabase = FileSystem.openDatabase;
            let observedMessage = null;
            FileSystem.openDatabase = async () => {
                throw new Error(expectedMessage);
            };

            try {
                await fs.save();
            } catch (error) {
                observedMessage = error.message;
            } finally {
                FileSystem.openDatabase = originalOpenDatabase;
            }

            if (observedMessage !== expectedMessage) {
                throw new Error("Filesystem save did not report the injected failure.");
            }

            const originalConsoleError = console.error;
            console.error = (...args) => {
                if (args[0] === "Previous filesystem save failed:") return;
                originalConsoleError.apply(console, args);
            };

            let recovered = false;
            try {
                await fs.save();
                recovered = true;
            } finally {
                console.error = originalConsoleError;
            }

            return { rejected: true, errorMessage: observedMessage, recovered };
        },
        authenticate(nodeId, username = null) {
            const accountConfig = Object.values(H2K_TEST_ACCOUNTS)
                .find(account => account.nodeId === nodeId);
            if (!accountConfig) throw new Error(`No QA account configured for node ${nodeId}`);

            const win = cast[0];
            const node = nodes[nodeId];
            if (!win || !node) throw new Error("Game terminal or QA node is not ready.");

            win.inputStr = `ssh ${username ? username + "@" : ""}${node.ip_address}`;
            commandHandler(win);
            if (player.askedForName) {
                win.inputStr = accountConfig.username;
                commandHandler(win);
            }
            if (player.askedForPwd) {
                win.inputStr = accountConfig.password;
                commandHandler(win);
            }

            const authenticated =
                !player.askedForName &&
                !player.askedForPwd &&
                (node.compromisedAccounts.includes(1) || node.lastAuthAccount === 1);
            const accountIndex = node.lastAuthAccount;
            const compromisedAccounts = [...node.compromisedAccounts];

            while (player.nodeStack.length > 1) {
                win.inputStr = "exit";
                commandHandler(win);
            }

            return {
                authenticated,
                nodeId,
                accountIndex,
                compromisedAccounts
            };
        }
    };

    console.info("[Hacker2000 QA] Test mode enabled. Temporary credentials:", H2K_TEST_ACCOUNTS);
}

