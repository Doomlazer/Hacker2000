// Interactive SSH and SU authentication for the classic-script terminal runtime.
// Account indexes are also the filesystem permission identities on each computer.

function ensureAuthAccountStack() {
    if (!Array.isArray(player.authAccountStack) || player.authAccountStack.length !== player.nodeStack.length) {
        player.authAccountStack = player.nodeStack.map((nodeID, index) => {
            const node = nodes[nodeID];
            if (index === player.nodeStack.length - 1) {
                return Number.isInteger(player.authAccountIndex)
                    ? player.authAccountIndex
                    : (Number.isInteger(node?.authAccountIndex) ? node.authAccountIndex : -1);
            }
            if (Number.isInteger(node?.authAccountIndex)) return node.authAccountIndex;
            if (Number.isInteger(node?.lastAuthAccount) && node.lastAuthAccount >= 0) return node.lastAuthAccount;
            return index === 0 ? 0 : -1;
        });
    }
    return player.authAccountStack;
}

function setCurrentAuthAccount(accountIndex) {
    const authStack = ensureAuthAccountStack();
    if (authStack.length === 0) authStack.push(accountIndex);
    else authStack[authStack.length - 1] = accountIndex;
    player.authAccountIndex = accountIndex;
    const nodeID = player.nodeStack[player.nodeStack.length - 1];
    if (nodes[nodeID]) nodes[nodeID].authAccountIndex = accountIndex;
}

function beginSSHAuthSession() {
    const authStack = ensureAuthAccountStack();
    const currentNode = nodes[player.nodeStack[player.nodeStack.length - 1]];
    if (currentNode) currentNode.authAccountIndex = player.authAccountIndex;
    authStack.push(-1);
    player.authAccountIndex = -1;
}

function restorePreviousAuthSession() {
    if (Array.isArray(player.authAccountStack) && player.authAccountStack.length > 1) {
        player.authAccountStack.pop();
    }
    const nodeID = player.nodeStack[player.nodeStack.length - 1];
    const fallback = Number.isInteger(nodes[nodeID]?.authAccountIndex)
        ? nodes[nodeID].authAccountIndex
        : (Number.isInteger(nodes[nodeID]?.lastAuthAccount) && nodes[nodeID].lastAuthAccount >= 0
            ? nodes[nodeID].lastAuthAccount
            : 0);
    const authStack = Array.isArray(player.authAccountStack) ? player.authAccountStack : [];
    const restored = authStack.length ? authStack[authStack.length - 1] : fallback;
    player.authAccountIndex = Number.isInteger(restored) && restored >= 0 ? restored : fallback;
    if (nodes[nodeID]) nodes[nodeID].authAccountIndex = player.authAccountIndex;
}

function disconnectSSHSession(win, node) {
    logSSHDisconnect(win, node);
    player.nodeStack.pop();
    restorePreviousAuthSession();
    attachNode(win, nodes[player.nodeStack[player.nodeStack.length - 1]]);
    win.setProxyText();
}

