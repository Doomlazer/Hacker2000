// Network session and telephone command handlers for the classic-script terminal runtime.
// Function names remain global to preserve existing command dispatch integration.

function sshCommand(win, command) {
    if (player.proxyWindow.length < 1) spawnProxyWin(win);
    win.setText("Connecting...", false);

    if (command.length < 2) {
        win.setText(
            `ssh - OpenSSH remote login client\n\n\tssh [ip address]\n\tssh [user]@[ip address]\n\nex. ssh jdoe@198.51.100.5`
        );
        return;
    }

    const address = command[1].split("@");
    const explicitUsername = address.length > 1;
    const ip = explicitUsername ? address.slice(1).join("@") : address[0];
    player.tryAuthName = explicitUsername ? address[0] : player.uName;

    const target = nodes.find(node => node && node.ip_address === ip && !node.nuked);
    if (!target) {
        win.setText("Unable to open a connection or host does not exist.");
        return;
    }

    beginSSHAuthSession();
    player.nodeStack.push(target.id);
    player.pendingAuth = { kind: "ssh" };
    player.askedForName = false;
    player.askedForPwd = false;
    logSSH(win);
    attachNode(win, target);
    win.setProxyText();

    const cachedAccounts = Array.isArray(target.compromisedAccounts)
        ? target.compromisedAccounts
        : [];

    if (!explicitUsername && cachedAccounts.length > 0) {
        const accountIndex = cachedAccounts.find(index => target.accounts[index]);
        if (Number.isInteger(accountIndex)) {
            const account = target.accounts[accountIndex];
            setCurrentAuthAccount(accountIndex);
            target.lastAuthAccount = accountIndex;
            player.pendingAuth = null;
            logSSHAuthentication(win, target, account, "cached credentials");
            win.setText("Welcome, " + account.user + " (authenticated using cached credentials)");
            return;
        }
    }

    const accountIndex = target.accounts.findIndex(
        account => account.user === player.tryAuthName
    );
    if (accountIndex !== -1) {
        player.pendingAuth = { kind: "ssh", accountIndex };
        player.authAccountIndex = accountIndex;
        player.askedForPwd = true;
        win.setText(target.ip_address + ": Enter password");
    } else {
        player.pendingAuth = { kind: "ssh" };
        player.askedForName = true;
        win.setText(target.ip_address + ": Enter username");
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
