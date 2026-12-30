async function commandHandler(win, mal = false) {
    const rawInput = String(win.inputStr || "").trim();
    const command = rawInput.split(" ").filter(Boolean);
    win.inputStr = "";

    // user typed nothing
    if (command.length < 1) {
       command.push("");
    }

    if (!handleAuthenticationInput(win, command)) {
        let bin;
        if (mal) {
            // run on player's computer as root
            bin = nodes[0].fileSystem.list("C:\\System\\bin\\", 0, false);
        } else {
            bin = win.node.fileSystem.list("C:\\System\\bin\\", player.authAccountIndex, false);
        }

        /*let fs = win.node.fileSystem;
        console.log("fs:", fs)
        console.log("fs.root.folders:", fs.root.folders);
        console.log("fs.root.folders[System]:", fs.root.folders["System"]);
        console.log(
            "SYSTEM KEYS:",
            Object.keys(fs.root.folders)
        );*/

        bin = bin.split("\n");
        bin = bin.slice(1);
        const commandName = command[0].toLowerCase();

        // Add the two new SSH utilities lazily to existing saved worlds. Older
        // filesystems are returned unchanged by createFS(), so creation-time
        // installation alone would leave these commands unavailable in saves.
        if (["ssh-keygen", "ssh-copy-id"].includes(commandName) && !bin.includes(commandName)) {
            const commandFS = mal ? nodes[0].fileSystem : win.node.fileSystem;
            commandFS.createFile("C:\\System\\bin\\" + commandName, 0, 0, "H2K system utility", 0);
            bin.push(commandName);
            handleBackgroundPersistence(commandFS.save(), "SSH utility compatibility install");
        }

        //console.log("bin: " + bin)

        // for the commands, first check the node's bin folder 
        // to see if the command exists on the system
        //console.log("Available commands: " + bin);
        if (bin.includes(command[0].toLowerCase()) || command[0].toLowerCase() == 'deleteall' || command[0].toLowerCase() == 'mal') {
            switch (command[0].toLowerCase()) {
                case 'deleteall':
                    // Stop the frame loop from recreating standalone brute-job
                    // checkpoints while the whole database is being deleted.
                    H2K_PERSISTENCE_DISABLED = true;
                    H2K_BRUTE_SAVE_DISABLED = true;
                    if (player && Array.isArray(player.bruteWindow)) {
                        player.bruteWindow = [];
                    }
                    // Drain admitted filesystem/content saves before deleting the
                    // database. The persistence gate was closed synchronously above,
                    // so no new filesystem operation can enter after this snapshot.
                    await FileSystem.drainPersistence();
                    await H2K_BRUTE_SAVE_PROMISE.catch(() => {});
                    const request = indexedDB.deleteDatabase("VirtualFileSystemDB");
                    request.onsuccess = () => {
                        win.setText("Database deleted");
                    };
                    request.onerror = (event) => {
                        win.setText("Failed to delete database:", event.target.error);
                    };
                    request.onblocked = () => {
                        win.setText("Deletion blocked — close all connections/tabs using the database.");
                    };
                    break;
                case 'nuke':
                    nukeCommand(win, command);
                    break;
                case 'ms':
                    minesweeperCommand(win, command);
                    break;
                case 'mail':
                    mailCommand(win);
                    break;
                case 'help':
                    // display help file
                    helpCommand(win);
                    break;
                case 'deck':
                    // display help file
                    deckCommand(win, command);
                    break;
                case 'date':
                    // print current date/time
                    dateCommand();
                    break;
                case 'clock':
                    // print current date/time
                    clockCommand();
                    break;
                case 'fullscreen':
                    // toggle fullscreen
                    fullscreenCommand(win);
                    break;
                case 'exit':
                    // close connection to system
                    exitCommand(win);
                    break;
                case 'ulist':
                    // list users
                    ulistCommand(win);
                    break;
                case 'audio':
                    // audio player
                    audioCommand(win, command);
                    break;
                case 'touch':
                    touchCommand(win, command);
                    break;
                case 'write':
                    writeCommand(win, rawInput);
                    break;
                case 'del':
                    deleteFileCommand(win, command);
                    break;
                case 'read':
                    // read files in scrolling window
                    readCommand(win, command);
                    break;
                case 'cd':
                    // change directory
                    cdCommand(win, command);
                    break;
                case 'ls':
                    // list dir contents
                    lsCommand(win, command);
                    break;
                case 'pwd':
                    // print working dir
                    pwdCommand(win);
                    break;
                case 'ssh':
                    // ssh [ip_address] or ssh [user@ip_address]
                    sshCommand(win, command);
                    break;
                case 'ssh-keygen':
                    sshKeygenCommand(win);
                    break;
                case 'ssh-copy-id':
                    sshCopyIdCommand(win, command);
                    break;
                case 'hangup':
                    // end a DIAL'd call
                    hangupCommand(win);
                    break;
                case 'dial':
                    // dial a phone number
                    dialCommand(win, command);
                    break;
                case 'map':
                    // map functions
                    mapCommand(win, command);
                    break;
                case 'clear':
                    // reset display text
                    clearCommand(win);
                    break;
                case 'su':
                    // super user escallation (might need work)
                    suCommand(win, command);
                    break;
                case 'scan':
                    // scan country for nodes
                    scanCommand(win, command);
                    break;
                case 'reg':
                    // show registerd user
                    regCommand(win);
                    break;
                case 'setparam':
                    setParamCommand(win, command);
                    break;
                case 'speak':
                    speakCommand(win, command);
                    break;
                case 'brute':
                    brutecCommand(win, command);
                    break;
                case 'dnslookup':
                    lookupDNSCommand(win, command);
                    break;
                case 'mal':
                    malCommand(win, command);
                    break;
                default:
                    win.text = `ERROR: ${command[0]} - Unknown Command`;
                    win.setText(win.text);  
            }
        } else {
            if (command[0].length < 1) {
                win.text = 'SYNTAX ERROR: No command';
            } else {
                win.text = `ERROR: ${command[0]} - Command does not exist on system`;
            }
            
            win.setText(win.text);
        }
    }

    // Persist the transcript and player/world state before the Enter-key
    // handler completes. This closes the refresh race left by fire-and-forget
    // command saves. DELETEALL intentionally removes the database instead.
    if (command[0].toLowerCase() !== "deleteall") {
        await handleBackgroundPersistence(saveAllArrays(), "World state command save");
    }
}

