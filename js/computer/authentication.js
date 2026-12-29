// Interactive SSH username/password authentication for the classic-script terminal runtime.
// Keep authentication state and player-visible responses compatible with the legacy dispatcher.

function handleAuthenticationInput(win, command) {
    // Check if the player is entering a username or password,
    // if not procees the commands
    if (player.askedForName) {
        // check USERNAME
        let notFound = true;
        let stack = player.nodeStack;
        let node = nodes[stack[stack.length-1]];

        // the account name the player entered
        player.tryAuthName = command;

        // try to match an account username
        for (let i = 0; i < node.accounts.length; i++) {
            // this is for setting the players 
            // name at the start of the game
            if (player.unactivated && i == 1) {
                node.accounts[i].user = player.tryAuthName;
            }

            if (node.accounts[i].user == player.tryAuthName) {
                // the entered username was valid, 
                // so ask for pwd next command
                notFound = false;
                player.authAccountIndex = i;
                player.askedForName = false;
                player.askedForPwd = true;
                win.authTries = 0;
                win.text = `${node.ip_address}: Enter password`;
                win.setText(win.text);
            }
        }

        // didn't match any accounts on the system
        if (notFound) {
            win.authTries ++;
            if (win.authTries >= 3) {
                win.setText("Invalid user. Too many attempts\nDisconnected...");
                player.askedForName = false;
                win.authTries = 0;
                logSSHDisconnect(win, node);
                player.nodeStack.pop();
                attachNode(win, nodes[stack.length-1]);
                win.setProxyText();
            } else {
                win.setText("Invalid user. Enter username");
            }
        }
    } else if (player.askedForPwd) {
        // check user entered password

        let stack = player.nodeStack;
        let node = nodes[stack[stack.length-1]];
        let account = node.accounts[player.authAccountIndex];

        player.tryAuthPwd = command;

        // this is for setting the players password 
        // at the start of the game
        if (player.unactivated) {
            account.pwd = player.tryAuthPwd;
            player.unactivated = false;
        }

        // password was correct
        if (account.pwd == player.tryAuthPwd) {
            win.setText(`Welcome, ${account.user}`);
            let str = `${gameTimer.formatted()} - ${nodes[stack[stack.length-2]].ip_address} authenitcated with account ${account.user}\n`
            node.fileSystem.appendFile(node.logFile, str);

            // remember account for future auto authenitcation
            if (!node.compromisedAccounts.includes(player.authAccountIndex)) {
                node.compromisedAccounts.push(player.authAccountIndex);
            }
            if (!player.compromisedComputers.includes(node.ip_address)) {
                player.compromisedComputers.push(node.ip_address);
            }

            // remember who signed in
            node.lastAuthAccount = player.authAccountIndex; 

            // clear fs dir (needed?)
            win.node.fileSystem.changeDirectory("\\"); 

            player.askedForPwd = false;
            win.authTries = 0;
            //notFound = false;
            node.compromisedAccounts.push(player.authAccountIndex);
        } else {
            // wrong password entered
            win.authTries ++;
            if (win.authTries >= 3) {
                win.setText("Invalid password. Too many attempts\nDisconnected...");
                win.authTries = 0;
                player.askedForPwd = false;
                logSSHDisconnect(win);
                player.nodeStack.pop();
                attachNode(win, nodes[stack.length-1]);
                win.setProxyText();
                win.askedForPwd = false;
            } else {
                win.setText("Incorrect. Enter password");
            }
        }
    } else {
        return false;
    }
    return true;
}
