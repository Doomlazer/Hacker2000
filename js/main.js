// canvas defined in index.html
// c = document.getElementById("canvas");
// ctx = c.getContext("2d");
let debug = false;

// Temporary development-only accounts. Remove this QA mode and credentials before release.
const H2K_TEST_MODE = new URLSearchParams(window.location.search).get("testMode") === "1";
const H2K_TEST_ACCOUNTS = {
    local: { nodeId: 0, username: "qa-local", password: "H2K-local-2000" },
    remote: { nodeId: 3, username: "qa-remote", password: "H2K-remote-2000" }
};
let cast = [];
let gUsers = [];
let player;
let H2K_GAME_READY = false;
const H2K_STARTUP_DIAGNOSTICS = H2K_TEST_MODE ? {
    startedAt: performance.now(),
    events: []
} : null;

function h2kStartupMark(name, details = {}) {
    if (!H2K_STARTUP_DIAGNOSTICS) return;
    H2K_STARTUP_DIAGNOSTICS.events.push({
        name,
        elapsedMs: Math.round((performance.now() - H2K_STARTUP_DIAGNOSTICS.startedAt) * 10) / 10,
        details
    });
}

if (H2K_STARTUP_DIAGNOSTICS) {
    window.__H2K_STARTUP_DIAGNOSTICS__ = H2K_STARTUP_DIAGNOSTICS;
    h2kStartupMark("main-script-evaluated");
}

function h2kFetchJson(path, label) {
    h2kStartupMark(label + "-fetch-start");
    return fetch(path).then(response => response.json()).then(data => {
        h2kStartupMark(label + "-fetch-complete", {
            itemCount: Array.isArray(data) ? data.length : undefined,
            featureCount: Array.isArray(data?.features) ? data.features.length : undefined
        });
        return data;
    });
}
let locations = [];
let map = [];
let mapScale = 5;
let mapXOff;
let mapYOff;
let mapColor = '#c8cac8';
let updateMap = true;
let mapSteps = 0;
let mapStepsMax = 2;
let mapInc = 2;
let mapSel = [];
let cities = [];
let nodes = [];
let backgroundMusic = [];
let phoneAudio = [];
let mapCitiesSteps = 0;
let mapNodeSteps = 0;
let mapNodeStackSteps = 0;
let movingMap = false;
let passwords = [];
let nukes = [];
let introStep = 0;
let ip_addresses = [];
const gameTimer = new GameTimer("2000-7-5");
let emailProviders = ["MailSphere.com", "ZipPost.net", "InboxZone.com", "WebLetter.com", 
    "MailClix.net", "CyberSnail.com", "PostPilot.net", "MessageMan.com", "MailSlug.com", 
    "NetInbox.com", "Tomale.com", "ClickMail.com", "Abazabado.com", "MailWave.net", 
    "WebPost.com", "MailWorks.net", "RabbitMail.com","EZMail.com", "KillerMail.net"];
let DNSServers = ["1.1.1.1", "8.8.8.8"];
let DNSKeys = {};
let locpnum = 777;
const introText0 = `By the end of the 20th century... 

In an alternate reality, greedy corporate executives ignore warning of the year 2000 bug. When the clock struck midnight on Jan 1st 2000, 90% of the worlds computer, transpartation and military infrustructure was disabled permanately.

Now, seven months later, corporations slowly recover from the outage and open source hardware computer kits are in high demand. To date, only about 10k computers are back online.

You are the proud owner of the Mal90 homebrew computing platform. Now you just need to figure out how to use it.`

const introText1 = "HACKER2000";
const deck = [
        "AH", "2H", "3H", "4H", "5H", "6H", "7H", "8H", "9H", "10H", "JH", "QH", "KH",
        "AD", "2D", "3D", "4D", "5D", "6D", "7D", "8D", "9D", "10D", "JD", "QD", "KD",
        "AS", "2S", "3S", "4S", "5S", "6S", "7S", "8S", "9S", "10S", "JS", "QS", "KS",
        "AC", "2C", "3C", "4C", "5C", "6C", "7C", "8C", "9C", "10C", "JC", "QC", "KC"
    ];

