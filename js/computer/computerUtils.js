



function spawnReadWin(win, text) {
    // a text reader window
    let rw = new aniRect(win.rX1 + (player.readerWindow.length * 20),
                            win.rY1 + (player.readerWindow.length * 20), 
                            win.rXW, win.rYH);
    rw.fontSize = win.readerFontSize;
    rw.acceptInput = false;
    rw.backgroundColor = win.readerBackgroundColor;
    rw.rectColor = win.readerRectColor;
    rw.textColor = win.readerTextColor
    rw.isRounded = win.readerIsRounded;
    rw.hasBoarder = win.readerHasBoarder;
    rw.type = "reader";
    rw.originalText = text;
    cast.push(rw);
    player.readerWindow.push(rw);
    rw.setText(text, false);
    win.setText("Opening...");
}

function spawnCardWin(card, x, y, scale) {
    // a text reader window
    let cw = new aniRect(x,// + (player.cardWindow.length * 20),
                            y,// + (player.cardWindow.length * 20), 
                            100*scale, 140*scale);
    //rw.fontSize = win.readerFontSize;
    cw.acceptInput = false;
    cw.x1 = getWidth();
    cw.y1 = 10;
    cw.backgroundColor = '#fdfdfd';
    cw.rectColor = '#ff0000';
    cw.textColor = '#58e5fa';
    cw.isRounded = false;
    cw.hasBoarder = false;
    cw.type = "card";
    cw.card = card;
    cw.scale = scale;
    cw.targetScale = scale;
    cw.shown = false;
    cw.prevX;
    cw.pervY = 10;
    cw.targetX = x;
    cw.targetY = y;
    cw.childCard = 0;
    cw.parentCard = 0;
    cw.cardLines = cardVector(cw.card, 0, 0, cw.scale);
    cast.push(cw);
    player.cardWindow.push(cw);
    //rw.setText(text, false);
    
    return cw;
}

function spawnAudioWin(win, command) {
    // the audio player window
    let aw = new aniRect(win.aX1, win.aY1, win.aXW, win.aYH);
    aw.fontSize = win.audioFontSize;
    aw.acceptInput = false;
    aw.backgroundColor = win.audioBackgroundColor;
    aw.rectColor = win.audioRectColor;
    aw.textColor = win.audioTextColor
    aw.isRounded = win.audioIsRounded;
    aw.hasBoarder = win.audioHasBoarder;
    aw.type = "audio";
    aw.setText("");
    player.audioPlayer = aw;
    cast.push(aw);
}

function spawnProxyWin(win) {
    // the proxy list window
    let pw = new aniRect(win.pX1, win.pY1, win.pXW, win.pYH);
    pw.fontSize = win.proxyFontSize;
    pw.acceptInput = false;
    pw.backgroundColor = win.proxyBackgroundColor;
    pw.rectColor = win.proxyRectColor;
    pw.textColor = win.proxyTextColor
    pw.isRounded = win.proxyIsRounded;
    pw.hasBoarder = win.proxyHasBoarder;
    pw.type = "proxy";
    cast.push(pw);
    player.proxyWindow.push(pw);
    win.setProxyText();
}

function attachMailFilesystem(mailWindow, fs) {
    Object.defineProperty(mailWindow, "fs", {
        value: fs,
        writable: true,
        configurable: true,
        enumerable: false
    });
}

function loadMailFolders(mailWindow) {
    const fs = mailWindow.fs;
    const username = mailWindow.user;

    const readFolder = folderName => {
        const path = `C:\\Email\\${username}\\${folderName}`;
        const listing = fs.list(path, 0, false);
        const files = listing.split("\n").slice(1)
            .filter(name => name && name !== "(empty)");
        return files.map(name => fs.readFile(path + "\\" + name, 0));
    };

    mailWindow.inbox = readFolder("Inbox");
    mailWindow.mailSelected = mailWindow.inbox.length
        ? JSON.parse(mailWindow.inbox[0])
        : null;
    mailWindow.sent = readFolder("Sent");
    mailWindow.sentMailSelected = mailWindow.sent.length
        ? JSON.parse(mailWindow.sent[0])
        : null;
    mailWindow.authMode = false;
}