function helpCommand(win) {
    let text = `███╗   ███╗ █████╗ ██╗      █████╗  ██████╗
████╗ ████║██╔══██╗██║     ██╔══██╗██╔═████╗
██╔████╔██║███████║██║     ███████║██║██╔██║
██║╚██╔╝██║██╔══██║██║     ╚════██║████╔╝██║
██║ ╚═╝ ██║██║  ██║███████╗     ██║╚██████╔╝
╚═╝     ╚═╝╚═╝  ╚═╝╚══════╝     ╚═╝ ╚═════╝
Mal90 Operations Manual
        
        --==ALL CREWS WELCOME==--
        **%%N0JNGl3N0L1f3%%** 
        R.I.P PheakySmurph & J0nnyK4t   
        
        SINCE EVERYTONE KEEPS AKSING: type SPEAK to toggle off the dam voice!

        Mal90 Operating System
        by V1d30Dr0m3, 
        Forked from TonyOS v2.309.1
        
        In addition to dumb terminal functionality, the Mal90 includes several t00lz to facilitate network scanning and account cracking. The TonySoft registration lock has been disabled since v0.1134.777 when the authentication servers were abandoned and promising your f1rst b0rn to KleptOS was no longer required thanks to this hand decompiled fork! PRAISE $TONY$. Use mousewheel to scroll document text  

        Interpreter Version 1.001.064
        December 1992
        
        \tCapitalization is now generally ignored
        \tTab Completion is nearly adequate
        \tAdded four digits year complyance
        \tUpdated command documentation

        Known Bugs:

        \tWindow priority is still broken sometimes
        \tTab Completion is not quite adequate
        
        \"...like a hammer, a computer is just a tool; The morality of its use is determined by the individu4l.\"\n\t\t\t\t\t- CMOTDibblersDistant2ndCousin
        
        
        COMMANDS

        The commands installed on a computer can typically be found in the C:\\System\\bin folder. Use LS C:\\System\\bin to list its contents. Commands must be installed in this folder to be run. Valid programs outside this folder will not be executed.

        
        NAVIGATING THE FILESYSTEM AND BASIC FEATURES
        
        Like most OSes, there are several commands available for traversing the file system.
        
        PWD - Print working directory. lists the current directory.

        LS [path] - list folder contents. Use LS -a to show file and folder attributes. LS defaults to the PWD, but LS [path] can be used as well.
        
        CD [path or folder] - Change Directory. Paths in MalOS do not need to include C:\\ and default to the PWD. Use CD .. to move up one level.
        
        EXIT - Disconnect the most recent SSH hop. If no remote SSH hop is active, EXIT closes the terminal window. Close the browser to exit the game.

        TOUCH [path] - Create an empty file. Does not overwrite existing files.

        WRITE [path] [text] - Replace file contents. Text may contain spaces.

        DEL [path] - Delete a file. DEL does not delete directories.

        READ [path/to/file] - Opens the file in a scrollable reader window such as this one. Double-click to close.
        
        HELP - Opens this file in a READ window.

        DATE - Prints the current date and time.

        CLOCK - Opens the digital clock window.

        SPEAK - Toggle Text2Speach reading of command output. Use SPEAK [path/to/file] to speak text files. SPEAK SET sets the last used voice. SPEAK RESET selects a random voice each command.

        ULIST - List computer user accounts.

        REG - Show computer registation info.

        AUDIO - Start the audio player with a random track from the default playlist. The default playist includes real links to Archive.org and the games ability to stream audio is dependant on the hope that their servers aren't overloaded. Consider donating to Archive.org

        AUDIO [URL] - Paste in a real world link to stream your own audio into the game. URLs are added to the playlist if not already.

        FULLSCREEN - Toggle fullscreen.

        CLEAR - Clear all text from the terminal window.

        THE MAP

        One of the many unique features of the Mal90 is the world MAP which can graphically represent several different data sets. Click to drag. Zoom with mousewheel. The selected country is highlighted in color. M4p now shows active SSH and BRUTE c0nn3cti0ns.

        MAP - displays MAP help info.
        
        MAP CITY - Toggles the display of global cities. Cities are filtered by a city population threshold. Default threshold is 100k.

        MAP NODE - Toggles the display of discovered network nodes.

        MAP POP - Resets the city population filter to zero. Use MAP POP [threshold] to set the desired value.

        MAP ZOOM - Set the map zoom level with MAP ZOOM [level].

        MAP RESET - Re-center the map and restore its default zoom scale of 5.

        REMOTE CONNECTIONS

        DNSLOOKUP [domain] - Translate domain to IP address using the configurted DNS server.
        
        SSH - Secure Shell tunnel. Use SSH [IP] or SSH [USERNAME@IP]. SSH [IP] first tries public-key authentication for the local account's username, then reuses a previously authenticated account with cached credentials when available; otherwise it requests a username/password. SSH [USERNAME@IP] checks a key only for that exact remote account. System logs record whether authentication used publickey, a password, or cached credentials. Cached credentials are separate from SSH public-key authentication.

        SSH-KEYGEN - Generate a simulated SSH public/private key pair for the current account in its .ssh directory.

        SSH-COPY-ID [USERNAME@IP] - Authenticate with the target account's password, install your public key in its authorized_keys file, then return to the source computer. Later SSH logins can use public-key authentication.

        SU [username] - Switch to another account on the current computer. Defaults to root. Root may switch without a password; other users must enter the target account's password. Filesystem permissions follow the active account.\n\n        MAL [COMMAND] - Experimental: MAL checks Mal90's local installed-command list, but many command handlers still use the terminal's attached host/account context. It is not yet a complete local shell.

        DIAL PHONENUMBER - Call a phone number in the simulation. A phone number is required.

        HANGUP - Disconnect active phone call
        

        HACKING & CRACKING

        SCAN - Scans up to 100 undiscovered, non-nuked hosts in the selected country and reports simulated open services. Hosts are added to SCAN QUEUE; repeat SCAN to continue. No network connections are made.

        SCAN REG - Displays registration details for all hosts currently in SCAN QUEUE.
        
        BRUTE [USERNAME]@[IP] - Attempt to brute force crack the user account by cycling through the built-in 10k word password table (TNKS2 D4taL00v3r). Cracked accounts are automatically added 2 the cached SSH authentications so that SSH [IP] will now auto authenicate with the previously cracked credentials. If a match isn't found after trying all 10k passwords it cycles them again, but adding the cycle count number to the end of the password.
        
        BRUTE SCAN - Autorun BRUTE root@[IP] on every IP address in the SCAN QUEUE.

        BRUTE QUIT - K1ll 4ll

        JUST FOR FUN

        DECK - Play solitaire. Hold Command + mouseDrag on any face-up card to reposition the solitaire playfeild. Use DECK to reshuffle.

        DECK LOCK - Toggle whether clicking away from the DECK cards hides them. This command toggles the current state and does not accept ON/OFF arguments; the terminal reports DECK LOCK ON or OFF.

        DECK QUIT - Quits the DECK application. Warning: Progress will not be saved!

        MS - Play Mine Sweeper.  Left-click to uncover, right-click to place flag.

        MS [number] - Start Mine Sweeper with a custom grid size. E.g. MS 10 for a 10 x 10 grid. Must be greater than 0.

        MS QUIT - Kill Mine Sweeper.

        
        THE END

        Remember that a computer has no morals, it only inherits its user's. -V1d30Dr0me on HarbNetBBS ${nodes[locpnum].ip_address}

        SHOUTS TO FZ (l337) AND SPR3

        Yo, Vid30Dr0mE, your documentation was sh1t n i had to rewrite h4lf of it becuse it didnt work how u described. I added DELETEALL command which will wipe everything.
        \t\t\t- X3RX3S v1.001.065 Aug 1994
        `;
    spawnReadWin(win, text);
    
    if (player.t2s) {
        speak(text.slice(268));
    }
}