async function init() {
    h2kStartupMark("init-start");
    window.addEventListener('click', doClick);
    window.addEventListener('keydown', doKeyDown);  
    window.addEventListener('mousemove', doMouseMove);
    window.addEventListener('mousedown', doMouseDown);
    window.addEventListener('mouseup', doMouseUp);
    window.addEventListener('wheel', doWheel);
    //window.addEventListener("keyup", kUp);
    window.addEventListener('resize', doResize);
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener("paste", (event) => {
        // Match keydown behavior: discard paste input until startup is complete.
        if (!H2K_GAME_READY) return;
        let text = event.clipboardData.getData("text");
        for (let i = 0; i < text.length; i++) {
            let e = {
                "key": text[i],
                isPaste: true
            }
            cast[0].keyHandler(e);
        }
    });

    doResize();
    mapXOff = getWidth()/2;  //3 * 2;
    mapYOff = getHeight()/2;
    ctx.fillStyle = '#f4eded';

    // has the world been initialized?
    const hasSavedWorld = await ArrayStorage.exists("cities");
    h2kStartupMark("indexeddb-world-check-complete", { hasSavedWorld });
    if (hasSavedWorld) {
        h2kStartupMark("resume-load-start");
        await loadAllArrays();
        h2kStartupMark("resume-load-complete");
    } else {
        h2kStartupMark("fresh-world-start");
        // A fresh world must never inherit standalone brute-force checkpoints
        // left behind by an interrupted/legacy database wipe.
        H2K_BRUTE_SAVE_DISABLED = false;
        H2K_BRUTE_SAVE_LAST_AT = 0;
        await ArrayStorage.delete("bruteJobs");
        // this leads to the mal90 author supposedly :)
        locpnum = getRandInt(999) + 1;

        // add touch support for mobile at some point... maybe
        //document.addEventListener("gesturestart", e => e.preventDefault(), { passive: false });

        //indexedDB.deleteDatabase("VirtualFileSystemDB");
        shuffle(emailProviders);

        h2kFetchJson('data/locations.json', 'locations')
            .then(data => data)
            .then(data => locations = data)
            .then(result => {
                shuffle(locations);
                loadPasswords();
            })
            .catch(error => console.error('Error loading locations JSON file', error));
    }
}

function loadPasswords() {
    h2kFetchJson('data/passwords.json', 'passwords')
        .then(data => data)
        .then(data => passwords = data)
        .then(result => {
            shuffle(passwords);
            loadCities();
        })
        .catch(error => {
            console.error(error);
            console.error(error.stack);
        });
}

function loadCities() {
    h2kFetchJson('data/cities.json', 'cities')
        .then(data => data)
        .then(data => cities = data)
        .then(result => {
            //console.log(cities);
            shuffle(cities);

            loadNodes();
        })
        .catch(error => console.error('Error loading cities JSON file', error));
}

