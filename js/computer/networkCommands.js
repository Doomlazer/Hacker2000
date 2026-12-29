// Network session and telephone command handlers for the classic-script terminal runtime.
// Function names remain global to preserve existing command dispatch integration.

function makeSSHKeyToken() {
    if (!window.crypto || typeof window.crypto.getRandomValues !== "function") return null;
    const bytes = new Uint8Array(24);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function getSSHKeyPaths(node, accountIndex) {
    const account = node && node.accounts && node.accounts[accountIndex];
    if (!account) return null;
    const directory = "C:\\Users\\" + account.user + "\\.ssh";
    return {
        directory,
        privateKey: directory + "\\id_rsa",
        publicKey: directory + "\\id_rsa.pub",
        authorizedKeys: directory + "\\authorized_keys"
    };
}

function restrictSSHItemToOwner(node, path) {
    if (!node || !node.fileSystem) return false;
    const item = node.fileSystem.getItem(path);
    if (!item || !item.permissions) return false;
    item.permissions["*"] = {
        read: false,
        write: false,
        delete: false,
        execute: false
    };
    return true;
}

function readSSHKeyPair(node, accountIndex) {
    if (!node || !node.fileSystem) return null;
    const paths = getSSHKeyPaths(node, accountIndex);
    if (!paths) return null;
    try {
        const privateContent = node.fileSystem.readFile(paths.privateKey, accountIndex);
        const publicContent = node.fileSystem.readFile(paths.publicKey, accountIndex);
        if (privateContent === "File not found" || publicContent === "File not found") return null;
        const pair = JSON.parse(privateContent);
        if (pair.format !== "H2K-SSH-SIM-1" || !pair.publicLine ||
            String(publicContent).trim() !== pair.publicLine) return null;
        return pair;
    } catch (error) {
        return null;
    }
}

function hasAuthorizedSSHKey(node, accountIndex, pair) {
    if (!node || !node.fileSystem || !pair) return false;
    const paths = getSSHKeyPaths(node, accountIndex);
    if (!paths) return false;
    try {
        const content = node.fileSystem.readFile(paths.authorizedKeys, 0);
        if (content === "File not found") return false;
        return String(content).split(/\r?\n/).some(line => line.trim() === pair.publicLine);
    } catch (error) {
        return false;
    }
}

function findAuthorizedSSHAccount(sourceNode, sourceAccountIndex, targetNode, requestedUsername = null) {
    const pair = readSSHKeyPair(sourceNode, sourceAccountIndex);
    if (!pair) return null;
    const start = requestedUsername
        ? targetNode.accounts.findIndex(account => account.user === requestedUsername)
        : 0;
    if (requestedUsername && start === -1) return null;
    const end = requestedUsername ? start + 1 : targetNode.accounts.length;
    for (let index = start; index < end; index++) {
        if (hasAuthorizedSSHKey(targetNode, index, pair)) return { accountIndex: index, pair };
    }
    return null;
}

function sshKeygenCommand(win) {
    const node = nodes[player.nodeStack[player.nodeStack.length - 1]];
    const accountIndex = player.authAccountIndex;
    const account = node && node.accounts && node.accounts[accountIndex];
    const paths = getSSHKeyPaths(node, accountIndex);
    if (!account || !paths) {
        win.setText("ssh-keygen: authenticate as a valid account first");
        return;
    }
    const fs = node.fileSystem;
    if (fs.exists(paths.privateKey) || fs.exists(paths.publicKey)) {
        win.setText("ssh-keygen: key files already exist; remove them before generating a replacement");
        return;
    }
    let directoryResult = true;
    if (!fs.exists(paths.directory)) directoryResult = fs.createFolder(paths.directory, accountIndex, accountIndex);
    if (!fs.exists(paths.directory)) {
        win.setText("ssh-keygen: unable to create " + paths.directory + " (" + String(directoryResult) + ")");
        return;
    }

    const keyId = makeSSHKeyToken();
    const privateMaterial = makeSSHKeyToken();
    const publicMaterial = makeSSHKeyToken();
    if (!keyId || !privateMaterial || !publicMaterial) {
        win.setText("ssh-keygen: secure random generation is unavailable in this browser");
        return;
    }
    const fingerprint = "H2K:" + keyId.slice(0, 16);
    const publicLine = "h2k-sim-rsa " + publicMaterial + " " + fingerprint + " " + account.user;
    const pair = {
        format: "H2K-SSH-SIM-1",
        algorithm: "h2k-sim-rsa",
        keyId,
        privateMaterial,
        publicMaterial,
        fingerprint,
        publicLine
    };
    fs.createFile(paths.privateKey, 0, accountIndex, JSON.stringify(pair), accountIndex);
    fs.createFile(paths.publicKey, 0, accountIndex, publicLine + "\n", accountIndex);
    if (!fs.exists(paths.privateKey) || !fs.exists(paths.publicKey)) {
        win.setText("ssh-keygen: failed to write the key pair");
        return;
    }
    // Unix-like defaults: .ssh and the private key are owner-only (0700/0600).
    restrictSSHItemToOwner(node, paths.directory);
    restrictSSHItemToOwner(node, paths.privateKey);
    handleBackgroundPersistence(fs.save(), "SSH key pair save");
    win.setText("Your identification has been saved in " + paths.privateKey +
        "\nYour public key is " + paths.publicKey +
        "\nKey fingerprint: " + fingerprint +
        "\nThis is a simulated SSH key pair for the Hacker2000 world.");
}

function installSSHAuthorizedKey(pending, targetNode, targetAccountIndex) {
    const sourceNode = nodes[pending.sourceNodeId];
    const pair = readSSHKeyPair(sourceNode, pending.sourceAccountIndex);
    if (!pair || pair.keyId !== pending.keyId) {
        return { success: false, message: "ssh-copy-id: the source key pair is no longer available" };
    }
    const paths = getSSHKeyPaths(targetNode, targetAccountIndex);
    if (!paths) return { success: false, message: "ssh-copy-id: target account is unavailable" };
    const fs = targetNode.fileSystem;
    if (!fs.exists(paths.directory)) fs.createFolder(paths.directory, targetAccountIndex, targetAccountIndex);
    if (!fs.exists(paths.directory)) {
        return { success: false, message: "ssh-copy-id: unable to create the target .ssh directory" };
    }
    if (fs.exists(paths.authorizedKeys)) {
        const existing = fs.readFile(paths.authorizedKeys, targetAccountIndex);
        if (String(existing).split(/\r?\n/).some(line => line.trim() === pair.publicLine)) {
            restrictSSHItemToOwner(targetNode, paths.directory);
            restrictSSHItemToOwner(targetNode, paths.authorizedKeys);
            handleBackgroundPersistence(fs.save(), "SSH authorized_keys permission save");
            return { success: true, alreadyInstalled: true, fingerprint: pair.fingerprint };
        }
        fs.appendFile(paths.authorizedKeys, pair.publicLine + "\n", targetAccountIndex);
    } else {
        fs.createFile(paths.authorizedKeys, 0, targetAccountIndex, pair.publicLine + "\n", targetAccountIndex);
    }
    if (!fs.exists(paths.authorizedKeys)) {
        return { success: false, message: "ssh-copy-id: unable to write authorized_keys" };
    }
    // Keep the remote authorization list private to its owning account.
    restrictSSHItemToOwner(targetNode, paths.directory);
    restrictSSHItemToOwner(targetNode, paths.authorizedKeys);
    handleBackgroundPersistence(fs.save(), "SSH authorized_keys save");
    fs.appendFile(targetNode.logFile, gameTimer.formatted() + " - ssh-copy-id installed public key " + pair.fingerprint +
        " for account " + targetNode.accounts[targetAccountIndex].user + "\n", 0);
    handleBackgroundPersistence(fs.save(), "SSH key installation log save");
    return { success: true, alreadyInstalled: false, fingerprint: pair.fingerprint };
}

function sshCopyIdCommand(win, command) {
    if (command.length !== 2 || !command[1].includes("@")) {
        win.setText("Usage: ssh-copy-id USERNAME@IP");
        return;
    }
    const parts = command[1].split("@");
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
        win.setText("Usage: ssh-copy-id USERNAME@IP");
        return;
    }
    const sourceNode = nodes[player.nodeStack[player.nodeStack.length - 1]];
    const sourceAccountIndex = player.authAccountIndex;
    const pair = readSSHKeyPair(sourceNode, sourceAccountIndex);
    if (!pair) {
        win.setText("ssh-copy-id: no key pair found for the current account. Run SSH-KEYGEN first.");
        return;
    }
    const target = nodes.find(node => node && node.ip_address === parts[1] && !node.nuked);
    if (!target) {
        win.setText("ssh-copy-id: host not found or unavailable");
        return;
    }
    const accountIndex = target.accounts.findIndex(account => account.user === parts[0]);
    if (accountIndex === -1) {
        win.setText("ssh-copy-id: target account does not exist");
        return;
    }
    if (hasAuthorizedSSHKey(target, accountIndex, pair)) {
        win.setText("ssh-copy-id: public key is already installed for " + target.accounts[accountIndex].user);
        return;
    }

    beginSSHAuthSession();
    player.nodeStack.push(target.id);
    player.pendingAuth = {
        kind: "ssh-copy-id",
        accountIndex,
        sourceNodeId: sourceNode.id,
        sourceAccountIndex,
        keyId: pair.keyId
    };
    player.authAccountIndex = accountIndex;
    player.askedForName = false;
    player.askedForPwd = true;
    win.authTries = 0;
    logSSH(win);
    attachNode(win, target);
    win.setProxyText();
    win.setText(target.ip_address + ": Enter password to install the SSH public key for " + target.accounts[accountIndex].user);
}

