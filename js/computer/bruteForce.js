// Brute-force command handling, window creation and per-frame simulation.
// Persistence checkpoints and authentication logging remain in their existing modules.

function brutecCommand(win, command) {
// ssh [ip_address] or ssh [user@ip_address]

    // searches nodes until ip found and addis it to the connection chain
    if (command.length < 2) {
        // brute command HELP string
        win.setText(
            `brute \- Brute force cracker over ssh

            \tbrute [user]@[ip address] - try all 10k passwords in the default password list against root
            \tbrute scan - brute force all results from the SCAN command queue
            \tbrute quit - close all Brute windows
            
            ex. brute jdoe@198.51.100.5`
        );
    } else {
        // auto crack all the last scanned ip addresses
        if (command[1].toLowerCase() == "scan" && player.lastScanIP.length > 0) {
            for (let j = player.lastScanIP.length-1; j > -1; j--) {           
                //console.log("player.lastScanIP: ", player.lastScanIP.length);  
                let notFound = true;
                for (let i of nodes) {
                    if (player.lastScanIP[j] == i.ip_address && !i.nuked) {
                        notFound = false;
                        spawnBruteWin(win, command, player.lastScanIP[j], "root", nodes[i.id]);
                    }
                }
                if (notFound) {
                    console.log("player.lastScanIP: ", player.lastScanIP);
                    win.setText(player.lastScanIP + " Unable to open a connection or host does not exist.");
                } else {
                    if (j == 0) {
                        win.setText("Brutalizing...root@" + player.lastScanIP[j], true);
                    } else {
                        win.setText("Brutalizing...root@" + player.lastScanIP[j], false);
                    }
                    player.lastScanIP.pop();
                }
            }
        } else if (command[1].toLowerCase() == "quit") {
            const windows = closeBruteForceWindows();
            if (windows.length === 0) {
                win.setText("No active brute windows.");
            } else {
                for (let i = 0; i < windows.length; i++) {
                    if (i === windows.length - 1) {
                        win.setText("Stopping brute on " + windows[i].ip);
                    } else {
                        win.setText("Stopping brute on " + windows[i].ip, false);
                    }
                }
            }
        } else {
            let addr = command[1].split("@");

            if (addr.length < 2) {
                // no user provided
                win.setText(
                    `Error - you must supply a user and IP address\nex. brute jdoe@198.51.100.5`
                );
            } else {
                // user@ip_address provided
                win.tryAuthName = addr[0];
                win.ip = addr[1];
            }

            // try to find the ip address
            let notFound = true;
            for (let i of nodes) {
                if (win.ip == i.ip_address) {
                    notFound = false;
                    spawnBruteWin(win, command, win.ip, win.tryAuthName, nodes[i.id]);
                }
            }
            if (notFound) {
                console.log("player.lastScanIP: ", player.lastScanIP);
                win.setText(player.lastScanIP + "Unable to open a connection or host does not exist.");
            } else {
                win.setText("Brutalizing..." + win.user + "@" + win.ip);
                //let stack = player.nodeStack;
                //let node = nodes[stack[stack.length-1]];
                
                // each frame the cracker will try a password
            }
        }
    }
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
    // Brute windows are display-only; do not append the terminal prompt field.
    bw.setText(user + "@" + ip, false);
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
}

function doBrute() {
    for (let i = 0; i < player.bruteWindow.length; i++) {
        const c = player.bruteWindow[i];
        if (c.type == "brute" && c.cracked == false && !c.qaResumePaused) {
            //let stack = player.nodeStack;
            let node = nodes[c.bNode];
            if (node.nuked) {
                continue;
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