function loadNodes() {
    h2kFetchJson('data/nodes.json', 'nodes')
        .then(data => data)
        .then(data => nodes = data)
        .then(result => {
            shuffle(nodes);

            ip_addresses = generateIPs();
            shuffle(ip_addresses);

            player = new Player("Robort Copeland");
            locations[0].homeowner = player.name;
            //player = new user(prompt("enter player name:"));
            //player.askedForName = true;
            gUsers.push(player);

            // need to update node info for the time being. 
            // To Do: Update the json instead
            const worldPreparationStartedAt = performance.now();
            h2kStartupMark("world-record-preparation-start", {
                nodeCount: nodes.length,
                locationCount: locations.length
            });
            for (let i = 0; i < locations.length; i++) {
                let node = nodes[i];
                let city = cities[i];

                node.id = i;
                node.ip_address = ip_addresses[i];
                locations[i].id = i;
                locations[i].network.ipv4 = ip_addresses[i];
                locations[i].address.city = city.name;
                locations[i].address.country = city.country;
                node.city = city.name;
                node.country = city.country;
                node.latitude = city.lat;
                node.longitude = city.lon;
                node.dicovered = false;
                node.fileSystem = [];
                node.dns = [];
                node.dns.push(DNSServers[getRandInt(DNSServers.length-1)]);
                node.dns.push(DNSServers[getRandInt(DNSServers.length-1)]);
                node.type = "mal-90";
                node.text = `Welcome to the mal-90.${i} OS\nDate: ${gameTimer.formatted()}\nMight I suggest some AUDIO or asking for HELP if you need it.`;
                node.promptChar = ">";
                createAccounts(i);
            }

            if (H2K_TEST_MODE) configureDevelopmentTestAccounts();

            h2kStartupMark("world-records-prepared", {
                nodeCount: nodes.length,
                locationCount: locations.length,
                preparationMs: Math.round(performance.now() - worldPreparationStartedAt)
            });
            createAllFS();
            
        })
        .catch(error => console.error('Error loading node JSON file', error));
}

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