function dateCommand() {
    cast[0].setText(gameTimer.formatted());
}

function clockCommand() {
    spawnClock();
    cast[0].setText("Launching Clock app...");
}

function fullscreenCommand(win) {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
        cast[0].setText("Entering Fullscreen...");
    } else {
        document.exitFullscreen();
        cast[0].setText("Exiting Fullscreen...");
    }
    doResize();
    mapXOff = getWidth()/2;
    mapYOff = getHeight()/2;
    mapSteps = 0;
    mapInc = 0;
    mapCitiesSteps = 0;
    mapNodeSteps = 0;
    mapNodeStackSteps = 0;
}

function exitCommand(win) {
    win.setText("Goodbye..."); // never displayed
    if (player.nodeStack.length > 1) {
        const stack = player.nodeStack;
        const node = nodes[stack[stack.length - 1]];
        node.lastAuthAccount = -1;
        logSSHDisconnect(win);

        stack.pop();
        restorePreviousAuthSession();
        attachNode(win, nodes[stack.length - 1]);
        win.setProxyText();
    } else {
        win.toOpen = false;
        win.delete = true;
    }
}

function ulistCommand(win) {
    // list all users on computer
    let stack = player.nodeStack;
    let node = nodes[stack[stack.length-1]];
    let str = "Users: ";
    for (let i = 0; i < node.accounts.length; i ++) {
        str += node.accounts[i].user;
        if (i < node.accounts.length-1) {
            str += ", ";
        }
    }
    win.setText(str);
}

