// Network session and telephone command handlers for the classic-script terminal runtime.
// Function names remain global to preserve existing command dispatch integration.

function sshCommand(win, command) {
    // ssh [ip_address] or ssh [user@ip_address]

    // spawn proxy window if one doesn't exist
    if (player.proxyWindow.length < 1) {
        spawnProxyWin(win);
    }
    win.setText("Connecting...", false);
    // searches nodes until ip found and addis it to the connection chain
    if (command.length < 2) {
        // ssh command HELP string
        win.setText(
            `ssh \- OpenSSH remote login client

            \tssh [ip address]
            \tssh [user]@[ip address]
            
            ex. ssh jdoe@198.51.100.5`
        );
    } else {
        let addr = command[1].split("@");
        let ip;

        if (addr.length < 2) {
            // no user provided
            player.tryAuthName = player.uName;
            ip = addr[0];
        } else {
            // user@ip_address provided
            player.tryAuthName = addr[0];
            ip = addr[1];
        }

        // try to find the ip address
        let notFound = true;
        for (let i of nodes) {
            if (ip == i.ip_address) {
                if (!i.nuked) {
                    player.nodeStack.push(i.id);
                    logSSH(win);
                    attachNode(win, nodes[i.id]);
                    win.setProxyText();
                    notFound = false;
                }
            }
        }

        // if the ip_address was found, 
        // then try to find the account
        if (notFound) {
            //console.log("player.lastScanIP: ", player.lastScanIP);
            win.setText("Unable to open a connection or host does not exist.");
        } else {
            let stack = player.nodeStack;
            let node = nodes[stack[stack.length-1]];

            // Auto Auth if no username provided and previously compromised
            if (addr.length < 2 && node.compromisedAccounts.length > 0) {
                // no username was provided so 
                // use the first compromised account
                player.authAccountIndex = node.compromisedAccounts[0];
                let account = node.accounts[player.authAccountIndex].user;
                win.setText(`Auto authenticating ${account}...`, false);
                win.setText(`Welcome, ${account}`);
                node.lastAuthAccount = node.compromisedAccounts[0];
            } else {
                // TESTING ONLY - DELETE
                // Print the account info to console.log()
                console.log("User: " + node.accounts[1].user + ", pwd: " + node.accounts[1].pwd);
                // TESTING ONLY - DELETE

                if (node.accounts.includes(player.tryAuthName)) {
                    // found the username, 
                    // ask for password next input
                    player.askedForPwd = true;
                    win.setText(node.ip_address + ": Enter password");
                } else {
                    // Didn't find the account provided by player, 
                    // so ask for a username again
                    player.askedForName = true;
                    win.setText(node.ip_address + ": Enter username");
                }
            }
        }
    }
}

function hangupCommand(win) {
    setAudioSource("./sfx/phone/click.mp3", phoneAudio);
    win.setText("Disconnected...")
}

function dialCommand(win, command) {
    let samples = ["freesound_community-answering-machine-107318.mp3",
        "freesound_community-answering-machine-beeps-clicks-phone-line-hum-april-95wav-14468.mp3",
        "freesound_community-answering-machine-female-out-of-town-103769.mp3",
        "freesound_community-answering-machine-voice-1-26679.mp3",
        "freesound_community-girl-voice-answering-phone-100740.mp3",
        "freesound_community-phone-outgoing-call-72202.mp3",
        "freesound_community-telephone_-_pick_up_hang_up_01_l_close_r_distant-32416.mp3",
        "gautawa-old-phone-ring-272648.mp3",
        "kave_msri-phone-calling-sfx-333916.mp3",
        "locrpg-911-whats-your-emergency-104104.mp3",
        "freesound_community-noanswer-33477.mp3",
        "lucadialessandro-unavailable-phone-192489.mp3"
    ];
    
    // store the random answer message. 
    // To Do: make numbers and the answer messages persistent
    player.phoneMessage = `./sfx/phone/${samples[getRandInt(samples.length)]}`;
    win.setText(`Dailing... ${command[1]}`);

    // filter non-numbers from dial string
    let number = command[1].replace(/\D/g,'');

    // play dtmf sequence, a short ring, 
    // then the answer message
    playDTMF(number+"rh");
}