function restoreBruteForceWindows() {
    if (!Array.isArray(player.bruteWindow)) player.bruteWindow = [];

    const restoredWindows = [];
    for (const savedWindow of player.bruteWindow) {
        if (!savedWindow || typeof savedWindow !== "object" || savedWindow.type !== "brute") {
            continue;
        }

        const targetNode = nodes[savedWindow.bNode];
        if (!targetNode || !targetNode.accounts?.[savedWindow.authAccountIndex]) {
            console.warn("[Hacker2000] Skipping a saved brute-force job with an invalid target.", savedWindow);
            continue;
        }

        // IndexedDB JSON restores own state but not the aniRect prototype methods.
        Object.setPrototypeOf(savedWindow, aniRect.prototype);
        restoredWindows.push(savedWindow);
        cast.push(savedWindow);
    }

    player.bruteWindow = restoredWindows;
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
    if (!force && now - H2K_BRUTE_SAVE_LAST_AT < 1000) {
        return H2K_BRUTE_SAVE_PROMISE;
    }
    H2K_BRUTE_SAVE_LAST_AT = now;

    const snapshot = JSON.parse(JSON.stringify(player.bruteWindow));
    H2K_BRUTE_SAVE_PROMISE = H2K_BRUTE_SAVE_PROMISE
        .catch(() => {})
        .then(() => ArrayStorage.save("bruteJobs", snapshot));

    return handleBackgroundPersistence(H2K_BRUTE_SAVE_PROMISE, "Brute-force progress");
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

function installDevelopmentTestBridge() {
    if (!H2K_TEST_MODE || !hasDevelopmentTestAccounts()) {
        if (H2K_TEST_MODE) console.warn("[Hacker2000 QA] Test mode requires a world initialized with ?testMode=1.");
        return;
    }

    window.__H2K_TEST__ = {
        credentials: structuredClone(H2K_TEST_ACCOUNTS),
        isReady: () => H2K_GAME_READY && !!cast[0] && !!nodes[3]?.accounts?.[1],
        saveWorld: async () => await saveAllArrays(),
        async createBruteResumeProbe() {
            const node = nodes[3];
            const account = node?.accounts?.[1];
            if (!node || !account) throw new Error("QA brute-resume target is unavailable.");
            if (player.bruteWindow.some(win => win.qaResumeProbe)) {
                throw new Error("QA brute-resume probe already exists.");
            }

            spawnBruteWin(cast[0], ["brute", account.user + "@" + node.ip_address],
                node.ip_address, account.user, node);
            const win = player.bruteWindow[player.bruteWindow.length - 1];
            if (!win) throw new Error("Could not create the QA brute-resume job.");

            win.qaResumeProbe = true;
            win.qaResumePaused = true;
            win.tryAuthPwd = Math.min(137, passwords.length - 1);
            win.loops = 4;
            win.cracked = false;
            await persistBruteJobs(true);
            return {
                nodeId: node.id,
                ip: win.ip,
                username: win.user,
                accountIndex: win.authAccountIndex,
                tryAuthPwd: win.tryAuthPwd,
                loops: win.loops
            };
        },
        async checkpointBruteResumeProbe() {
            await persistBruteJobs(true);
            const savedJobs = await ArrayStorage.load("bruteJobs");
            const savedProbe = Array.isArray(savedJobs)
                ? savedJobs.find(entry => entry.qaResumeProbe)
                : null;
            if (!savedProbe) throw new Error("Could not read the saved QA brute-force checkpoint.");
            return {
                tryAuthPwd: savedProbe.tryAuthPwd,
                loops: savedProbe.loops
            };
        },
        verifyBruteResumeProbe(expected) {
            const win = player.bruteWindow.find(entry => entry.qaResumeProbe);
            if (!win) throw new Error("The saved QA brute-force job was not restored.");
            const restoredAsAniRect = win instanceof aniRect &&
                typeof win.setText === "function" &&
                cast.includes(win);
            if (!restoredAsAniRect) {
                throw new Error("The QA brute-force window was not rehydrated into the live window list.");
            }

            const restoredProgress = {
                tryAuthPwd: win.tryAuthPwd,
                loops: win.loops
            };
            if (!expected ||
                restoredProgress.tryAuthPwd !== expected.tryAuthPwd ||
                restoredProgress.loops !== expected.loops) {
                throw new Error("Brute-force search resumed at the wrong checkpoint: " +
                    JSON.stringify({ expected, restored: restoredProgress }));
            }

            // Exercise a prototype method and one real simulation step only
            // after proving that the saved password index and loop count match.
            win.setText("QA brute-force window restored", false);
            win.qaResumePaused = false;
            const before = { tryAuthPwd: win.tryAuthPwd, loops: win.loops };
            doBrute();
            const progressed = win.tryAuthPwd !== before.tryAuthPwd || win.loops !== before.loops;
            if (!progressed && !win.cracked) {
                throw new Error("The restored brute-force job did not continue its password search.");
            }
            return {
                restoredAsAniRect,
                attachedToCast: cast.includes(win),
                restoredProgress,
                before,
                after: { tryAuthPwd: win.tryAuthPwd, loops: win.loops },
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

            // Enter through the real SSH and username/password command path.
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

            if (player.askedForName || player.askedForPwd ||
                player.nodeStack[player.nodeStack.length - 1] !== nodeId) {
                throw new Error("QA authentication failed for node " + nodeId);
            }

            const previousLineCount = win.displayLines.length;
            win.inputStr = commandText;
            await commandHandler(win);
            await node.fileSystem._savePromise;
            const output = win.displayLines.slice(previousLineCount).join("\n");

            while (player.nodeStack.length > 1) {
                win.inputStr = "exit";
                await commandHandler(win);
            }
            return { nodeId, commandText, output };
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
        authenticate(nodeId) {
            const accountConfig = Object.values(H2K_TEST_ACCOUNTS)
                .find(account => account.nodeId === nodeId);
            if (!accountConfig) throw new Error(`No QA account configured for node ${nodeId}`);

            const win = cast[0];
            const node = nodes[nodeId];
            if (!win || !node) throw new Error("Game terminal or QA node is not ready.");

            win.inputStr = `ssh ${node.ip_address}`;
            commandHandler(win);
            win.inputStr = accountConfig.username;
            commandHandler(win);
            win.inputStr = accountConfig.password;
            commandHandler(win);

            const authenticated =
                !player.askedForName &&
                !player.askedForPwd &&
                node.compromisedAccounts.includes(1);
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

async function loadMap() {
    const mapSetupStartedAt = performance.now();
    h2kStartupMark("map-setup-start");
    h2kFetchJson('data/map.json', 'map')
        .then(data => data)
        .then(data => map = data)
        .then(async result => {
            // sluff unused map stuff
            map = map.features;

            let playersWindow = new aniRect(getWidth()/20, getHeight()/8, getWidth()/3, getHeight()/1.5);
            attachNode(playersWindow, nodes[0]);
            playersWindow.admins.push(0); // add player as admin to own computer
            cast.push(playersWindow);
            showDevelopmentTestCredentials();

            // dns
            fsDNS(nodes[1].fileSystem, DNSServers[0], 1);
            await nodes[1].fileSystem.save();
            fsDNS(nodes[2].fileSystem, DNSServers[1], 2);
            await nodes[2].fileSystem.save();
            h2kStartupMark("map-and-dns-setup-complete", {
                mapFeatureCount: map.length,
                dnsFilesystemsSaved: 2,
                elapsedMs: Math.round(performance.now() - mapSetupStartedAt)
            });

            if (!nodes[256].fileSystem.getFolder(`C:\\Email`)) {
                console.log("creating all emails")
                h2kStartupMark("email-population-start");
                createAllEmails();
                await saveAllArrays();
            } else {
                console.log("skipping email creation")
                h2kStartupMark("email-population-skipped-existing");
                requestAnimationFrame(frame);
            }

            /*/ broswer test
            let browser = new CanvasBrowser(
                100,
                100,
                600,
                400
            );
            cast.push(browser);
            browser.open("./js/browser/test.html");*/

        })
        .catch(error => console.error('Error loading map JSON file', error));
}

function frame(timestamp) {
    if (!H2K_GAME_READY) h2kStartupMark("first-game-frame", { timestamp });
    H2K_GAME_READY = true;
    //renderer.beginFrame();
    doBrute();
    doCleanLogs();
    draw();
    //renderer.flush(cameraMatrix);

    // since it should save on each command now, I dont need autosave
    /*/ save time
    const now = new Date();
    const seconds = now.getSeconds();
    if (seconds % 30 === 0 && gUsers[1] + 1000 < gameTimer.elapsed()) {
        gUsers[1] = gameTimer.elapsed();
        gUsers[3] = cast[0]; // mal90
        saveAllArrays();
        //console.log("autosaving ", seconds, gUsers[1],gUsers[2]);
    }*/

    requestAnimationFrame(frame);
}

async function createAllFS() {
    const concurrency = 50;
    const filesystemGenerationStartedAt = performance.now();
    let batchIndex = 0;
    let totalGenerationMs = 0;
    let totalPersistenceMs = 0;
    h2kStartupMark("filesystem-generation-start", { computerCount: locations.length, batchSize: concurrency });

    for (let i = 0; i < locations.length; i += concurrency) {
        const batchGenerationStartedAt = performance.now();

        const end = Math.min(
            i + concurrency,
            locations.length
        );

        await Promise.all(
            Array.from(
                { length: end - i },
                (_, j) => createFS(i + j).then(
                    fs => nodes[i + j].fileSystem = fs
                )
            )
        );
        // Persist each newly generated filesystem in this batch.
        // Existing filesystems loaded from IndexedDB do not need to be rewritten.
        const batchGenerationMs = performance.now() - batchGenerationStartedAt;
        const filesystemsToSave = nodes
            .slice(i, end)
            .map(node => node.fileSystem)
            .filter(fs => fs && !fs.existsOnDisk);
        const batchSaveStartedAt = performance.now();

        await Promise.all(
            filesystemsToSave.map(fs => fs.save())
        );
        const batchSaveMs = performance.now() - batchSaveStartedAt;
        totalGenerationMs += batchGenerationMs;
        totalPersistenceMs += batchSaveMs;
        batchIndex++;
        if (batchIndex === 1 || end === locations.length || batchIndex % 10 === 0) {
            h2kStartupMark("filesystem-generation-batch", {
                completed: end,
                total: locations.length,
                generationMs: Math.round(batchGenerationMs),
                persistenceMs: Math.round(batchSaveMs),
                newlySavedFilesystems: filesystemsToSave.length
            });
        }

        drawFSProgress(end, locations.length);
        drawFSProgress(0, locations.length, 1);
    }
    h2kStartupMark("filesystem-generation-complete", {
        computerCount: locations.length,
        batchCount: batchIndex,
        generationMs: Math.round(totalGenerationMs),
        persistenceMs: Math.round(totalPersistenceMs),
        elapsedMs: Math.round(performance.now() - filesystemGenerationStartedAt)
    });
    console.log("ALL FILESYSTEMS CREATED");
    installDevelopmentTestBridge();
    const quota = await navigator.storage.estimate();
    console.log('Approx total allocated space:', formatBytes(quota.quota));
    console.log('Approx used space:', formatBytes(quota.usage));
    const retaliation = getRetaliationOptions("United States");
    console.log(retaliation);
    loadMap();
}

async function createAllEmails() {
    // email population
    const emailPopulationStartedAt = performance.now();
    const concurrency = 50;
    console.log("Running createAllEmails()")
    for (let i = 0; i < locations.length; i += concurrency) {
        const end = Math.min(
            i + concurrency,
            locations.length
        );

        await Promise.all(
            Array.from(
                { length: end - i },
                (_, j) => populateEmailServers(i + j).then()
            )
        );
        drawFSProgress(end, locations.length, 1);
    }
    // Persist each email-provider filesystem after all accounts and
    // messages have been populated. Each provider has one server node.
    const emailPopulationMs = performance.now() - emailPopulationStartedAt;
    const emailSaveStartedAt = performance.now();
    const emailServerFileSystems = emailProviders
        .map((_, index) => nodes[(index + 1) * 256]?.fileSystem)
        .filter(Boolean);

    await Promise.all(
        emailServerFileSystems.map(fs => fs.save())
    );
    h2kStartupMark("email-population-complete", {
        providerFilesystemCount: emailServerFileSystems.length,
        populationMs: Math.round(emailPopulationMs),
        persistenceMs: Math.round(performance.now() - emailSaveStartedAt),
        totalMs: Math.round(performance.now() - emailPopulationStartedAt)
    });

    const quota = await navigator.storage.estimate();
    console.log('Approx total allocated space:', formatBytes(quota.quota));
    console.log('Approx used space:', formatBytes(quota.usage));
    
    speak(introText0, 0, 20);
    h2kStartupMark("intro-and-first-frame-scheduled");
    requestAnimationFrame(frame);
}

async function saveAllArrays() {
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
    gUsers[3] = JSON.stringify(cast[0].displayLines);
    gUsers[4] = player.t2sVoice;

    await ArrayStorage.saveMany([
        ["map", map],
        ["locations", locations],
        ["passwords", passwords],
        ["cities", cities],
        ["nodes", nodesToSave],
        ["emailProviders", emailProviders],
        ["DNSServers", DNSServers],
        ["DNSKeys", DNSKeys],
        ["gUsers", gUsers],
        ["nukes", nukes]
    ]);
}

async function loadAllArrays() {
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
    const savedBruteJobs = await ArrayStorage.load("bruteJobs");
    if (Array.isArray(savedBruteJobs)) {
        player.bruteWindow = savedBruteJobs;
    }
    h2kStartupMark("resume-array-load-complete", {
        elapsedMs: Math.round(performance.now() - resumeStartedAt),
        nodeCount: nodes.length
    });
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
    cast[0].displayLines = Array.isArray(savedTerminalLines) ? savedTerminalLines : [];

    player.t2sVoice = gUsers[4];
    player.mailWindow = 0;

    // Reload every computer filesystem before announcing that the session resumed.
    for (let i = 0; i < nodes.length; i++) {
        nodes[i].fileSystem = await FileSystem.load(i);
        done++;
        drawFSProgress(done, total);
    }

    h2kStartupMark("resume-filesystem-restore-complete", {
        elapsedMs: Math.round(performance.now() - filesystemRestoreStartedAt),
        filesystemCount: nodes.length
    });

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

    // Active brute jobs are both simulation state and visible aniRect windows.
    // Reattach their saved state only after the world filesystems are ready.
    restoreBruteForceWindows();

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