function audioCommand(win, command) {
    if (player.musicOn && command[1] == "stop") {
        player.musicOn = false;
        win.setText("Stopping Music audio...");
        backgroundMusic[0].audio.pause();
    } else {
        player.musicOn = true;
        console.log(player.audioPlayer)
        if (player.audioPlayer == 0) {
            spawnAudioWin(win, command);
        }
        //console.log(command)
        if (command.length > 1) {
            // pass user provided url
            if (command[1].length > 0) {
                playMusic(win, command[1]);
            }
        } else {
            // pick random
            playMusic(win);
        }
    }
}



function clearCommand(win) {
    // clear everything but the prompt character usually
    win.displayLines = [];
    win.displayLines.push(win.promptChar);
}

function suCommand(win, command) {
    const node = nodes[player.nodeStack[player.nodeStack.length - 1]];
    if (!node || !Array.isArray(node.accounts)) {
        win.setText("su: account database unavailable");
        return;
    }
    if (command.length > 2) {
        win.setText("Usage: su [username]");
        return;
    }

    const username = command.length === 1 ? "root" : command[1];
    const targetIndex = node.accounts.findIndex(
        account => account.user === username
    );
    if (targetIndex === -1) {
        win.setText("su: user '" + username + "' does not exist");
        return;
    }

    const currentIndex = player.authAccountIndex;
    const targetAccount = node.accounts[targetIndex];
    if (targetIndex === currentIndex) {
        win.setText("Already running as " + targetAccount.user);
        return;
    }

    if (currentIndex === 0) {
        const previousAccount = node.accounts[currentIndex];
        setCurrentAuthAccount(targetIndex);
        logSUSwitch(node, previousAccount, targetAccount);
        win.setText("Switched to " + targetAccount.user);
        return;
    }

    if (!Number.isInteger(currentIndex) || currentIndex < 0) {
        win.setText("su: authenticate to this computer first");
        return;
    }

    player.pendingAuth = { kind: "su", accountIndex: targetIndex };
    player.askedForName = false;
    player.askedForPwd = true;
    win.authTries = 0;
    win.setText("Password for " + targetAccount.user + ":");
}

