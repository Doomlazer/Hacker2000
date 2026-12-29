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