function loadPlayerMailbox(mailWindow) {
    const email = locations[0]?.email;
    if (typeof email !== "string" || !email.includes("@")) return false;

    const [username, domain] = email.split("@");
    const providerIndex = emailProviders.indexOf(domain);
    if (providerIndex < 0) return false;

    const providerNode = nodes[(providerIndex + 1) * 256];
    if (!providerNode?.fileSystem) return false;

    mailWindow.host = domain;
    mailWindow.user = username;
    mailWindow.password = "";
    attachMailFilesystem(mailWindow, providerNode.fileSystem);
    loadMailFolders(mailWindow);
    return true;
}

function spawnMailWin(dns) {
    // the email client window
    let mw = new aniRect(player.mX1, player.mY1, player.mXW, player.mYH);
    mw.fontSize = player.mailFontSize;
    mw.acceptInput = true;
    mw.backgroundColor = player.mailBackgroundColor;
    mw.rectColor = player.mailRectColor;
    mw.textColor = player.mailTextColor
    mw.isRounded = player.mailIsRounded;
    mw.hasBoarder = player.mailHasBoarder;
    mw.promptChar = "";
    mw.authMode = false;
    mw.focusNum = 0;
    mw.dns = dns;
    mw.host = "";
    mw.user = "";
    mw.password = "";
    mw.mailSelected = null;
    mw.showSent = false;
    mw.inbox = [];
    mw.sent = [];
    mw.inboxOffset = 0;
    mw.sentOffset = 0;
    mw.type = "mail";
    cast.push(mw);
    mw.text = "";
    if (!loadPlayerMailbox(mw)) {
        mw.setText("Unable to open the player's mailbox. The account or provider filesystem is unavailable.", false);
    }
    return mw;
}

function spawnBruteWin(win, command, ip, user, node) {
    // the ssh brute force cracker
    let i = player.bruteWindow.length;

    let bw = new aniRect(
        player.bX1 + (i * 10),
        player.bY1 + ((i * 20) % (getHeight()/2)),
        player.bXW,
        player.bYH
    );
    bw.fontSize = player.bruteFontSize;
    bw.acceptInput = false;
    bw.backgroundColor = player.bruteBackgroundColor;
    bw.rectColor = player.bruteRectColor;
    bw.textColor = player.bruteTextColor
    bw.isRounded = player.bruteIsRounded;
    bw.hasBoarder = player.bruteHasBoarder;
    bw.type = "brute";
    bw.ip = ip;
    bw.user = user;
    bw.bNode = node.id;
    bw.loops = 0;
    bw.time = gameTimer.timerStart()
    bw.setText(user + "@" + ip);
    bw.tryAuthPwd = 0;

    let notFound = true;
    // try to match an account username
    for (let i = 0; i < node.accounts.length; i++) {
        //console.log(`node.accounts[${i}].user  ` + node.accounts[i].user )
        //console.log(`user ${user}`)
        if (node.accounts[i].user == user) {
            // the entered username was valid, 
            // so ask for pwd next command
            notFound = false;
            bw.authAccountIndex = i;
        }
    }
    if (notFound) {
        win.setText(`User account ${user} not found on ${ip}`);
        win.delete = true
        return;
    }
    bw.cracked = false;
    player.bruteWindow.push(bw);
    cast.push(bw);
    persistBruteJobs(true);
}


function attachNode(window, node) {
    window.node = node;
    window.promptChar = node.promptChar;
    window.text = node.text;
    window.fileSystem = FileSystem[node.id];
}