function setParamCommand(win, command) {
    // probably needs improvement 
    // move some params out of animation window at least

    // list all available params
    if (command[1].toLowerCase() == "list") {
        win.text = "";
        for (var key in this) {
            if (win.hasOwnProperty(key)) {
                win.text += key + ", ";
            }
        }
        win.setText(win.text);
    }

    if  (typeof this[command[1]] == "boolean") {
        if (command[2].toLowerCase() == "true") {
            this[command[1]] = true;
        } else {
            this[command[1]] = false;
        }
        win.setText(`RESULT [${command[1]}] is ${this[command[1]]}`);
    } else if (typeof this[command[2]] == "number") {
        // convert numbers from string
        this[command[1]] = Number(command[2]);
        win.setText(`RESULT [${command[1]}] is ${this[command[1]]}`);
    } else {
        this[command[1]] = command[2];
        win.setText(`RESULT [${command[1]}] is ${this[command[1]]}`);
    }
}

function speakCommand(win, command){
    if (command.length < 2) {
        if (player.t2s) {
            player.t2s = false;
            window.speechSynthesis.cancel();
        } else {
            player.t2s = true;
        }
        win.setText(`Text2Speach is now ${player.t2s}`);
    } else {
        player.t2s = true;
        if (command[1].toLowerCase() == "reset") {
            player.t2sVoice = -1;
            let str = `Random voice mode...` + 
            win.setText(str);
        } else if (command[1].toLowerCase() == "set") {
            const voices = window.speechSynthesis.getVoices();
            player.t2sVoice = player.t2sLast;
            let v = voices[player.t2sVoice];
            let strF = `SPEAK voice set to ${v.name}...`; 
            win.setText(strF);
        } else {
            let fs = win.node.fileSystem;
            let str = `speaking file [${command[1]}]...` + 
                        fs.readFile(command[1], player.authAccountIndex);
            win.setText(str);
        }
        
    }
}

function lookupDNSCommand(win, command, internal = false) {
    // work in progess
    if (command.length != 2) {
        win.text = `DNSLookUp - Returns the IP address of a specified domain

                    \tDNSLookUp [domain]

                    example - DNSLookUp ${emailProviders[getRandInt(emailProviders.length)]}`
        win.setText(win.text);
    } else {
        let domain = command[1].toLowerCase(); 
        let DNSIP;
        if (win.dns) {
            DNSIP = win.dns;   
        } else {
            DNSIP = win.node.dns[0];
        }
        let notFound = true;
        for (let i = 0; i < locations.length; i++) {
            if (DNSIP == nodes[i].ip_address) {
                let DNSKeys = nodes[i].fileSystem.readFile('C:\\System\\DNS\\entries.txt', player.authAccountIndex)
                //console.log("DNSIP ",DNSIP, "DNSKeys",DNSKeys, "node ", i, nodes[i])
                DNSKeys = JSON.parse(DNSKeys);
                //console.log("JSON.parse(DNSKeys)[domain] " + DNSKeys[domain]);
                if (Object.hasOwn(DNSKeys, domain) && DNSKeys[domain] !== undefined) {
                    if (internal) {
                        notFound = false;
                        return DNSKeys[domain];
                    } else {
                        win.text = DNSKeys[domain];
                        win.setText(win.text);
                    }
                } else {
                    if (!internal) {
                        win.text = `Domain ${command[1]} not found.`;
                        win.setText(win.text);
                    }
                }
                notFound = false;
            }
        }
        if (notFound) {
            console.log("Not found")
            win.text = `DNS Server ${DNSIP} did not respond`;
            win.setText(win.text);
        }
    }
}

