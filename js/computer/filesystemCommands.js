// Filesystem command handlers for the classic-script terminal runtime.
// Function names remain global to preserve existing command dispatch integration.

function getFileCommandTarget(fs, path, userID) {
    const resolvedPath = fs.resolvePath(path);
    const parts = fs.parsePath(resolvedPath);
    if (!Array.isArray(parts) || parts.length === 0) {
        return { error: "A file path is required." };
    }

    const filename = parts.pop();
    let folder = fs.root;
    for (const part of parts) {
        if (!folder || !fs.hasPermission(folder, userID, "execute")) {
            return { error: "Access denied." };
        }
        folder = folder.folders[part];
        if (!folder) return { error: "Directory not found." };
    }

    if (!fs.hasPermission(folder, userID, "write") ||
        (userID !== 0 && folder.attributes.readOnly)) {
        return { error: "Access denied: directory is not writable." };
    }

    return { fs, folder, filename, resolvedPath };
}

function touchCommand(win, command) {
    if (command.length !== 2) {
        win.setText("TOUCH [path] - Create an empty file. Existing files are never overwritten.");
        return;
    }

    const fs = win.node.fileSystem;
    const userID = player.authAccountIndex;
    const target = getFileCommandTarget(fs, command[1], userID);
    if (target.error) {
        win.setText(target.error);
        return;
    }
    if (target.folder.files[target.filename] || target.folder.folders[target.filename]) {
        win.setText("A file or folder with that name already exists.");
        return;
    }

    const result = fs.createFile(target.resolvedPath, 0, userID, "", userID);
    if (result !== true) {
        win.setText(String(result));
        return;
    }

    handleBackgroundPersistence(fs.save(), "TOUCH filesystem save");
    win.setText("Created file " + target.resolvedPath);
}

function writeCommand(win, rawInput) {
    const match = rawInput.match(/^write\s+(?:"([^"]+)"|(\S+))\s+([\s\S]+)$/i);
    if (!match) {
        win.setText("WRITE [path] [text] - Replace a file's contents. Enclose text in quotes if desired.");
        return;
    }

    const path = match[1] || match[2];
    let content = match[3].trim();
    if (content.length >= 2 && content.startsWith('"') && content.endsWith('"')) {
        content = content.slice(1, -1);
    }

    const fs = win.node.fileSystem;
    const userID = player.authAccountIndex;
    const target = getFileCommandTarget(fs, path, userID);
    if (target.error) {
        win.setText(target.error);
        return;
    }

    const file = target.folder.files[target.filename];
    if (!file) {
        win.setText("File not found. Use TOUCH first.");
        return;
    }
    if (!fs.hasPermission(file, userID, "write") ||
        (userID !== 0 && file.attributes.readOnly)) {
        win.setText("Access denied: file is not writable.");
        return;
    }

    const result = fs.writeFile(target.resolvedPath, content, userID);
    if (result !== "File updated") {
        win.setText(String(result));
        return;
    }

    handleBackgroundPersistence(fs.save(), "WRITE filesystem save");
    win.setText("File updated: " + target.resolvedPath);
}

function deleteFileCommand(win, command) {
    if (command.length !== 2) {
        win.setText("DEL [path] - Delete a file. Directories cannot be deleted with DEL.");
        return;
    }

    const fs = win.node.fileSystem;
    const userID = player.authAccountIndex;
    const target = getFileCommandTarget(fs, command[1], userID);
    if (target.error) {
        win.setText(target.error);
        return;
    }

    const file = target.folder.files[target.filename];
    if (!file) {
        win.setText("File not found.");
        return;
    }
    if (!fs.hasPermission(file, userID, "delete") ||
        (userID !== 0 && file.attributes.readOnly)) {
        win.setText("Access denied: file cannot be deleted.");
        return;
    }

    const result = fs.deleteFile(target.resolvedPath, userID);
    if (result !== true) {
        win.setText(result === false ? "File not found." : String(result));
        return;
    }

    handleBackgroundPersistence(fs.save(), "DEL filesystem save");
    win.setText("Deleted file " + target.resolvedPath);
}

function readCommand(win, command) {
    let text;
    let stack = player.nodeStack;
    let node = nodes[stack[stack.length-1]];
    if (command.length > 1) {
        if (command[1].toLowerCase() == "log" ||
            command[1].toLowerCase() == "logs" ||
            command[1].toLowerCase() == "logfile") {
            text = node.fileSystem.readFile(
                node.logFile, player.authAccountIndex
            );
        } else {
            // read [path]
            text = node.fileSystem.readFile(
                command[1], player.authAccountIndex
            );
        }
        if (text == "File not found") {
            win.setText(text);
        } else {
            spawnReadWin(win, text);
        }
    } else {
        text = `READ - read text from a file

                \tread [file || path]

                ex. read Config.cfg

                Note: The command READ LOG will display the system log files from any directory`;
        win.setText(text);
    }
    if (player.t2s) {
        speak(text);
    }

}

function cdCommand(win, command) {
    let fs = win.node.fileSystem;
    win.setText(fs.changeDirectory(command[1], player.authAccountIndex));
}

function lsCommand(win, command) {
    // defaults to current directory if path not supplied
    let bool = false;
    let path = win.node.fileSystem.currectPath;
    if (command.length > 1) {
        // -a shows file details, so does -al because I always type that instead
        if (command[1] == "-a" || command[1] == "-al") {
            bool = true
            if (command.length > 2) {
                path = win.node.fileSystem.resolvePath(command[2]);
            }
        } else {
            path = win.node.fileSystem.resolvePath(command[1]);
        }
    }
    win.setText(win.node.fileSystem.list(path, player.authAccountIndex, bool));
}

function pwdCommand(win) {
    win.setText(win.node.fileSystem.getCurrentDirectory());
}
