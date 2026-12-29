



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

function attachNode(window, node) {
    window.node = node;
    window.promptChar = node.promptChar;
    window.text = node.text;
    window.fileSystem = FileSystem[node.id];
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
            if (j.length > 1) {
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