function malCommand(win, command) {
    command.shift();
    command = command.join(" ");
    win.text = `Running command \"${command}\" on mal90`;
    win.setText(win.text, false);
    win.inputStr = command;
    commandHandler(win, true);
}

function deckCommand(win, command) {
    if (command.length > 1) {
        if (command[1].toLowerCase() == "quit") {
            purgeCardWindow();
            cast[0].setText("Deleted Cards");
            player.cWon = false;
        } else if (command[1].toLowerCase() == "lock") {
            if (player.cLock) {
                player.cLock = false;
                cast[0].setText("DECK LOCK OFF");
            } else {
                player.cLock = true;
                cast[0].setText("DECK LOCK ON"); 
            }
        } else {
            cast[0].setText("DECK Error: Unknown option " + command[1]);
        }
    } else {
        purgeCardWindow();
        initSolitaire();
    }
}

function mailCommand(win) {
    if (player.mailWindow == 0) {
        player.mailWindow = spawnMailWin(win.node.dns[0]);
        win.setText("Loading eMail client...");
    } else {
        win.setText("eMail client already open...");
    }
}

function minesweeperCommand(win, command) {
    let s = 20;
    if (
        typeof parseInt(command[1]) == "number" &&
        !isNaN(parseInt(command[1])) &&
        parseInt(command[1]) > 0
    ) {
        s = parseInt(command[1]);
    }
    let diff;
    if (player.minesweeperWindow === 0) {

        let p = player.minesweeperWindow
        if (p.lastDiff === undefined){
            p.lastDiff = 0;
        }
        diff = p.lastDiff;
        
    }
    if (
        typeof parseInt(command[2]) == "number" &&
        !isNaN(parseInt(command[2])) &&
        parseInt(command[2]) > -1
    ) {
        diff = parseInt(command[2]);
        if (player.minesweeperWindow === 0) {
            player.minesweeperWindow.lastDiff = diff;
        }
    } else {
        if (player.minesweeperWindow !== 0) {
            diff = player.minesweeperWindow.lastDiff
        } else {
            diff = 0;
        }
    }
    
    if (command.length > 1) {
        if (command[1].toLowerCase() == "quit") {
            const indexC = cast.indexOf(player.minesweeperWindow);
            if (indexC > -1) {
                cast.splice(indexC, 1);
            }
            player.minesweeperWindow = 0;
            win.setText("Closing MineSweeper app...");
            return;
        }
        if (player.minesweeperWindow === 0) {
            player.minesweeperWindow = spawnMineSweeperWin(s, diff);
        } else {
            mineInit(player.minesweeperWindow, s, diff);
        }
    } else {
        if (player.minesweeperWindow === 0) {
            player.minesweeperWindow = spawnMineSweeperWin(s, diff);
        } else {
            mineInit(player.minesweeperWindow, s, diff);
        }
    }

    if  (player.minesweeperWindow.lastDiff == 0) {
        win.setText(`MineSweeper size ${s} and randomn number of mines`);
    } else {
        win.setText(`MineSweeper size ${s} and W*H*(${diff}/100) mines`);
    }
    //console.log("diff ", diff, ", lastDiff ", player.minesweeperWindow.lastDiff)
}

function nukeCommand(win, command) {
    //console.log(typeof player.selectedCity)
    if (typeof player.selectedCity === "undefined") {
        win.text = `No location selected, a destination is required...`
        win.setText(win.text, false);
        const n = new Nuke(cities[1], cities[0], gameTimer.elapsed())
        win.text = `ICBM launched at ${cities[0].name},${cities[0].country}`
        win.setText(win.text);
        /*let r = getRandInt(5)+1;
        win.text = `No location selected, Nuking ${r} random countries...`
        win.setText(win.text, false);
        for (let i = 0; i < r; i++) {
            let r1 = getRandInt(9980);
            if (cities[0].country !== cities[r1].country) {
                barrage(cities[0], cities[r1])
                if (i == r - 1) {
                    win.setText(`Nuking ${cities[r1].name}, ${cities[r1].country}`)
                } else {
                    win.setText(`Nuking ${cities[r1].name}, ${cities[r1].country}`, false)
                }
            }
        }*/
    } else {
        // just nuke one city
        const n = new Nuke(cities[0], player.selectedCity, gameTimer.elapsed())
        win.text = `ICBM launched at ${player.selectedCity.name},${player.selectedCity.country}`
        win.setText(win.text);
    }
}