function doBrute() {
    for (let i = 0; i < player.bruteWindow.length; i++) {
        const c = player.bruteWindow[i];
        if (c.type == "brute" && c.cracked == false && !c.qaResumePaused) {
            //let stack = player.nodeStack;
            let node = nodes[c.bNode];
            if (node.nuked) {
                return;
            }
            let account = node.accounts[c.authAccountIndex];

            c.displayLines = [];

            // test password
            let p;
            if (c.loops > 0) {
                p = passwords[c.tryAuthPwd] + c.loops;
            } else {
                p = passwords[c.tryAuthPwd];
            }
            if (account.pwd == p) {
                c.cracked = true;
                let t = gameTimer.timer(c.time);
                c.text = `${c.user}@${c.ip}
                            ${node.city}, ${node.country}
                            Welcome, ${account.user}
                            Password: ${account.pwd}
                            elapsed: ${t.days}:${t.hours}:${t.minutes}:${t.seconds}`;
                c.setText(c.text, false);
                let str = `${gameTimer.formatted()} - ${c.ip} authenitcated with account ${account.user}\n`
                node.fileSystem.appendFile(node.logFile, str);
                node.compromisedAccounts.push(c.authAccountIndex);
                player.compromisedComputers.push(c.ip);
                //console.log(player.compromisedComputers);
                handleBackgroundPersistence(node.fileSystem.save(), "Brute-force authentication log");
                //console.log(node.fileSystem.readFile(node.logFile))
                c.backgroundColor = '#05a805';
            } else {
                //console.log(`${c.user}@${c.ip}\nTrying ${player.tryAuthPwd}\n(${i} of ${passwords.length})`)
                let t = gameTimer.timer(c.time);
                c.text =`${c.user}@${c.ip}
                        ${node.city}, ${node.country}
                        Trying - ${p}
                        (${c.tryAuthPwd} of ${passwords.length} * ${c.loops})
                        elapsed: ${t.days}:${t.hours}:${t.minutes}:${t.seconds}`;
                
                //c.setText(c.text, false);
                logFailedAuth(c, node, c.user);
                
                c.tryAuthPwd ++;
                if (c.tryAuthPwd >= passwords.length) {
                    c.tryAuthPwd = 0;
                    c.loops ++;
                }   
            }
        }
    }
    if (player.bruteWindow.length > 0) persistBruteJobs();
}

function doCleanLogs() {
    let chunk = 50;
    const end = Math.min(
        player.cleanSegment + chunk,
        locations.length
    );
    for (let i = player.cleanSegment; i < end; i ++ ) {
        let fs = nodes[i].fileSystem;
        //console.log("fs " + fs + " node: " + nodes[i].id)
        let changed = false;
        let j = fs.readFile("C:\\System\\logs\\logs.txt", 0);
        j = j.split("\n");
        while (j.length > 100) {
            j = j.slice(-100);
            console.log("cleaned node: " + i)
            changed = true;
        }
        if (changed) {
            if (j.lenght > 1) {
                j = j.join('\n');
            }
            fs.writeFile("C:\\System\\logs\\logs.txt", j, 0);
            handleBackgroundPersistence(fs.save(), "Log maintenance");
        }
    }
    player.cleanSegment += chunk;
    if (player.cleanSegment > nodes.length) {
        player.cleanSegment = 0;
        player
    }
}

function setWindowPri(win) {
    // PRIORITY
    //if (win.pri != 0) {
        win.pri = cast.length; // set max pri
        // downgrade the others
        for (let i = 0; i < cast.length; i++) {
            if (cast.indexOf(win) != i) {
                cast[i].pri --;
            }
        }
    //}
}


function spawnClock() {
    let cw = new aniRect(
        5,
        5,
        199,
        40
    );
    cw.fontSize = player.msFontSize;
    cw.acceptInput = false;
    cw.backgroundColor = "#0202e3";
    cw.rectColor = "#ececec";
    cw.textColor = "#ffffff";
    cw.isRounded = false;
    cw.hasBoarder = false;
    cw.type = "clock";
    cast.push(cw);
}

function spawnMineSweeperWin(s = 20, diff = 19.77) {
    let msw = new aniRect(
        player.msX1,
        player.msY1,
        s * player.msScale,
        s * player.msScale
    );
    msw.fontSize = player.msFontSize;
    msw.acceptInput = false;
    msw.backgroundColor = player.msBackgroundColor;
    msw.rectColor = player.msRectColor;
    msw.textColor = player.msTextColor
    msw.isRounded = player.msIsRounded;
    msw.hasBoarder = player.msHasBoarder;
    msw.type = "mine";
    msw.msScale = player.msScale;
    msw.x1 = player.msX1;
    msw.y1 = player.msY1;
    msw.lastDiff = diff;
    msw.msW = s;
    msw.msH = s;
    msw.wasDragged = false;
    msw.xDist = 0;
    msw.yDist = 0;
    msw.msBArray = []; // mine locations
    msw.msRArray = []; // revealed or not
    msw.msFArray = []; // player set flags
    msw.msTotalMines = 0;
    msw.msGameOver = false;
    msw.msFlagged = 0;
    cast.push(msw);
    mineInit(msw, s, msw.lastDiff);
    return msw;
}