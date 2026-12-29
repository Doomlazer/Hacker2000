function logSSH(win) {
    let stack = player.nodeStack;
    let destNode = nodes[stack[stack.length-1]];
    let prevNode = nodes[stack[stack.length-2]];
    let destIP = destNode.ip_address;
    let prevIP = prevNode.ip_address;

    // log inbound connection
    let str = `${destNode.id} ${destIP} ${gameTimer.formatted()} - ssh inbound from ${prevIP}\n`
    destNode.fileSystem.appendFile(
        destNode.logFile, str
    );

    // log outbound connection
    str = `${prevNode.id} ${prevIP} ${gameTimer.formatted()} - ssh oubound to ${destIP}\n`
    prevNode.fileSystem.appendFile(
        prevNode.logFile, str
    );
    handleBackgroundPersistence(destNode.fileSystem.save(), "SSH inbound log save");
    handleBackgroundPersistence(prevNode.fileSystem.save(), "SSH outbound log save");
}

function logSSHDisconnect(win) {
    let stack = player.nodeStack;
    let prevNode = nodes[stack[stack.length-1]];
    let destNode = nodes[stack[stack.length-2]];
    let prevIP = prevNode.ip_address;
    let destIP = destNode.ip_address;

    // remote computer
    let str = `${gameTimer.formatted()} - ${destIP} dropped connection\n`
    prevNode.fileSystem.appendFile(
        prevNode.logFile, str
    );
    
    // previous computer on stack
    str = `${gameTimer.formatted()} - disconnected from ${prevIP}\n`
    destNode.fileSystem.appendFile(
        destNode.logFile, str
    );
    handleBackgroundPersistence(prevNode.fileSystem.save(), "SSH disconnect remote log save");
    handleBackgroundPersistence(destNode.fileSystem.save(), "SSH disconnect local log save");
}

function logFailedAuth(win, node, user) {
    let ip = nodes[player.nodeStack[player.nodeStack.length-1]].ip_address;
    let str = `${gameTimer.formatted()} - Failed authenitcation from ${ip} for account ${user}\n`
    node.fileSystem.appendFile(node.logFile, str);
    handleBackgroundPersistence(node.fileSystem.save(), "Failed authentication log save");
}

function logSSHAuthentication(win, node, account, method) {
    const stack = player.nodeStack;
    const sourceNode = nodes[stack[stack.length - 2]];
    const timestamp = gameTimer.formatted();
    const message = timestamp + " - ssh authentication accepted for account " +
        account.user + " using " + method + "\n";

    node.fileSystem.appendFile(node.logFile, message, 0);
    if (sourceNode && sourceNode.fileSystem) {
        sourceNode.fileSystem.appendFile(sourceNode.logFile, message, 0);
        if (typeof sourceNode.fileSystem.save === "function") {
            handleBackgroundPersistence(sourceNode.fileSystem.save(), "SSH authentication source log save");
        }
    }
    if (typeof node.fileSystem.save === "function") {
        handleBackgroundPersistence(node.fileSystem.save(), "SSH authentication destination log save");
    }
}

function logSUSwitch(node, previousAccount, nextAccount) {
    const previousUser = previousAccount ? previousAccount.user : "unknown";
    const nextUser = nextAccount ? nextAccount.user : "unknown";
    const message = gameTimer.formatted() + " - su: " + previousUser +
        " switched to " + nextUser + "\n";

    node.fileSystem.appendFile(node.logFile, message, 0);
    if (typeof node.fileSystem.save === "function") {
        handleBackgroundPersistence(node.fileSystem.save(), "SU session switch log save");
    }
}