function handleAuthenticationInput(win, command) {
    if (player.askedForName) {
        const node = nodes[player.nodeStack[player.nodeStack.length - 1]];
        const username = Array.isArray(command) ? command.join(" ") : String(command);
        player.tryAuthName = username;
        let accountIndex = -1;

        for (let i = 0; i < node.accounts.length; i++) {
            if (player.unactivated && i === 1) node.accounts[i].user = username;
            if (node.accounts[i].user === username) {
                accountIndex = i;
                break;
            }
        }

        if (accountIndex !== -1) {
            player.pendingAuth = player.pendingAuth || { kind: "ssh" };
            player.pendingAuth.accountIndex = accountIndex;
            player.authAccountIndex = accountIndex;
            player.askedForName = false;
            player.askedForPwd = true;
            win.authTries = 0;
            win.setText(node.ip_address + ": Enter password");
        } else {
            win.authTries = (win.authTries || 0) + 1;
            if (win.authTries >= 3) {
                player.askedForName = false;
                win.authTries = 0;
                if (player.nodeStack.length > 1) {
                    player.pendingAuth = null;
                    win.setText("Invalid user. Too many attempts\nDisconnected...");
                    disconnectSSHSession(win, node);
                } else {
                    win.setText("Invalid user. Too many attempts");
                }
            } else {
                win.setText("Invalid user. Enter username");
            }
        }
        return true;
    }

    if (!player.askedForPwd) return false;

    const node = nodes[player.nodeStack[player.nodeStack.length - 1]];
    const pending = player.pendingAuth || {
        kind: player.nodeStack.length > 1 ? "ssh" : "activation",
        accountIndex: player.authAccountIndex
    };
    const accountIndex = Number.isInteger(pending.accountIndex)
        ? pending.accountIndex
        : player.authAccountIndex;
    const account = node.accounts[accountIndex];
    const password = Array.isArray(command) ? command.join(" ") : String(command);
    player.tryAuthPwd = password;

    if (!account) {
        player.askedForPwd = false;
        player.pendingAuth = null;
        win.setText("Authentication failed: account no longer exists.");
        return true;
    }

    if (player.unactivated) {
        account.pwd = password;
        player.unactivated = false;
    }

    if (account.pwd === password) {
        win.authTries = 0;
        player.askedForPwd = false;
        player.pendingAuth = null;

        if (pending.kind === "su") {
            const previousAccount = node.accounts[player.authAccountIndex];
            setCurrentAuthAccount(accountIndex);
            logSUSwitch(node, previousAccount, account);
            win.setText("Switched to " + account.user);
            return true;
        }

        if (pending.kind === "ssh-copy-id") {
            setCurrentAuthAccount(accountIndex);
            node.lastAuthAccount = accountIndex;
            logSSHAuthentication(win, node, account, "password");
            const installResult = installSSHAuthorizedKey(pending, node, accountIndex);

            // ssh-copy-id is a one-shot remote command: return to the source
            // computer after the authorized_keys update, as the real utility does.
            disconnectSSHSession(win, node);

            if (!installResult.success) {
                win.setText(installResult.message);
            } else if (installResult.alreadyInstalled) {
                win.setText("Public key was already installed for " + account.user);
            } else {
                win.setText("Number of key(s) added: 1\\nNow try: ssh " + account.user + "@" + node.ip_address +
                    " (public-key authentication: " + installResult.fingerprint + ")");
            }
            return true;
        }

        setCurrentAuthAccount(accountIndex);
        if (player.nodeStack.length > 1) {
            logSSHAuthentication(win, node, account, "password");
            if (!Array.isArray(node.compromisedAccounts)) node.compromisedAccounts = [];
            if (!node.compromisedAccounts.includes(accountIndex)) node.compromisedAccounts.push(accountIndex);
            if (!Array.isArray(player.compromisedComputers)) player.compromisedComputers = [];
            if (!player.compromisedComputers.includes(node.ip_address)) player.compromisedComputers.push(node.ip_address);
            node.lastAuthAccount = accountIndex;
        }
        if (node.fileSystem && typeof node.fileSystem.changeDirectory === "function") {
            node.fileSystem.changeDirectory("\\", accountIndex);
        }
        win.setText("Welcome, " + account.user);
    } else {
        win.authTries = (win.authTries || 0) + 1;
        if (win.authTries >= 3) {
            win.authTries = 0;
            player.askedForPwd = false;
            player.pendingAuth = null;
            if (pending.kind === "su") {
                win.setText("su: Authentication failure");
            } else if (player.nodeStack.length > 1) {
                win.setText("Invalid password. Too many attempts\nDisconnected...");
                disconnectSSHSession(win, node);
            } else {
                win.setText("Invalid password. Too many attempts");
            }
        } else {
            win.setText(pending.kind === "su" ? "su: Incorrect password. Try again" : "Incorrect. Enter password");
        }
    }
    return true;
}
