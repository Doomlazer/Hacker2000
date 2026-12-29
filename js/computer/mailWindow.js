function attachMailFilesystem(mailWindow, fs) {
    Object.defineProperty(mailWindow, "fs", {
        value: fs,
        writable: true,
        configurable: true,
        enumerable: false
    });
}

function loadMailFolders(mailWindow) {
    const fs = mailWindow.fs;
    const username = mailWindow.user;

    const readFolder = folderName => {
        const path = `C:\\Email\\${username}\\${folderName}`;
        const listing = fs.list(path, 0, false);
        const files = listing.split("\n").slice(1)
            .filter(name => name && name !== "(empty)");
        return files.map(name => fs.readFile(path + "\\" + name, 0));
    };

    mailWindow.inbox = readFolder("Inbox");
    mailWindow.mailSelected = mailWindow.inbox.length
        ? JSON.parse(mailWindow.inbox[0])
        : null;
    mailWindow.sent = readFolder("Sent");
    mailWindow.sentMailSelected = mailWindow.sent.length
        ? JSON.parse(mailWindow.sent[0])
        : null;
    mailWindow.authMode = false;
}

function loadPlayerMailbox(mailWindow) {
    const email = locations[0]?.email;
    if (typeof email !== "string" || !email.includes("@")) return false;

    const [username, domain] = email.split("@");
    const providerIndex = emailProviders.indexOf(domain);
    if (providerIndex < 0) return false;

    const providerNode = nodes[(providerIndex + 1) * 256];
    if (!providerNode?.fileSystem) return false;

    mailWindow.host = domain;
    mailWindow.user = username;
    mailWindow.password = "";
    attachMailFilesystem(mailWindow, providerNode.fileSystem);
    loadMailFolders(mailWindow);
    return true;
}

function spawnMailWin(dns) {
    // the email client window
    let mw = new aniRect(player.mX1, player.mY1, player.mXW, player.mYH);
    mw.fontSize = player.mailFontSize;
    mw.acceptInput = true;
    mw.backgroundColor = player.mailBackgroundColor;
    mw.rectColor = player.mailRectColor;
    mw.textColor = player.mailTextColor
    mw.isRounded = player.mailIsRounded;
    mw.hasBoarder = player.mailHasBoarder;
    mw.promptChar = "";
    mw.authMode = false;
    mw.focusNum = 0;
    mw.dns = dns;
    mw.host = "";
    mw.user = "";
    mw.password = "";
    mw.mailSelected = null;
    mw.showSent = false;
    mw.inbox = [];
    mw.sent = [];
    mw.inboxOffset = 0;
    mw.sentOffset = 0;
    mw.type = "mail";
    cast.push(mw);
    mw.text = "";
    if (!loadPlayerMailbox(mw)) {
        mw.setText("Unable to open the player's mailbox. The account or provider filesystem is unavailable.", false);
    }
    return mw;
}
