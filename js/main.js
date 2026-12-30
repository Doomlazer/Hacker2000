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
let H2K_STARTUP_PHASE = "Preparing game";

function h2kSetStartupPhase(phase) {
    H2K_STARTUP_PHASE = phase;
    h2kStartupMark("startup-phase-start", { phase });
}

function h2kShowStartupError(phase, error) {
    H2K_GAME_READY = false;
    const screen = document.getElementById("startupErrorScreen");
    const phaseLabel = document.getElementById("startupErrorPhase");
    const summary = document.getElementById("startupErrorSummary");
    const retry = document.getElementById("startupErrorRetry");
    if (!screen || !phaseLabel || !summary || !retry) {
        console.error("[Hacker2000] Startup recovery screen is unavailable.");
        return;
    }

    const message = typeof error?.message === "string" && error.message.trim()
        ? error.message.replace(/\\s+/g, " ").trim().slice(0, 240)
        : "An unexpected error prevented the game from finishing initialization.";
    phaseLabel.textContent = phase || "Unknown startup phase";
    summary.textContent = message;
    retry.onclick = () => window.location.reload();
    screen.hidden = false;
}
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
    return fetch(path).then(response => {
        if (!response.ok) {
            throw new Error(`Unable to load ${label} data (HTTP ${response.status}).`);
        }
        return response.json().catch(() => {
            throw new Error(`Unable to read ${label} data. The server returned invalid JSON.`);
        });
    }).then(data => {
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
    try {
        window.addEventListener('click', doClick);
        window.addEventListener('keydown', doKeyDown);
        window.addEventListener('mousemove', doMouseMove);
        window.addEventListener('mousedown', doMouseDown);
        window.addEventListener('mouseup', doMouseUp);
        window.addEventListener('wheel', doWheel);
        window.addEventListener('resize', doResize);
        window.addEventListener('contextmenu', (e) => e.preventDefault());
        window.addEventListener("paste", (event) => {
            // Match keydown behavior: discard paste input until startup is complete.
            if (!H2K_GAME_READY) return;
            const text = event.clipboardData.getData("text");
            for (let i = 0; i < text.length; i++) {
                cast[0].keyHandler({ key: text[i], isPaste: true });
            }
        });

        doResize();
        mapXOff = getWidth() / 2;
        mapYOff = getHeight() / 2;
        ctx.fillStyle = '#f4eded';

        h2kSetStartupPhase("Checking saved game");
        let hasSavedWorld;
        try {
            hasSavedWorld = await ArrayStorage.exists("cities");
            h2kStartupMark("indexeddb-world-check-complete", { hasSavedWorld });
        } catch (error) {
            h2kStartupMark("world-check-failed", {
                message: error?.message || String(error)
            });
            throw error;
        }

        if (hasSavedWorld) {
            h2kStartupMark("resume-load-start");
            h2kSetStartupPhase("Restoring saved game data");
            try {
                await loadAllArrays();
                h2kStartupMark("resume-load-complete");
            } catch (error) {
                h2kStartupMark("resume-startup-failed", {
                    message: error?.message || String(error)
                });
                throw error;
            }
        } else {
            h2kStartupMark("fresh-world-start");
            h2kSetStartupPhase("Preparing a new game");
            // A fresh world must never inherit standalone brute-force checkpoints
            // left behind by an interrupted/legacy database wipe.
            H2K_BRUTE_SAVE_DISABLED = false;
            H2K_BRUTE_SAVE_LAST_AT = 0;
            try {
                await ArrayStorage.delete("bruteJobs");
            } catch (error) {
                h2kStartupMark("fresh-world-startup-failed", {
                    message: error?.message || String(error)
                });
                throw error;
            }

            // this leads to the mal90 author supposedly :)
            locpnum = getRandInt(999) + 1;
            shuffle(emailProviders);

            try {
                h2kSetStartupPhase("Loading world locations");
                locations = await h2kFetchJson('data/locations.json', 'locations');
                shuffle(locations);
                await loadPasswords();
            } catch (error) {
                h2kStartupMark("fresh-world-startup-failed", {
                    message: error?.message || String(error)
                });
                throw error;
            }
        }
    } catch (error) {
        const failedPhase = H2K_STARTUP_PHASE;
        h2kStartupMark("startup-failed", {
            phase: failedPhase,
            message: error?.message || String(error)
        });
        console.error(`[Hacker2000] Startup failed during ${failedPhase}:`, error);
        h2kShowStartupError(failedPhase, error);
    }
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

