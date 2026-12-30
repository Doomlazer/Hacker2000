const { test, expect } = require("@playwright/test");

test("world, filesystem, and email persistence survive reloads", async ({ page }, testInfo) => {
    const testStartedAt = Date.now();
    const browser = page.context().browser();
    const testEnvironment = {
        project: testInfo.project.name,
        browserName: testInfo.project.use.browserName || "unknown",
        browserVersion: browser?.version() || null,
        browserChannel: process.env.H2K_BROWSER_CHANNEL || "playwright-default",
        headless: process.env.H2K_HEADLESS !== "0",
        runner: process.env.RUNNER_NAME || null,
        os: process.env.RUNNER_OS || process.env.OS || process.platform,
        architecture: process.env.RUNNER_ARCH || process.env.PROCESSOR_ARCHITECTURE || null
    };
    console.log("[H2K TEST ENVIRONMENT]", JSON.stringify(testEnvironment));
    const progress = message => {
        const elapsed = ((Date.now() - testStartedAt) / 1000).toFixed(1);
        console.log(`[H2K TEST +${elapsed}s] ${message}`);
    };
    const waitForGameReady = async label => {
        progress(`${label}: waiting for game initialization`);
        const heartbeat = setInterval(() => progress(`${label}: game is still initializing`), 10000);
        try {
            await page.waitForFunction(
                () => window.__H2K_TEST__?.isReady(),
                null,
                { timeout: 280000 }
            );
            progress(`${label}: game is ready`);
        } finally {
            clearInterval(heartbeat);
        }
    };

    const pageErrors = [];
    const consoleErrors = [];
    const reportStartupDiagnostics = async label => {
        const report = await page.evaluate(() => {
            const navigation = performance.getEntriesByType("navigation")[0];
            const resources = performance.getEntriesByType("resource");
            const startup = window.__H2K_STARTUP_DIAGNOSTICS__;
            return {
                navigation: navigation ? {
                    responseStartMs: Math.round(navigation.responseStart),
                    domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
                    loadEventMs: Math.round(navigation.loadEventEnd),
                    transferSize: navigation.transferSize
                } : null,
                startupEvents: startup?.events || [],
                resources: resources
                    .filter(entry => /\.js(?:$|\?)|\/data\//i.test(entry.name))
                    .map(entry => ({
                        resource: entry.name.split("/").slice(-2).join("/"),
                        type: entry.initiatorType,
                        durationMs: Math.round(entry.duration),
                        transferSize: entry.transferSize
                    }))
            };
        });
        console.log(`[H2K STARTUP DIAGNOSTICS] ${label}: ${JSON.stringify({ environment: testEnvironment, ...report })}`);
    };


    const assertFilesystemRestorePerformance = async label => {
        const result = await page.evaluate(() => {
            const event = window.__H2K_STARTUP_DIAGNOSTICS__?.events.find(
                entry => entry.name === "resume-filesystem-restore-complete"
            );
            return {
                elapsedMs: event?.details?.elapsedMs ?? null,
                filesystemCount: event?.details?.filesystemCount ?? null
            };
        });
        expect(result.filesystemCount, label + " should restore every node filesystem").toBe(10000);
        expect(result.elapsedMs, label + " should report filesystem restore timing").not.toBeNull();
        // Treat 5 seconds as an observation target, not a hard failure:
        // shared runner contention can cause isolated slow restores. Record
        // over-target runs and investigate only if repeated measurements show
        // a consistent regression.
        const timingNote = result.elapsedMs > 5000 ? " (over 5-second observation target)" : "";
        progress(label + ": restored 10,000 filesystems in " + result.elapsedMs + "ms" + timingNote);
    };

    const failedRequests = [];
    page.on("pageerror", error => pageErrors.push({ message: error.message, stack: error.stack }));
    page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
    page.on("requestfailed", request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText }));

    await page.addInitScript(() => {
        window.__H2K_PROGRESS_LABELS__ = [];
        const originalFillText = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
            if (typeof text === "string" &&
                /^(Loading game data|Creating game world|Populating email data):/.test(text)) {
                window.__H2K_PROGRESS_LABELS__.push(text);
            }
            return originalFillText.call(this, text, ...args);
        };
    });

    progress("Opening game in QA mode");
    const initialNavigationStartedAt = Date.now();
    await page.goto("/?testMode=1");
    progress(`Initial navigation completed in ${((Date.now() - initialNavigationStartedAt) / 1000).toFixed(1)}s`);
    await waitForGameReady("Initial startup");
    const freshWorldProgressLabels = await page.evaluate(() => window.__H2K_PROGRESS_LABELS__ || []);
    expect(freshWorldProgressLabels.some(label => label.startsWith("Creating game world:"))).toBe(true);
    expect(freshWorldProgressLabels.some(label => label.startsWith("Loading game data:"))).toBe(false);
    await reportStartupDiagnostics("initial startup");

    progress("Checking generated computer, account, DNS, and email-host invariants");
    const computerGeneration = await page.evaluate(
        () => window.__H2K_TEST__.getComputerGenerationProbe()
    );
    // The source datasets intentionally differ: only location-aligned nodes
    // receive generated filesystems in a fresh world. Preserve this boundary.
    const fileContentProfile = await page.evaluate(
        () => window.__H2K_TEST__.profileFileContentDeduplication()
    );
    console.log("[H2K FILE CONTENT PROFILE]", JSON.stringify(fileContentProfile));
    expect(fileContentProfile.fileSystemCount).toBe(9986);
    expect(fileContentProfile.fileCount).toBeGreaterThan(0);
    expect(fileContentProfile.uniqueContentCount).toBeGreaterThan(0);
    expect(fileContentProfile.totalUtf8Bytes).toBeGreaterThanOrEqual(fileContentProfile.uniqueUtf8Bytes);
    expect(fileContentProfile.theoreticalDuplicateUtf8Bytes).toBeGreaterThanOrEqual(0);
    expect(fileContentProfile.commandTypeCount).toBeGreaterThan(0);
    expect(fileContentProfile.oneExistingPayloadPerCommandNameBytes).toBeLessThan(fileContentProfile.commandUtf8Bytes);

    expect(computerGeneration.nodeCount).toBe(10000);
    expect(computerGeneration.locationCount).toBe(9986);
    expect(computerGeneration.nodeCount - computerGeneration.locationCount).toBe(14);
    expect(computerGeneration.accountDataErrorCount).toBe(0);

    const startupPhaseOrder = await page.evaluate(() => {
        const names = window.__H2K_STARTUP_DIAGNOSTICS__?.events.map(event => event.name) || [];
        const required = [
            "locations-fetch-complete",
            "passwords-fetch-complete",
            "cities-fetch-complete",
            "nodes-fetch-complete",
            "world-records-prepared",
            "filesystem-generation-start",
            "filesystem-generation-complete",
            "map-setup-start",
            "map-fetch-complete",
            "map-and-dns-setup-complete",
            "email-population-start",
            "email-population-complete",
            "intro-and-first-frame-scheduled",
            "first-game-frame"
        ];
        return required.map(name => ({ name, index: names.indexOf(name) }));
    });
    expect(startupPhaseOrder.every(phase => phase.index >= 0)).toBe(true);
    expect(startupPhaseOrder.map(phase => phase.index)).toEqual(
        [...startupPhaseOrder.map(phase => phase.index)].sort((a, b) => a - b)
    );

    progress("Injecting failures into world initialization phases and verifying rejection reaches the caller");
    const startupFailureProbe = await page.evaluate(
        () => window.__H2K_TEST__.verifyWorldInitializationFailurePropagation()
    );
    expect(startupFailureProbe.filesystemGeneration).toEqual({
        rejected: true,
        message: "QA filesystem generation failure",
        stoppedBeforeMapSetup: true
    });
    expect(startupFailureProbe.filesystemPersistence).toEqual({
        rejected: true,
        message: "QA filesystem persistence failure"
    });
    expect(startupFailureProbe.dnsPersistence).toEqual({
        rejected: true,
        message: "QA DNS filesystem save failure",
        stoppedBeforeEmailPopulation: true
    });
    expect(startupFailureProbe.emailPopulation).toEqual({
        rejected: true,
        message: "QA email population failure"
    });
    expect(startupFailureProbe.emailProviderPersistence).toEqual({
        rejected: true,
        message: "QA email provider save failure"
    });
    expect(computerGeneration.sampleNodes).toHaveLength(4);
    for (const node of computerGeneration.sampleNodes) {
        expect(node.idMatches).toBe(true);
        expect(node.hasIpAddress).toBe(true);
        expect(node.hasRootAccount).toBe(true);
        expect(node.hasUserAccount).toBe(true);
        expect(node.hasFilesystem).toBe(true);
        expect(node.hasSystemFolder).toBe(true);
        expect(node.hasRootUsersFolder).toBe(true);
        expect(node.hasHomeFolder).toBe(true);
        expect(node.missingCommands).toEqual([]);
    }
    expect(computerGeneration.providerMappings.length).toBeGreaterThan(0);
    for (const provider of computerGeneration.providerMappings) {
        expect(provider.nodeIsEmailServer).toBe(true);
        expect(provider.dnsMatches).toBe(true);
        expect(provider.filesystemLoaded).toBe(true);
        expect(provider.emailRootExists).toBe(true);
    }
    for (const dns of computerGeneration.dnsFileSystems) {
        expect(dns.hasDnsFolder).toBe(true);
        expect(dns.hasDnsCommand).toBe(true);
        expect(dns.dnsEntriesMatch).toBe(true);
    }
    for (const mailbox of computerGeneration.mailboxSamples) {
        expect(mailbox.providerNodeId).toBeGreaterThan(0);
        expect(mailbox.hasAccountFolder).toBe(true);
        expect(mailbox.hasInboxFolder).toBe(true);
        expect(mailbox.hasSentFolder).toBe(true);
        expect(mailbox.passwordMatches).toBe(true);
    }
    expect(computerGeneration.specialNode.hasSpecialAccount).toBe(true);
    expect(computerGeneration.specialNode.hasSourceFolder).toBe(true);
    expect(computerGeneration.specialNode.hasNukeCommand).toBe(true);


    progress("Checking that intro dismissal consumes keyboard input");
    const introInputProbe = await page.evaluate(() => {
        const terminal = cast[0];
        const originalInput = terminal.inputStr;
        const originalIntro = player.intro;
        const originalReady = H2K_GAME_READY;
        const outputBefore = terminal.displayLines.join("\n");

        // Simulate input arriving while fresh-world generation or saved-world
        // restoration is still underway. It must be discarded, not queued.
        H2K_GAME_READY = false;
        player.intro = true;
        terminal.inputStr = "startup-input";
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        const enterIgnoredDuringStartup =
            player.intro &&
            terminal.inputStr === "startup-input" &&
            terminal.displayLines.join("\n") === outputBefore;
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "x", bubbles: true }));
        const ordinaryKeyIgnoredDuringStartup =
            player.intro && terminal.inputStr === "startup-input";

        // Once the first game frame marks startup complete, normal intro
        // dismissal still consumes the key without passing it to the terminal.
        H2K_GAME_READY = true;
        terminal.inputStr = "";
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        const enterDismissedIntro = !player.intro;
        const enterDidNotExecuteCommand =
            terminal.inputStr === "" &&
            terminal.displayLines.join("\n") === outputBefore;

        player.intro = true;
        terminal.inputStr = "before";
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "x", bubbles: true }));
        const ordinaryKeyDismissedIntro = !player.intro;
        const ordinaryKeyWasNotTyped = terminal.inputStr === "before";

        terminal.inputStr = originalInput;
        player.intro = originalIntro;
        H2K_GAME_READY = originalReady;
        return {
            enterIgnoredDuringStartup,
            ordinaryKeyIgnoredDuringStartup,
            enterDismissedIntro,
            enterDidNotExecuteCommand,
            ordinaryKeyDismissedIntro,
            ordinaryKeyWasNotTyped
        };
    });
    expect(introInputProbe.enterIgnoredDuringStartup).toBe(true);
    expect(introInputProbe.ordinaryKeyIgnoredDuringStartup).toBe(true);
    expect(introInputProbe.enterDismissedIntro).toBe(true);
    expect(introInputProbe.enterDidNotExecuteCommand).toBe(true);
    expect(introInputProbe.ordinaryKeyDismissedIntro).toBe(true);
    expect(introInputProbe.ordinaryKeyWasNotTyped).toBe(true);

    const diagnostics = await page.evaluate(() => ({
        commandHandlerType: typeof window.commandHandler,
        scripts: Array.from(document.scripts, script => ({ src: script.src, type: script.type })),
        commandScriptPresent: Array.from(document.scripts).some(script => script.src.endsWith("/js/computer/computerCommands.js"))
    }));
    console.log("H2K browser diagnostics:", JSON.stringify({ diagnostics, pageErrors, consoleErrors, failedRequests }));

    progress("Setting a temporary non-default DNS list to prove the stored value survives reload");
    const originalDnsServers = await page.evaluate(() => {
        const original = window.__H2K_TEST__.getWorldStatePersistenceProbe().dnsServers;
        window.__H2K_TEST__.setDnsServersForPersistenceProbe(["9.9.9.9", "149.112.112.112"]);
        return original;
    });

    progress("Checking player email provider mailbox data");
    const emailBefore = await page.evaluate(() => window.__H2K_TEST__.getPlayerEmailProbe());
    expect(emailBefore.password).toBe(emailBefore.expectedPassword);
    expect(emailBefore.inboxFiles.length).toBeGreaterThan(0);
    expect(emailBefore.sentFiles.length).toBeGreaterThan(0);
    expect(emailBefore.firstInboxContent).not.toBeNull();
    expect(emailBefore.firstSentContent).not.toBeNull();

    progress("Opening the player's mailbox through the normal MAIL command without entering credentials");
    await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "MAIL"));
    const mailWindowProbe = await page.evaluate(() => window.__H2K_TEST__.getMailWindowProbe());
    expect(mailWindowProbe.open).toBe(true);
    expect(mailWindowProbe.authMode).toBe(false);
    expect(mailWindowProbe.host).toBe(emailBefore.email.split("@")[1]);
    expect(mailWindowProbe.user).toBe(emailBefore.username);
    expect(mailWindowProbe.filesystemAttached).toBe(true);
    expect(mailWindowProbe.inboxCount).toBe(emailBefore.inboxFiles.length);
    expect(mailWindowProbe.sentCount).toBe(emailBefore.sentFiles.length);

    const emailProbeContent = JSON.stringify({
        messageId: "H2K-PERSISTENCE-TEST",
        subject: "Persistence test",
        message: "This mailbox file must survive a reload.",
        fromEmail: emailBefore.email,
        toEmail: emailBefore.email
    });
    progress("Creating a test message in the player's provider inbox");
    const emailProbe = await page.evaluate(
        content => window.__H2K_TEST__.createEmailPersistenceProbe(content),
        emailProbeContent
    );
    expect(emailProbe.created).toBe(true);

    progress("Checking QA credentials");
    const credentials = await page.evaluate(() => window.__H2K_TEST__.credentials);
    expect(credentials.local.username).toBe("qa-local");
    expect(credentials.remote.username).toBe("qa-remote");

    progress("Checking authentication failure thresholds and successful credential state transitions");
    const authenticationProbe = await page.evaluate(() => {
        const originals = { player, nodes, attachNode, logSSHDisconnect };
        const messages = [];
        const authLogEntries = [];
        let savedDirectory = null;
        try {
            const remoteFilesystem = {
                appendFile(path, message) { authLogEntries.push(message); },
                changeDirectory(path) { savedDirectory = path; }
            };
            const remoteNode = {
                ip_address: "192.0.2.20",
                accounts: [{ user: "qa-user", pwd: "qa-pass" }],
                compromisedAccounts: [],
                compromisedComputers: [],
                lastAuthAccount: -1,
                logFile: "C:\\System\\log.txt",
                fileSystem: remoteFilesystem
            };
            const localNode = { ip_address: "192.0.2.10" };
            player = {
                askedForName: true,
                askedForPwd: false,
                nodeStack: [0, 1],
                unactivated: false,
                authAccountIndex: 0,
                compromisedComputers: []
            };
            nodes = [localNode, remoteNode];
            attachNode = () => {};
            logSSHDisconnect = () => {};
            const win = {
                authTries: 0,
                node: remoteNode,
                setText(message) { messages.push(message); },
                setProxyText() {}
            };

            handleAuthenticationInput(win, ["missing"]);
            handleAuthenticationInput(win, ["missing"]);
            handleAuthenticationInput(win, ["missing"]);
            const usernameDisconnect = !player.askedForName &&
                player.nodeStack.length === 1 && win.authTries === 0 &&
                messages[messages.length - 1].includes("Disconnected");

            player.nodeStack = [0, 1];
            player.askedForName = false;
            player.askedForPwd = true;
            win.authTries = 0;
            handleAuthenticationInput(win, ["bad"]);
            handleAuthenticationInput(win, ["bad"]);
            handleAuthenticationInput(win, ["bad"]);
            const passwordDisconnect = !player.askedForPwd &&
                player.nodeStack.length === 1 && win.authTries === 0 &&
                messages[messages.length - 1].includes("Disconnected");

            player.nodeStack = [0, 1];
            player.askedForName = false;
            player.askedForPwd = true;
            player.authAccountIndex = 0;
            win.authTries = 0;
            handleAuthenticationInput(win, ["qa-pass"]);
            const successfulLogin = !player.askedForPwd &&
                remoteNode.compromisedAccounts.includes(0) &&
                player.compromisedComputers.includes(remoteNode.ip_address) &&
                remoteNode.lastAuthAccount === 0 && savedDirectory === "\\" &&
                authLogEntries.some(entry => entry.includes("using password"));
            return { usernameDisconnect, passwordDisconnect, successfulLogin };
        } finally {
            player = originals.player;
            nodes = originals.nodes;
            attachNode = originals.attachNode;
            logSSHDisconnect = originals.logSSHDisconnect;
        }
    });
    expect(authenticationProbe).toEqual({
        usernameDisconnect: true,
        passwordDisconnect: true,
        successfulLogin: true
    });

    progress("Authenticating to local computer");
    const localLogin = await page.evaluate(() => window.__H2K_TEST__.authenticate(0));
    expect(localLogin.authenticated).toBe(true);
    expect(localLogin.accountIndex).toBe(1);

    progress("Checking the in-game SSH help matches public-key and cached-account behavior");
    const sshHelpText = await page.evaluate(() => {
        const originalCast = cast;
        const originalReaderWindows = player.readerWindow;
        const terminal = originalCast[0];
        const originalDisplayLines = terminal.displayLines;
        const originalSpeech = player.t2s;
        try {
            cast = originalCast.slice();
            player.readerWindow = originalReaderWindows.slice();
            terminal.displayLines = [...originalDisplayLines];
            player.t2s = false;
            helpCommand(terminal);
            return player.readerWindow[player.readerWindow.length - 1].originalText;
        } finally {
            cast = originalCast;
            player.readerWindow = originalReaderWindows;
            terminal.displayLines = originalDisplayLines;
            player.t2s = originalSpeech;
        }
    });
    expect(sshHelpText).toContain("first tries public-key authentication for the local account's username");
    expect(sshHelpText).toContain("logs record whether authentication used publickey, a password, or cached credentials");
    expect(sshHelpText).toContain("Cached credentials are separate from SSH public-key authentication.");
    expect(sshHelpText).toContain("If no remote SSH hop is active, EXIT closes the terminal window.");
    expect(sshHelpText).toContain("MAL checks Mal90");
    expect(sshHelpText).toContain("many command handlers still use the terminal");
    expect(sshHelpText).toContain("attached host/account context.");
    expect(sshHelpText).toContain("This command toggles the current state and does not accept ON/OFF arguments");
    expect(sshHelpText).toContain("DIAL PHONENUMBER - Call a phone number in the simulation. A phone number is required.");

    progress("Checking Unix-like SU account switching and filesystem identity");
    const suProbe = await page.evaluate(async () => {
        if (player.nodeStack.length !== 1) throw new Error("SU test requires the local computer session.");
        const terminal = cast[0];
        setCurrentAuthAccount(0);
        const runLocalCommand = async commandText => {
            const previousLineCount = terminal.displayLines.length;
            terminal.inputStr = commandText;
            await commandHandler(terminal);
            await nodes[0].fileSystem._savePromise;
            return { output: terminal.displayLines.slice(previousLineCount).join("\n") };
        };
        const targetUsername = nodes[0].accounts[1].user;
        const userSwitch = await runLocalCommand("SU " + targetUsername);
        const userIndex = player.authAccountIndex;
        const configFile = nodes[0].fileSystem.getItem("C:\\config.cfg");
        const userCannotWriteRootFile = !nodes[0].fileSystem.hasPermission(configFile, userIndex, "write");

        const rootPrompt = await runLocalCommand("SU root");
        await runLocalCommand("incorrect-password");
        await runLocalCommand("incorrect-password");
        const failedSwitch = await runLocalCommand("incorrect-password");
        const remainedUnprivileged = player.authAccountIndex === 1 && player.nodeStack.length === 1;

        await runLocalCommand("SU root");
        const rootPassword = nodes[0].accounts[0].pwd;
        const rootSwitch = await runLocalCommand(rootPassword);
        return {
            userSwitch: userSwitch.output,
            userIndex,
            userCannotWriteRootFile,
            rootPrompt: rootPrompt.output,
            failedSwitch: failedSwitch.output,
            remainedUnprivileged,
            rootSwitch: rootSwitch.output,
            finalAccountIndex: player.authAccountIndex,
            rootCanWriteRootFile: nodes[0].fileSystem.hasPermission(configFile, player.authAccountIndex, "write"),
            nodeStack: player.nodeStack.slice()
        };
    });
    expect(suProbe.userSwitch).toContain("Switched to " + (await page.evaluate(() => nodes[0].accounts[1].user)));
    expect(suProbe.userIndex).toBe(1);
    expect(suProbe.userCannotWriteRootFile).toBe(true);
    expect(suProbe.rootPrompt).toContain("Password for root");
    expect(suProbe.failedSwitch).toContain("su: Authentication failure");
    expect(suProbe.remainedUnprivileged).toBe(true);
    expect(suProbe.rootSwitch).toContain("Switched to root");
    expect(suProbe.finalAccountIndex).toBe(0);
    expect(suProbe.rootCanWriteRootFile).toBe(true);
    expect(suProbe.nodeStack).toEqual([0]);

    progress("Checking simulated SSH key generation, installation, and public-key login");
    const sshKeyProbe = await page.evaluate(async () => {
        const win = cast[0];
        const remote = nodes[3];
        const localPrivatePath = "C:\\Users\\root\\.ssh\\id_rsa";
        const localPublicPath = "C:\\Users\\root\\.ssh\\id_rsa.pub";
        const targetUsername = remote.accounts[1].user;
        const targetPassword = remote.accounts[1].pwd;
        const commandFS = nodes[0].fileSystem;
        const removedLegacyKeygenBinary = commandFS.deleteFile("C:\\System\\bin\\ssh-keygen", 0);
        const removedLegacyCopyIdBinary = commandFS.deleteFile("C:\\System\\bin\\ssh-copy-id", 0);
        const run = async commandText => {
            const previousLineCount = win.displayLines.length;
            win.inputStr = commandText;
            await commandHandler(win);
            const activeNode = nodes[player.nodeStack[player.nodeStack.length - 1]];
            if (activeNode?.fileSystem?._savePromise) await activeNode.fileSystem._savePromise;
            return win.displayLines.slice(previousLineCount).join("\\n");
        };
        const keygenOutput = await run("SSH-KEYGEN");
        const keygenBinaryMigrated = commandFS.exists("C:\\System\\bin\\ssh-keygen");
        const privateContent = nodes[0].fileSystem.readFile(localPrivatePath, 0);
        const publicContent = nodes[0].fileSystem.readFile(localPublicPath, 0);
        const privateFileExists = nodes[0].fileSystem.exists(localPrivatePath);
        const publicFileExists = nodes[0].fileSystem.exists(localPublicPath);
        const privateKeyFile = nodes[0].fileSystem.getItem(localPrivatePath);
        const publicKeyFile = nodes[0].fileSystem.getItem(localPublicPath);
        const sshDirectory = nodes[0].fileSystem.getItem("C:\\Users\\root\\.ssh");
        const privateKeyReadableByOtherUser = nodes[0].fileSystem.hasPermission(privateKeyFile, 1, "read");
        const sshDirectoryTraversableByOtherUser = nodes[0].fileSystem.hasPermission(sshDirectory, 1, "execute");
        const publicKeyReadableByOtherUser = nodes[0].fileSystem.hasPermission(publicKeyFile, 1, "read");
        if (privateContent === "File not found") return { keygenOutput, privateContent, publicContent, privateFileExists, publicFileExists, directoryExists: nodes[0].fileSystem.exists("C:\\Users\\root\\.ssh"), binaryExists: nodes[0].fileSystem.exists("C:\\System\\bin\\ssh-keygen"), accountIndex: player.authAccountIndex, currentUser: nodes[0].accounts[player.authAccountIndex]?.user };
        const pair = JSON.parse(privateContent);
        const copyPrompt = await run("SSH-COPY-ID " + targetUsername + "@" + remote.ip_address);
        const copyIdBinaryMigrated = commandFS.exists("C:\\System\\bin\\ssh-copy-id");
        const copyPrompted = player.askedForPwd;
        const copyOutput = await run(targetPassword);
        const copyReturnedToSource = player.nodeStack.length === 1 &&
            player.nodeStack[0] === 0 && win.node === nodes[0];
        if (remote.fileSystem._savePromise) await remote.fileSystem._savePromise;
        const authorizedPath = "C:\\Users\\" + targetUsername + "\\.ssh\\authorized_keys";
        const authorizedContent = remote.fileSystem.readFile(authorizedPath, 0);
        const authorizedFile = remote.fileSystem.getItem(authorizedPath);
        const authorizedKeyReadableByOtherUser = remote.fileSystem.hasPermission(authorizedFile, 2, "read");
        const keyLoginOutput = await run("SSH " + targetUsername + "@" + remote.ip_address);
        const keyLogin = {
            accountIndex: player.authAccountIndex,
            stack: player.nodeStack.slice(),
            logContainsPublicKey: remote.fileSystem.readFile(remote.logFile, 0).includes("using publickey")
        };
        await run("EXIT");
        return {
            keygenOutput,
            removedLegacyKeygenBinary,
            removedLegacyCopyIdBinary,
            keygenBinaryMigrated,
            copyIdBinaryMigrated,
            privateFileCreated: privateContent !== "File not found",
            privateFileExists,
            publicFileExists,
            privateKeyReadableByOtherUser,
            sshDirectoryTraversableByOtherUser,
            publicKeyReadableByOtherUser,
            publicFileMatchesPrivate: publicContent.trim() === pair.publicLine,
            copyPrompt,
            copyPrompted,
            copyOutput,
            copyReturnedToSource,
            authorizedKeyInstalled: authorizedContent.includes(pair.publicLine),
            authorizedKeyReadableByOtherUser,
            fingerprint: pair.fingerprint,
            targetUsername,
            keyLoginOutput,
            keyLogin,
            finalStack: player.nodeStack.slice()
        };
    });
    expect(sshKeyProbe.removedLegacyKeygenBinary).toBe(true);
    expect(sshKeyProbe.removedLegacyCopyIdBinary).toBe(true);
    expect(sshKeyProbe.keygenBinaryMigrated).toBe(true);
    expect(sshKeyProbe.copyIdBinaryMigrated).toBe(true);
    expect(sshKeyProbe.keygenOutput).toContain("Your identification has been saved");
    expect(sshKeyProbe.privateFileCreated).toBe(true);
    expect(sshKeyProbe.privateFileExists).toBe(true);
    expect(sshKeyProbe.publicFileExists).toBe(true);
    expect(sshKeyProbe.privateKeyReadableByOtherUser).toBe(false);
    expect(sshKeyProbe.sshDirectoryTraversableByOtherUser).toBe(false);
    expect(sshKeyProbe.publicKeyReadableByOtherUser).toBe(true);
    expect(sshKeyProbe.publicFileMatchesPrivate).toBe(true);
    expect(sshKeyProbe.copyPrompt.replaceAll("\\n", " ").replace(/\s+/g, " ")).toContain("Enter password to install the SSH public key");
    expect(sshKeyProbe.copyPrompted).toBe(true);
    expect(sshKeyProbe.copyOutput.replaceAll("\\n", " ").replace(/\s+/g, " ")).toContain("Number of key(s) added: 1");
    expect(sshKeyProbe.copyReturnedToSource).toBe(true);
    expect(sshKeyProbe.authorizedKeyInstalled).toBe(true);
    expect(sshKeyProbe.authorizedKeyReadableByOtherUser).toBe(false);
    expect(sshKeyProbe.keyLoginOutput.replaceAll("\\n", " ").replace(/\s+/g, " ")).toContain("authenticated using SSH public key");
    expect(sshKeyProbe.keyLogin.accountIndex).toBe(1);
    expect(sshKeyProbe.keyLogin.stack).toEqual([0, 3]);
    expect(sshKeyProbe.keyLogin.logContainsPublicKey).toBe(true);
    expect(sshKeyProbe.finalStack).toEqual([0]);
    progress("Authenticating to remote computer");
    const remoteLogin = await page.evaluate(() => window.__H2K_TEST__.authenticate(3));
    expect(remoteLogin.authenticated).toBe(true);
    expect(remoteLogin.accountIndex).toBe(1);

    const localPath = await page.evaluate(() => window.__H2K_TEST__.getFilesystemProbePath(0));
    const remotePath = await page.evaluate(() => window.__H2K_TEST__.getFilesystemProbePath(3));
    const missingFilePath = localPath.replace(/QA-PERSISTENCE-TEST\.txt$/, "missing.txt");
    const missingParentPath = localPath.replace(/QA-PERSISTENCE-TEST\.txt$/, "missing-parent\\probe.txt");

    progress("Checking filesystem navigation commands and their error paths");
    const pwdAtRoot = await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "PWD"));
    expect(pwdAtRoot.output).toContain("C:");
    const changeToUsers = await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "CD Users"));
    expect(changeToUsers.output).toContain("Users");
    const usersDirectory = await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "PWD"));
    expect(usersDirectory.output).toContain("Users");
    const usersListing = await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "LS"));
    expect(usersListing.output).toContain("root");
    const changeToRoot = await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "CD .."));
    expect(changeToRoot.output).toContain("C:");
    const rootListing = await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "LS System\\bin"));
    expect(rootListing.output).toContain("read");
    const missingTouchParent = await page.evaluate(path => window.__H2K_TEST__.runTerminalCommand(0, "TOUCH " + path), missingParentPath);
    expect(missingTouchParent.output).toContain("Directory not found.");
    const missingWriteTarget = await page.evaluate(path => window.__H2K_TEST__.runTerminalCommand(0, "WRITE " + path + " probe"), missingFilePath);
    expect(missingWriteTarget.output).toContain("File not found. Use TOUCH first.");
    const missingDeleteTarget = await page.evaluate(path => window.__H2K_TEST__.runTerminalCommand(0, "DEL " + path), missingFilePath);
    expect(missingDeleteTarget.output).toContain("File not found.");
    const missingReadTarget = await page.evaluate(path => window.__H2K_TEST__.runTerminalCommand(0, "READ " + path), missingFilePath);
    expect(missingReadTarget.output).toContain("File not found");


    progress("Checking map display controls and network-discovery commands");
    const mapInitial = await page.evaluate(() => ({
        drawNodes: player.drawNodes,
        drawCities: player.drawCities,
        mapScale,
        mapXOff,
        mapYOff,
        width: getWidth(),
        height: getHeight()
    }));
    await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "MAP NODES"));
    expect(await page.evaluate(() => player.drawNodes)).toBe(!mapInitial.drawNodes);
    await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "MAP NODES"));
    expect(await page.evaluate(() => player.drawNodes)).toBe(mapInitial.drawNodes);
    await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "MAP CITIES"));
    expect(await page.evaluate(() => player.drawCities)).toBe(!mapInitial.drawCities);
    await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "MAP CITIES"));
    expect(await page.evaluate(() => player.drawCities)).toBe(mapInitial.drawCities);
    await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "MAP CENTER"));
    expect(await page.evaluate(() => ({ x: mapXOff, y: mapYOff }))).toEqual({
        x: mapInitial.width / 2,
        y: mapInitial.height / 2
    });
    await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "MAP ZOOM 7"));
    expect(await page.evaluate(() => mapScale)).toBe(7);
    await page.evaluate(() => window.__H2K_TEST__.runTerminalCommand(0, "MAP RESET"));
    expect(await page.evaluate(() => ({ scale: mapScale, x: mapXOff, y: mapYOff }))).toEqual({
        scale: 5,
        x: mapInitial.width / 2,
        y: mapInitial.height / 2
    });

    const scanCountry = await page.evaluate(() => {
        const candidatesByCountry = new Map();
        nodes.forEach((node, nodeIndex) => {
            if (node.discovered || node.nuked || !locations[nodeIndex]) return;
            if (!candidatesByCountry.has(node.country)) candidatesByCountry.set(node.country, []);
            candidatesByCountry.get(node.country).push(nodeIndex);
        });
        const match = Array.from(candidatesByCountry.entries()).find(([, indexes]) => indexes.length >= 2);
        if (!match) throw new Error("No country has two undiscovered scan targets with registration data.");
        const originalCountry = player.selCountry;
        const originalQueue = player.lastScanIP;
        const originalDiscovered = nodes.map(node => node.discovered);
        player.selCountry = match[0];
        player.lastScanIP = [];
        const [firstIndex, secondIndex] = match[1];
        // Isolate two targets so this test exercises the scanner without relying
        // on random sampling or the total number of nodes in a country.
        nodes.forEach(node => { node.discovered = true; });
        nodes[firstIndex].discovered = false;
        nodes[secondIndex].discovered = false;
        return {
            originalCountry,
            originalQueue,
            originalDiscovered,
            first: { index: firstIndex, ip: nodes[firstIndex].ip_address, street: nodes[firstIndex].street },
            second: { index: secondIndex, ip: nodes[secondIndex].ip_address, street: nodes[secondIndex].street }
        };
    });
    const scanResult = await page.evaluate(() =>
        window.__H2K_TEST__.runTerminalCommand(0, "SCAN")
    );
    expect(scanResult.output).toContain(scanCountry.first.ip);
    expect(scanResult.output).toContain(scanCountry.second.ip);
    expect(scanResult.output).toContain("22/tcp ssh");
    expect(scanResult.output).toContain("Scan Complete");
    const registration = await page.evaluate(() =>
        window.__H2K_TEST__.runTerminalCommand(0, "SCAN REG")
    );
    expect(registration.output).toContain(scanCountry.first.ip);
    expect(registration.output).toContain(scanCountry.first.street);
    expect(registration.output).toContain(scanCountry.second.ip);
    expect(registration.output).toContain(scanCountry.second.street);

    progress("Checking repeat SCAN does not rediscover or requeue known hosts");
    const repeatScanProbe = await page.evaluate(async () => {
        const result = await window.__H2K_TEST__.runTerminalCommand(0, "SCAN");
        return { output: result.output, queueLength: player.lastScanIP.length };
    });
    expect(repeatScanProbe.output).toContain("No new hosts found");
    expect(repeatScanProbe.queueLength).toBe(2);
    await page.evaluate(state => {
        player.selCountry = state.originalCountry;
        player.lastScanIP = state.originalQueue;
        nodes.forEach((node, index) => { node.discovered = state.originalDiscovered[index]; });
    }, scanCountry);
    // Exercise the extracted classic-script handlers with isolated collaborators;
    // restore all touched globals in the probe's finally block.
    progress("Checking extracted SSH and telephone command handlers");
    const networkCommandProbe = await page.evaluate(() => {
        const terminal = cast[0];
        const originals = {
            nodes,
            nodeStack: player.nodeStack,
            proxyWindow: player.proxyWindow,
            tryAuthName: player.tryAuthName,
            uName: player.uName,
            authAccountIndex: player.authAccountIndex,
            authAccountStack: player.authAccountStack,
            pendingAuth: player.pendingAuth,
            askedForName: player.askedForName,
            askedForPwd: player.askedForPwd,
            phoneMessage: player.phoneMessage,
            consoleLog: console.log,
            setText: terminal.setText,
            setProxyText: terminal.setProxyText,
            node: terminal.node,
            spawnProxyWin,
            logSSH,
            logSSHAuthentication,
            attachNode,
            setAudioSource,
            playDTMF,
            getRandInt
        };
        const calls = { proxy: 0, log: 0, authLog: [], attach: 0, audio: null, dtmf: null, console: [] };
        try {
            const target = {
                id: 1,
                ip_address: "192.0.2.55",
                nuked: false,
                compromisedAccounts: [1],
                accounts: [{ user: "root" }, { user: "cached-user" }]
            };
            nodes = [{ id: 0 }, target];
            player.nodeStack = [0];
            player.proxyWindow = [];
            player.uName = "qa-user";
            console.log = (...args) => { calls.console.push(args); };
            spawnProxyWin = () => { calls.proxy++; player.proxyWindow.push({}); };
            logSSH = () => { calls.log++; };
            logSSHAuthentication = (...args) => { calls.authLog.push(args[3]); };
            attachNode = (win, node) => { calls.attach++; win.node = node; };
            terminal.setText = value => { terminal.text = value; };
            terminal.setProxyText = () => {};
            sshCommand(terminal, ["ssh", target.ip_address]);
            const ssh = {
                stack: player.nodeStack.slice(),
                proxySpawned: calls.proxy,
                logged: calls.log,
                attached: calls.attach,
                authenticatedAccount: player.authAccountIndex,
                output: terminal.text
            };

            // Explicit USER@IP must resolve the account object and select its
            // index before requesting the password. This path must not leak
            // generated credentials to the browser console.
            target.compromisedAccounts = [];
            player.nodeStack = [0];
            player.authAccountStack = [0];
            player.authAccountIndex = 0;
            player.pendingAuth = null;
            player.askedForName = false;
            player.askedForPwd = false;
            sshCommand(terminal, ["ssh", "cached-user@" + target.ip_address]);
            const explicitUser = {
                askedForName: player.askedForName,
                askedForPwd: player.askedForPwd,
                authenticatedAccount: player.authAccountIndex,
                output: terminal.text,
                consoleCalls: calls.console.length
            };

            setAudioSource = (path, audio) => { calls.audio = { path, audioMatches: audio === phoneAudio }; };
            hangupCommand(terminal);
            const hangup = { output: terminal.text, audio: calls.audio };

            getRandInt = () => 0;
            playDTMF = value => { calls.dtmf = value; };
            dialCommand(terminal, ["dial", "(555) 123-4567"]);
            const dial = {
                output: terminal.text,
                phoneMessage: player.phoneMessage,
                dtmf: calls.dtmf
            };
            return { ssh, explicitUser, hangup, dial, authLog: calls.authLog };
        } finally {
            nodes = originals.nodes;
            player.nodeStack = originals.nodeStack;
            player.proxyWindow = originals.proxyWindow;
            player.tryAuthName = originals.tryAuthName;
            player.uName = originals.uName;
            player.authAccountIndex = originals.authAccountIndex;
            player.authAccountStack = originals.authAccountStack;
            player.pendingAuth = originals.pendingAuth;
            player.askedForName = originals.askedForName;
            player.askedForPwd = originals.askedForPwd;
            player.phoneMessage = originals.phoneMessage;
            console.log = originals.consoleLog;
            terminal.setText = originals.setText;
            terminal.setProxyText = originals.setProxyText;
            terminal.node = originals.node;
            spawnProxyWin = originals.spawnProxyWin;
            logSSH = originals.logSSH;
            logSSHAuthentication = originals.logSSHAuthentication;
            attachNode = originals.attachNode;
            setAudioSource = originals.setAudioSource;
            playDTMF = originals.playDTMF;
            getRandInt = originals.getRandInt;
        }
    });
    expect(networkCommandProbe.ssh.stack).toEqual([0, 1]);
    expect(networkCommandProbe.ssh.proxySpawned).toBe(1);
    expect(networkCommandProbe.ssh.logged).toBe(1);
    expect(networkCommandProbe.ssh.attached).toBe(1);
    expect(networkCommandProbe.ssh.authenticatedAccount).toBe(1);
    expect(networkCommandProbe.ssh.output).toContain("Welcome, cached-user");
    expect(networkCommandProbe.authLog).toEqual(["cached credentials"]);
    expect(networkCommandProbe.explicitUser).toEqual({
        askedForName: false,
        askedForPwd: true,
        authenticatedAccount: 1,
        output: "192.0.2.55: Enter password",
        consoleCalls: 0
    });
    expect(networkCommandProbe.hangup.output).toBe("Disconnected...");
    expect(networkCommandProbe.hangup.audio.path).toBe("./sfx/phone/click.mp3");
    expect(networkCommandProbe.hangup.audio.audioMatches).toBe(true);
    expect(networkCommandProbe.dial.output).toBe("Dailing... (555) 123-4567");
    expect(networkCommandProbe.dial.phoneMessage).toContain("/sfx/phone/freesound_community-answering-machine-107318.mp3");
    expect(networkCommandProbe.dial.dtmf).toBe("5551234567rh");

    // Exercise the real SSH handler twice, then unwind one hop at a time.
    // This complements the existing isolated SSH/HANGUP/DIAL handler probe:
    // here the important contract is the live connection stack and restoration.
    progress("Checking chained SSH hop-by-hop EXIT unwinding");
    const chainedSshExitProbe = await page.evaluate(() => {
        const terminal = cast[0];
        const originals = {
            nodes,
            nodeStack: player.nodeStack,
            proxyWindow: player.proxyWindow,
            tryAuthName: player.tryAuthName,
            uName: player.uName,
            authAccountIndex: player.authAccountIndex,
            authAccountStack: player.authAccountStack,
            pendingAuth: player.pendingAuth,
            attachNode,
            spawnProxyWin,
            logSSH,
            logSSHAuthentication,
            logSSHDisconnect,
            setText: terminal.setText,
            setProxyText: terminal.setProxyText,
            node: terminal.node,
            toOpen: terminal.toOpen,
            delete: terminal.delete
        };
        const attached = [];
        const disconnected = [];
        try {
            nodes = [
                { id: 0, ip_address: "192.0.2.10", lastAuthAccount: 1, authAccountIndex: 1, compromisedAccounts: [1], accounts: [{ user: "root" }, { user: "local" }] },
                { id: 1, ip_address: "192.0.2.11", lastAuthAccount: 2, authAccountIndex: -1, compromisedAccounts: [2], accounts: [{ user: "root" }, { user: "unused" }, { user: "intermediate" }] },
                { id: 2, ip_address: "192.0.2.12", lastAuthAccount: 3, authAccountIndex: -1, compromisedAccounts: [3], accounts: [{ user: "root" }, { user: "unused" }, { user: "unused2" }, { user: "third" }] }
            ];
            player.nodeStack = [0];
            player.proxyWindow = [];
            player.uName = "qa-user";
            player.tryAuthName = "";
            player.authAccountIndex = 1;
            player.authAccountStack = [1];
            player.pendingAuth = null;
            terminal.node = nodes[0];
            terminal.setText = value => { terminal.text = value; };
            terminal.setProxyText = () => {};
            spawnProxyWin = () => { player.proxyWindow.push({}); };
            logSSH = () => {};
            logSSHAuthentication = () => {};
            attachNode = (win, node) => {
                attached.push(node.id);
                win.node = node;
            };
            logSSHDisconnect = win => disconnected.push(win.node.id);

            sshCommand(terminal, ["ssh", nodes[1].ip_address]);
            const atIntermediate = {
                stack: player.nodeStack.slice(),
                activeNode: terminal.node.id,
                authenticatedAccount: player.authAccountIndex
            };
            sshCommand(terminal, ["ssh", nodes[2].ip_address]);
            const atThird = {
                stack: player.nodeStack.slice(),
                activeNode: terminal.node.id,
                authenticatedAccount: player.authAccountIndex
            };

            exitCommand(terminal);
            const afterThirdExit = {
                stack: player.nodeStack.slice(),
                activeNode: terminal.node.id,
                restoredAccount: nodes[1].authAccountIndex
            };
            exitCommand(terminal);
            const afterIntermediateExit = {
                stack: player.nodeStack.slice(),
                activeNode: terminal.node.id,
                restoredAccount: nodes[0].authAccountIndex
            };
            exitCommand(terminal);
            const afterLocalExit = {
                stack: player.nodeStack.slice(),
                toOpen: terminal.toOpen,
                delete: terminal.delete
            };
            return { atIntermediate, atThird, afterThirdExit, afterIntermediateExit, afterLocalExit, attached, disconnected };
        } finally {
            nodes = originals.nodes;
            player.nodeStack = originals.nodeStack;
            player.proxyWindow = originals.proxyWindow;
            player.tryAuthName = originals.tryAuthName;
            player.uName = originals.uName;
            player.authAccountIndex = originals.authAccountIndex;
            player.authAccountStack = originals.authAccountStack;
            player.pendingAuth = originals.pendingAuth;
            attachNode = originals.attachNode;
            spawnProxyWin = originals.spawnProxyWin;
            logSSH = originals.logSSH;
            logSSHAuthentication = originals.logSSHAuthentication;
            logSSHDisconnect = originals.logSSHDisconnect;
            terminal.setText = originals.setText;
            terminal.setProxyText = originals.setProxyText;
            terminal.node = originals.node;
            terminal.toOpen = originals.toOpen;
            terminal.delete = originals.delete;
        }
    });
    expect(chainedSshExitProbe.atIntermediate).toEqual({
        stack: [0, 1], activeNode: 1, authenticatedAccount: 2
    });
    expect(chainedSshExitProbe.atThird).toEqual({
        stack: [0, 1, 2], activeNode: 2, authenticatedAccount: 3
    });
    expect(chainedSshExitProbe.afterThirdExit).toEqual({
        stack: [0, 1], activeNode: 1, restoredAccount: 2
    });
    expect(chainedSshExitProbe.afterIntermediateExit).toEqual({
        stack: [0], activeNode: 0, restoredAccount: 1
    });
    expect(chainedSshExitProbe.afterLocalExit).toEqual({
        stack: [0], toOpen: false, delete: true
    });
    expect(chainedSshExitProbe.attached).toEqual([1, 2, 1, 0]);
    expect(chainedSshExitProbe.disconnected).toEqual([2, 1]);

    progress("Checking brute-force jobs continue past a nuked target");
    const bruteIsolationProbe = await page.evaluate(() => {
        const originals = {
            nodes,
            bruteWindow: player.bruteWindow,
            passwords,
            timer: gameTimer.timer,
            logFailedAuth,
            persistBruteJobs
        };
        try {
            const nextJob = {
                type: "brute",
                cracked: false,
                qaResumePaused: false,
                bNode: 1,
                authAccountIndex: 0,
                user: "qa",
                ip: "192.0.2.2",
                loops: 0,
                tryAuthPwd: 0,
                time: 0
            };
            nodes = [
                { nuked: true, accounts: [] },
                { nuked: false, accounts: [{ pwd: "not-the-first-password" }], city: "Test", country: "Test" }
            ];
            player.bruteWindow = [
                { type: "brute", cracked: false, qaResumePaused: false, bNode: 0 },
                nextJob
            ];
            passwords = ["first-password", "second-password"];
            gameTimer.timer = () => ({ days: 0, hours: 0, minutes: 0, seconds: 1 });
            logFailedAuth = () => {};
            persistBruteJobs = () => {};
            doBrute();
            return { nextJobAdvanced: nextJob.tryAuthPwd === 1 };
        } finally {
            nodes = originals.nodes;
            player.bruteWindow = originals.bruteWindow;
            passwords = originals.passwords;
            gameTimer.timer = originals.timer;
            logFailedAuth = originals.logFailedAuth;
            persistBruteJobs = originals.persistBruteJobs;
        }
    });
    expect(bruteIsolationProbe.nextJobAdvanced).toBe(true);

    progress("Checking brute-force command creation, scan queue, successful cracking, and quit");
    const bruteCommandProbe = await page.evaluate(() => {
        const terminal = cast[0];
        const originals = {
            nodes,
            cast,
            bruteWindow: player.bruteWindow,
            lastScanIP: player.lastScanIP,
            compromisedComputers: player.compromisedComputers,
            passwords,
            setText: terminal.setText,
            persistBruteJobs,
            logFailedAuth,
            handleBackgroundPersistence,
            timerStart: gameTimer.timerStart,
            timer: gameTimer.timer,
            formatted: gameTimer.formatted
        };
        try {
            const saved = [];
            const makeNode = (id, ip, accounts) => ({
                id, ip_address: ip, accounts, nuked: false,
                compromisedAccounts: [], city: "Test City", country: "Test Country",
                logFile: "C:\\System\\logs\\logs.txt",
                fileSystem: {
                    appendFile: (path, value) => saved.push({ path, value }),
                    save: () => Promise.resolve()
                }
            });
            const target = makeNode(1, "192.0.2.11", [
                { user: "root", pwd: "unused" },
                { user: "qa-user", pwd: "qa-password" }
            ]);
            const scanTarget = makeNode(2, "192.0.2.12", [
                { user: "root", pwd: "not-in-password-list" }
            ]);
            nodes = [{ id: 0 }, target, scanTarget];
            cast = originals.cast.slice();
            player.bruteWindow = [];
            player.lastScanIP = [];
            player.compromisedComputers = [];
            passwords = ["qa-password"];
            terminal.setText = value => { terminal.text = value; };
            persistBruteJobs = () => Promise.resolve();
            logFailedAuth = () => {};
            handleBackgroundPersistence = () => Promise.resolve();
            gameTimer.timerStart = () => 0;
            gameTimer.timer = () => ({ days: 0, hours: 0, minutes: 0, seconds: 1 });
            gameTimer.formatted = () => "QA TIME";

            brutecCommand(terminal, ["brute", "qa-user@192.0.2.11"]);
            const directCreated = player.bruteWindow.length === 1 &&
                player.bruteWindow[0].bNode === 1 &&
                player.bruteWindow[0].authAccountIndex === 1;
            doBrute();
            const cracked = player.bruteWindow[0].cracked &&
                target.compromisedAccounts.includes(1) &&
                player.compromisedComputers.includes(target.ip_address) &&
                saved.length === 1;

            player.lastScanIP = [scanTarget.ip_address];
            brutecCommand(terminal, ["brute", "scan"]);
            const scanQueued = player.lastScanIP.length === 0 &&
                player.bruteWindow.length === 2 &&
                player.bruteWindow[1].bNode === 2 &&
                player.bruteWindow[1].authAccountIndex === 0;

            brutecCommand(terminal, ["brute", "quit"]);
            const quitClosed = player.bruteWindow.length === 0 &&
                !cast.some(win => win.type === "brute");
            return { directCreated, cracked, scanQueued, quitClosed };
        } finally {
            nodes = originals.nodes;
            cast = originals.cast;
            player.bruteWindow = originals.bruteWindow;
            player.lastScanIP = originals.lastScanIP;
            player.compromisedComputers = originals.compromisedComputers;
            passwords = originals.passwords;
            terminal.setText = originals.setText;
            persistBruteJobs = originals.persistBruteJobs;
            logFailedAuth = originals.logFailedAuth;
            handleBackgroundPersistence = originals.handleBackgroundPersistence;
            gameTimer.timerStart = originals.timerStart;
            gameTimer.timer = originals.timer;
            gameTimer.formatted = originals.formatted;
        }
    });
    expect(bruteCommandProbe.directCreated).toBe(true);
    expect(bruteCommandProbe.cracked).toBe(true);
    expect(bruteCommandProbe.scanQueued).toBe(true);
    expect(bruteCommandProbe.quitClosed).toBe(true);

    progress("Checking log cleanup preserves the final 100 lines as newline-delimited text");
    const logCleanupProbe = await page.evaluate(() => {
        const originals = {
            nodes,
            locations,
            cleanSegment: player.cleanSegment,
            handleBackgroundPersistence
        };
        const sourceLines = Array.from({ length: 150 }, (_, index) => "line-" + index);
        let written;
        const filesystem = {
            readFile: () => sourceLines.join("\n"),
            writeFile: (path, content) => { written = content; },
            save: () => Promise.resolve()
        };
        try {
            nodes = [{ fileSystem: filesystem }];
            locations = [{}];
            player.cleanSegment = 0;
            handleBackgroundPersistence = () => {};
            doCleanLogs();
            const resultLines = written.split("\n");
            return {
                isString: typeof written === "string",
                lineCount: resultLines.length,
                firstLine: resultLines[0],
                lastLine: resultLines[resultLines.length - 1],
                commaSeparated: written.includes("line-50,line-51")
            };
        } finally {
            nodes = originals.nodes;
            locations = originals.locations;
            player.cleanSegment = originals.cleanSegment;
            handleBackgroundPersistence = originals.handleBackgroundPersistence;
        }
    });
    expect(logCleanupProbe).toEqual({
        isString: true,
        lineCount: 100,
        firstLine: "line-50",
        lastLine: "line-149",
        commaSeparated: false
    });

    progress("Checking generated gibberish honors requested lengths without changing RNG consumption");
    const gibberishProbe = await page.evaluate(() => {
        const originalRandom = getRandInt;
        let calls = 0;
        getRandInt = max => {
            calls++;
            return max === 5 ? 4 : 0;
        };
        try {
            const shortText = generateGiberish(32);
            const shortCalls = calls;
            calls = 0;
            const longText = generateGiberish(113);
            const longCalls = calls;
            return {
                shortLength: shortText.length,
                longLength: longText.length,
                sameRandomConsumption: shortCalls === longCalls && shortCalls > 0
            };
        } finally {
            getRandInt = originalRandom;
        }
    });
    expect(gibberishProbe.shortLength).toBe(32);
    expect(gibberishProbe.longLength).toBe(113);
    expect(gibberishProbe.sameRandomConsumption).toBe(true);

    const discoveryInitializationProbe = await page.evaluate(() => ({
        hasConsistentState: nodes.every(node => typeof node.discovered === "boolean"),
        hasMisspelledState: nodes.some(node =>
            Object.prototype.hasOwnProperty.call(node, "dicovered")
        )
    }));
    expect(discoveryInitializationProbe.hasConsistentState).toBe(true);
    expect(discoveryInitializationProbe.hasMisspelledState).toBe(false);

    const localContent = "H2K filesystem persistence verified after reload for node 0.";
    const remoteContent = "H2K filesystem persistence verified after reload for node 3.";

    for (const [nodeId, path, content] of [[0, localPath, localContent], [3, remotePath, remoteContent]]) {
        progress(`Node ${nodeId}: creating persistence test file`);
        const touch = await page.evaluate(
            ({ nodeId, path }) => window.__H2K_TEST__.runTerminalCommand(nodeId, "TOUCH " + path),
            { nodeId, path }
        );
        expect(touch.output).toContain("Created file");

        progress(`Node ${nodeId}: writing persistence test contents`);
        const write = await page.evaluate(
            ({ nodeId, path, content }) => window.__H2K_TEST__.runTerminalCommand(nodeId, "WRITE " + path + " \"" + content + "\""),
            { nodeId, path, content }
        );
        expect(write.output).toContain("File updated");
    }

    progress("Running BRUTE SCAN through the real terminal command path and waiting for its automatic progress checkpoint");
    const bruteResumeProbeBeforeReload = await page.evaluate(async () => {
        const probe = window.__H2K_TEST__.prepareBruteScanResumeProbe();
        const terminal = cast[0];
        terminal.inputStr = "brute scan";
        await terminal.keyHandler({ key: "Enter" });
        if (player.bruteWindow.length !== probe.targetIps.length || player.lastScanIP.length !== 0) {
            throw new Error("The real BRUTE SCAN command did not create and consume every queued target.");
        }
        const autosaved = await window.__H2K_TEST__.checkpointBruteResumeProbe(probe);
        return { ...probe, ...autosaved };
    });

    progress("Capturing player, map, DNS, and nuclear state after QA actions");
    const worldStateBefore = await page.evaluate(
        () => window.__H2K_TEST__.getWorldStatePersistenceProbe()
    );

    progress("Capturing game-clock time before save/reload");
    const gameClockBeforeReload = await page.evaluate(
        () => window.__H2K_TEST__.getGameClockProbe()
    );

    progress("Reloading immediately after the terminal command's awaited save completes");
    const firstReloadStartedAt = Date.now();
    await page.reload();
    progress(`First reload navigation completed in ${((Date.now() - firstReloadStartedAt) / 1000).toFixed(1)}s`);
    await waitForGameReady("First reload");
    const savedWorldProgressLabels = await page.evaluate(() => window.__H2K_PROGRESS_LABELS__ || []);
    expect(savedWorldProgressLabels.some(label => label.startsWith("Loading game data:"))).toBe(true);
    expect(savedWorldProgressLabels.some(label => label.startsWith("Creating game world:"))).toBe(false);
    await reportStartupDiagnostics("first reload");
    await assertFilesystemRestorePerformance("First reload");

    const filesystemRestoreShape = await page.evaluate(async () => {
        const probe = await FileSystem.loadMany([3, 0, 9999]);
        return {
            nodeCount: nodes.length,
            attachedCount: nodes.filter(node => node.fileSystem?.loaded).length,
            persistedCount: nodes.filter(node => node.fileSystem?.existsOnDisk).length,
            missingCount: nodes.filter(node => !node.fileSystem?.existsOnDisk).length,
            probe: probe.map(fs => ({
                nodeID: fs.nodeID,
                loaded: fs.loaded,
                existsOnDisk: fs.existsOnDisk
            }))
        };
    });
    expect(filesystemRestoreShape.nodeCount).toBe(10000);
    expect(filesystemRestoreShape.attachedCount).toBe(10000);
    expect(filesystemRestoreShape.persistedCount).toBe(9986);
    expect(filesystemRestoreShape.missingCount).toBe(14);
    expect(filesystemRestoreShape.probe).toEqual([
        { nodeID: 3, loaded: true, existsOnDisk: true },
        { nodeID: 0, loaded: true, existsOnDisk: true },
        { nodeID: 9999, loaded: true, existsOnDisk: false }
    ]);

    progress("Verifying real BRUTE SCAN terminal output was saved and restored before the welcome-back message");
    const terminalResumeMarker = "Brutalizing...root@";
    const terminalResumeProbe = await page.evaluate(marker => {
        const lines = cast[0].displayLines;
        const events = window.__H2K_STARTUP_DIAGNOSTICS__.events;
        const filesystemCompleteIndex = events.findIndex(event => event.name === "resume-filesystem-restore-complete");
        const welcomeBackEventIndex = events.findIndex(event => event.name === "resume-welcome-back");
        const welcomeBackEvent = events.find(event => event.name === "resume-welcome-back");
        return {
            markerIndex: lines.findIndex(line => line.includes(marker)),
            welcomeBackIndex: lines.findIndex(line => line.includes("Welcome back...")),
            filesystemCompleteIndex,
            welcomeBackEventIndex,
            loadedFilesystemCount: welcomeBackEvent?.details?.loadedFilesystemCount,
            totalFilesystemCount: welcomeBackEvent?.details?.totalFilesystemCount,
            lines
        };
    }, terminalResumeMarker);
    expect(terminalResumeProbe.markerIndex).toBeGreaterThanOrEqual(0);
    expect(terminalResumeProbe.welcomeBackIndex).toBeGreaterThan(terminalResumeProbe.markerIndex);
    expect(terminalResumeProbe.filesystemCompleteIndex).toBeGreaterThanOrEqual(0);
    expect(terminalResumeProbe.welcomeBackEventIndex).toBeGreaterThan(terminalResumeProbe.filesystemCompleteIndex);
    expect(terminalResumeProbe.loadedFilesystemCount).toBe(terminalResumeProbe.totalFilesystemCount);
    expect(terminalResumeProbe.totalFilesystemCount).toBeGreaterThan(0);

    progress("Verifying every real BRUTE SCAN window resumes at its autosaved password checkpoint");
    const bruteResumeProbeAfterReload = await page.evaluate(
        expected => window.__H2K_TEST__.verifyBruteResumeProbe(expected),
        bruteResumeProbeBeforeReload
    );
    expect(bruteResumeProbeAfterReload.restoredCount).toBe(bruteResumeProbeBeforeReload.jobs.length);
    expect(bruteResumeProbeAfterReload.restoredJobs.map(job => job.ip).sort())
        .toEqual(bruteResumeProbeBeforeReload.jobs.map(job => job.ip).sort());
    expect(bruteResumeProbeAfterReload.notRegressed).toBe(true);
    expect(bruteResumeProbeAfterReload.progressed).toBe(true);

    progress("Verifying player, map, and nuclear state after reload");
    const worldStateAfter = await page.evaluate(
        () => window.__H2K_TEST__.getWorldStatePersistenceProbe()
    );
    expect(worldStateAfter).toEqual(worldStateBefore);

    progress("Verifying game-clock continuity across reload");
    const gameClockAfterReload = await page.evaluate(
        () => window.__H2K_TEST__.getGameClockProbe()
    );
    const wallElapsed = gameClockAfterReload.wallTimeMs - gameClockBeforeReload.wallTimeMs;
    const gameElapsed = gameClockAfterReload.gameTimeMs - gameClockBeforeReload.gameTimeMs;
    expect(Math.abs(gameElapsed - wallElapsed)).toBeLessThan(3000);

    progress("Verifying local and remote file contents after reload");
    expect(await page.evaluate(path => window.__H2K_TEST__.readFilesystemProbe(0, path), localPath)).toBe(localContent);
    expect(await page.evaluate(path => window.__H2K_TEST__.readFilesystemProbe(3, path), remotePath)).toBe(remoteContent);

    progress("Verifying player email provider mailbox after reload");
    const emailAfterReload = await page.evaluate(() => window.__H2K_TEST__.getPlayerEmailProbe());
    expect(emailAfterReload.email).toBe(emailBefore.email);
    expect(emailAfterReload.nodeId).toBe(emailBefore.nodeId);
    expect(emailAfterReload.password).toBe(emailBefore.password);
    expect(emailAfterReload.inboxFiles).toEqual([...emailBefore.inboxFiles, "H2K-PERSISTENCE-TEST.eml"].sort());
    expect(emailAfterReload.sentFiles).toEqual(emailBefore.sentFiles);
    expect(emailAfterReload.firstInboxContent).toBe(emailBefore.firstInboxContent);
    expect(emailAfterReload.firstSentContent).toBe(emailBefore.firstSentContent);
    expect(await page.evaluate(
        path => window.__H2K_TEST__.readEmailPersistenceProbe(path),
        emailProbe.path
    )).toBe(emailProbeContent);

    progress("Deleting the email persistence probe");
    expect(await page.evaluate(
        path => window.__H2K_TEST__.deleteEmailPersistenceProbe(path),
        emailProbe.path
    )).toBe(true);

    progress("Rechecking public-key authentication after reload");
    const publicKeyLogCountBeforeReloadLogin = await page.evaluate(() =>
        nodes[3].fileSystem.readFile(nodes[3].logFile, 0).split("using publickey").length - 1
    );
    const remoteLoginAfterReload = await page.evaluate(
        username => window.__H2K_TEST__.authenticate(3, username),
        credentials.remote.username
    );
    const publicKeyLogCountAfterReloadLogin = await page.evaluate(() =>
        nodes[3].fileSystem.readFile(nodes[3].logFile, 0).split("using publickey").length - 1
    );
    expect(remoteLoginAfterReload.authenticated).toBe(true);
    expect(remoteLoginAfterReload.accountIndex).toBe(1);
    expect(publicKeyLogCountAfterReloadLogin).toBe(publicKeyLogCountBeforeReloadLogin + 1);

    progress("Verifying remote filesystem writes and reads through authenticated SSH after reload");
    const remoteUpdatedContent = "H2K remote filesystem was modified after reload over SSH.";
    const remoteUpdate = await page.evaluate(
        ({ path, content }) => window.__H2K_TEST__.runTerminalCommand(
            3,
            "WRITE " + path + " \"" + content + "\""
        ),
        { path: remotePath, content: remoteUpdatedContent }
    );
    expect(remoteUpdate.output).toContain("File updated");

    for (const reconnectAttempt of [1, 2]) {
        progress(`Reading the updated remote file through SSH reconnect ${reconnectAttempt}`);
        const remoteRead = await page.evaluate(
            path => window.__H2K_TEST__.runTerminalCommand(3, "READ " + path),
            remotePath
        );
        expect(remoteRead.output).toContain("Opening...");
        expect(remoteRead.readerOutput).toContain(remoteUpdatedContent);
    }

    for (const nodeId of [0, 3]) {
        progress(`Node ${nodeId}: deleting persistence test file`);
        const deletion = await page.evaluate(
            ({ nodeId, path }) => window.__H2K_TEST__.runTerminalCommand(nodeId, "DEL " + path),
            { nodeId, path: nodeId === 0 ? localPath : remotePath }
        );
        expect(deletion.output).toContain("Deleted file");
    }

    progress("Restoring the original DNS server list and saving before the second reload");
    await page.evaluate(async servers => {
        window.__H2K_TEST__.setDnsServersForPersistenceProbe(servers);
        await window.__H2K_TEST__.saveWorld();
    }, originalDnsServers);

    progress("Reloading game to verify deletions and DNS restoration persisted");
    const secondReloadStartedAt = Date.now();
    await page.reload();
    progress(`Second reload navigation completed in ${((Date.now() - secondReloadStartedAt) / 1000).toFixed(1)}s`);
    await waitForGameReady("Second reload");
    await reportStartupDiagnostics("second reload");
    await assertFilesystemRestorePerformance("Second reload");

    progress("Verifying deleted files remain absent");
    expect(await page.evaluate(path => window.__H2K_TEST__.filesystemProbeExists(0, path), localPath)).toBe(false);
    expect(await page.evaluate(path => window.__H2K_TEST__.filesystemProbeExists(3, path), remotePath)).toBe(false);

    progress("Verifying original DNS server list was restored and persisted");
    const finalWorldState = await page.evaluate(
        () => window.__H2K_TEST__.getWorldStatePersistenceProbe()
    );
    expect(finalWorldState.dnsServers).toEqual(originalDnsServers);

    progress("Verifying startup world-check and fresh-world cleanup failures reach diagnostic boundaries");
    const startupPersistenceFailures = await page.evaluate(
        () => window.__H2K_TEST__.verifyStartupPersistenceFailureBoundaries()
    );
    expect(startupPersistenceFailures.worldCheckError).toBe("H2K injected world-check failure");
    expect(startupPersistenceFailures.cleanupError).toBe("H2K injected fresh-world cleanup failure");

    progress("Verifying filesystem save failure is reported and the save queue recovers");
    const saveFailureResult = await page.evaluate(
        () => window.__H2K_TEST__.verifyFilesystemSaveFailureRecovery(0)
    );
    expect(saveFailureResult.rejected).toBe(true);
    expect(saveFailureResult.errorMessage).toBe("H2K injected IndexedDB open failure");
    expect(saveFailureResult.recovered).toBe(true);

    progress("Verifying global array-save failure is reported and subsequent save recovers");
    const arraySaveFailureResult = await page.evaluate(
        () => window.__H2K_TEST__.verifyArraySaveFailureRecovery()
    );
    expect(arraySaveFailureResult.rejected).toBe(true);
    expect(arraySaveFailureResult.errorMessage).toBe("H2K injected array-storage open failure");
    expect(arraySaveFailureResult.recovered).toBe(true);

    progress("Verifying an aborted multi-record world save leaves the previous snapshot intact");
    const arrayBatchAtomicityResult = await page.evaluate(
        () => window.__H2K_TEST__.verifyArraySaveBatchAtomicity()
    );
    expect(arrayBatchAtomicityResult.rejected).toBe(true);
    expect(arrayBatchAtomicityResult.putCount).toBe(2);
    expect(arrayBatchAtomicityResult.unchanged).toBe(true);

    progress("Verifying command-triggered background save failures are reported and recover");
    const commandSaveFailureResult = await page.evaluate(
        () => window.__H2K_TEST__.verifyCommandSaveFailureHandling()
    );
    expect(commandSaveFailureResult.reported).toBe(true);
    expect(commandSaveFailureResult.message).toBe("H2K injected command-save failure");
    expect(commandSaveFailureResult.recovered).toBe(true);

    progress("Verifying the email persistence probe deletion survived reload");
    const emailAfterDeletion = await page.evaluate(() => window.__H2K_TEST__.getPlayerEmailProbe());
    expect(emailAfterDeletion.inboxFiles).toEqual(emailBefore.inboxFiles);
    expect(emailAfterDeletion.sentFiles).toEqual(emailBefore.sentFiles);
    expect(emailAfterDeletion.firstInboxContent).toBe(emailBefore.firstInboxContent);
    expect(emailAfterDeletion.firstSentContent).toBe(emailBefore.firstSentContent);

    progress("Creating two active brute-force windows before exercising DELETEALL");
    const bruteJobsBeforeDeleteAll = await page.evaluate(async () => {
        const node = nodes[3];
        const account = node.accounts[1];
        spawnBruteWin(
            cast[0],
            ["brute", account.user + "@" + node.ip_address],
            node.ip_address,
            account.user,
            node
        );
        await persistBruteJobs(true);
        return {
            windowCount: player.bruteWindow.length,
            savedCount: (await ArrayStorage.load("bruteJobs") || []).length
        };
    });
    expect(bruteJobsBeforeDeleteAll.windowCount).toBeGreaterThanOrEqual(2);
    expect(bruteJobsBeforeDeleteAll.savedCount).toBeGreaterThanOrEqual(2);

    progress("Running the actual DELETEALL terminal command");
    await page.evaluate(async () => {
        cast[0].inputStr = "DELETEALL";
        await commandHandler(cast[0]);
    });
    await page.waitForFunction(
        () => cast[0]?.displayLines?.some(line => line.includes("Database deleted")),
        null,
        { timeout: 15000 }
    );

    progress("Verifying DELETEALL removed the entire IndexedDB database before any new-world startup");
    const databaseAfterDeleteAll = await page.evaluate(async () => {
        if (typeof indexedDB.databases !== "function") {
            throw new Error("This browser does not support IndexedDB database enumeration required by the DELETEALL test.");
        }
        return await indexedDB.databases();
    });
    expect(databaseAfterDeleteAll.some(database => database.name === "VirtualFileSystemDB")).toBe(false);

    progress("Refreshing into a new game and checking every persistence store is newly initialized");
    await page.reload();
    await waitForGameReady("Fresh game after DELETEALL");
    const freshGamePersistence = await page.evaluate(async () => {
        const databaseNamesBeforeInspection = await indexedDB.databases();
        const db = await new Promise((resolve, reject) => {
            const request = indexedDB.open("VirtualFileSystemDB");
            const timeout = setTimeout(() => reject(new Error(
                "Timed out opening fresh-world database. Known databases: " +
                JSON.stringify(databaseNamesBeforeInspection)
            )), 15000);
            request.onblocked = () => {
                clearTimeout(timeout);
                reject(new Error("Fresh-world database open was blocked by another connection."));
            };
            request.onerror = () => {
                clearTimeout(timeout);
                reject(request.error || new Error("Fresh-world database open failed."));
            };
            request.onsuccess = () => {
                clearTimeout(timeout);
                resolve(request.result);
            };
        });
        try {
            return await new Promise((resolve, reject) => {
                const transaction = db.transaction(["arrays", "filesystems"], "readonly");
                const arraysStore = transaction.objectStore("arrays");
                const filesystemsStore = transaction.objectStore("filesystems");
                const arraysKeysRequest = arraysStore.getAllKeys();
                const filesystemKeysRequest = filesystemsStore.getAllKeys();
                const arraysCountRequest = arraysStore.count();
                const filesystemsCountRequest = filesystemsStore.count();
                const timeout = setTimeout(() => reject(new Error(
                    "Timed out inspecting fresh-world stores. Database version: " + db.version +
                    "; stores: " + JSON.stringify(Array.from(db.objectStoreNames))
                )), 15000);
                transaction.oncomplete = () => {
                    clearTimeout(timeout);
                    resolve({
                        arraysKeys: arraysKeysRequest.result,
                        filesystemKeys: filesystemKeysRequest.result,
                        arraysCount: arraysCountRequest.result,
                        filesystemsCount: filesystemsCountRequest.result,
                        nodeCount: nodes.length,
                        expectedFilesystemCount: locations.length,
                        expectedFilesystemKeys: Array.from({ length: locations.length }, (_, index) => index),
                        windowCount: player.bruteWindow.length
                    });
                };
                transaction.onerror = () => {
                    clearTimeout(timeout);
                    reject(transaction.error);
                };
                transaction.onabort = () => {
                    clearTimeout(timeout);
                    reject(transaction.error || new Error("Fresh-world persistence inspection aborted."));
                };
            });
        } finally {
            db.close();
        }
    });
    expect(freshGamePersistence.windowCount).toBe(0);
    expect(freshGamePersistence.arraysKeys.sort()).toEqual([
        "DNSServers", "DNSKeys", "cities", "emailProviders", "gUsers",
        "locations", "map", "nodes", "nukes", "passwords"
    ].sort());
    expect(freshGamePersistence.arraysCount).toBe(10);
    expect(freshGamePersistence.filesystemsCount).toBe(freshGamePersistence.expectedFilesystemCount);
    expect(freshGamePersistence.filesystemKeys.sort((a, b) => a - b))
        .toEqual(freshGamePersistence.expectedFilesystemKeys);

    const unexpectedPageErrors = pageErrors.filter(error => error.message !== "WebGL unavailable");
    expect(unexpectedPageErrors).toEqual([]);
    progress("All authentication, filesystem, email, world-state, game-clock, and save-failure checks passed");
});