function sshCommand(win, command) {
    if (player.proxyWindow.length < 1) spawnProxyWin(win);
    win.setText("Connecting...", false);

    if (command.length < 2) {
        win.setText(`ssh - OpenSSH remote login client\n\n\\tssh [ip address]\n\\tssh [user]@[ip address]\n\nex. ssh jdoe@198.51.100.5`);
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

    const sourceNode = nodes[player.nodeStack[player.nodeStack.length - 1]];
    const sourceAccountIndex = player.authAccountIndex;
    // Match the requested remote login name exactly. Without USER@IP, player.tryAuthName
    // is the local account name, matching ordinary SSH's default username behavior.
    const keyMatch = findAuthorizedSSHAccount(sourceNode, sourceAccountIndex, target, player.tryAuthName);
    beginSSHAuthSession();
    player.nodeStack.push(target.id);
    player.pendingAuth = { kind: "ssh" };
    player.askedForName = false;
    player.askedForPwd = false;
    logSSH(win);
    attachNode(win, target);
    win.setProxyText();

    if (keyMatch) {
        const account = target.accounts[keyMatch.accountIndex];
        setCurrentAuthAccount(keyMatch.accountIndex);
        target.lastAuthAccount = keyMatch.accountIndex;
        player.pendingAuth = null;
        logSSHAuthentication(win, target, account, "publickey");
        win.setText("Welcome, " + account.user + " (authenticated using SSH public key " + keyMatch.pair.fingerprint + ")");
        return;
    }

    const cachedAccounts = Array.isArray(target.compromisedAccounts) ? target.compromisedAccounts : [];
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

    const accountIndex = target.accounts.findIndex(account => account.user === player.tryAuthName);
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
