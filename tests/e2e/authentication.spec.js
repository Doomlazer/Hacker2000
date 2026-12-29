const { test, expect } = require("@playwright/test");

test("local and remote file commands persist creation, contents, and deletion", async ({ page }) => {
    const pageErrors = [];
    const consoleErrors = [];
    const failedRequests = [];
    page.on("pageerror", error => pageErrors.push({ message: error.message, stack: error.stack }));
    page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
    page.on("requestfailed", request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText }));

    await page.goto("/?testMode=1");
    await page.waitForFunction(
        () => window.__H2K_TEST__?.isReady(),
        null,
        { timeout: 280000 }
    );

    const diagnostics = await page.evaluate(() => ({
        commandHandlerType: typeof window.commandHandler,
        scripts: Array.from(document.scripts, script => ({ src: script.src, type: script.type })),
        commandScriptPresent: Array.from(document.scripts).some(script => script.src.endsWith("/js/computer/computerCommands.js"))
    }));
    console.log("H2K browser diagnostics:", JSON.stringify({ diagnostics, pageErrors, consoleErrors, failedRequests }));

    const credentials = await page.evaluate(() => window.__H2K_TEST__.credentials);
    expect(credentials.local.username).toBe("qa-local");
    expect(credentials.remote.username).toBe("qa-remote");

    const localLogin = await page.evaluate(() => window.__H2K_TEST__.authenticate(0));
    expect(localLogin.authenticated).toBe(true);
    expect(localLogin.accountIndex).toBe(1);

    const remoteLogin = await page.evaluate(() => window.__H2K_TEST__.authenticate(3));
    expect(remoteLogin.authenticated).toBe(true);
    expect(remoteLogin.accountIndex).toBe(1);

    const localPath = await page.evaluate(() => window.__H2K_TEST__.getFilesystemProbePath(0));
    const remotePath = await page.evaluate(() => window.__H2K_TEST__.getFilesystemProbePath(3));
    const localContent = "H2K filesystem persistence verified after reload for node 0.";
    const remoteContent = "H2K filesystem persistence verified after reload for node 3.";

    for (const [nodeId, path, content] of [[0, localPath, localContent], [3, remotePath, remoteContent]]) {
        const touch = await page.evaluate(
            ({ nodeId, path }) => window.__H2K_TEST__.runTerminalCommand(nodeId, "TOUCH " + path),
            { nodeId, path }
        );
        expect(touch.output).toContain("Created file");

        const write = await page.evaluate(
            ({ nodeId, path, content }) => window.__H2K_TEST__.runTerminalCommand(nodeId, "WRITE " + path + " \"" + content + "\""),
            { nodeId, path, content }
        );
        expect(write.output).toContain("File updated");
    }

    await page.evaluate(() => window.__H2K_TEST__.saveWorld());
    await page.reload();
    await page.waitForFunction(
        () => window.__H2K_TEST__?.isReady(),
        null,
        { timeout: 280000 }
    );

    expect(await page.evaluate(path => window.__H2K_TEST__.readFilesystemProbe(0, path), localPath)).toBe(localContent);
    expect(await page.evaluate(path => window.__H2K_TEST__.readFilesystemProbe(3, path), remotePath)).toBe(remoteContent);

    const remoteLoginAfterReload = await page.evaluate(
        () => window.__H2K_TEST__.authenticate(3)
    );
    expect(remoteLoginAfterReload.authenticated).toBe(true);
    expect(remoteLoginAfterReload.accountIndex).toBe(1);

    for (const nodeId of [0, 3]) {
        const deletion = await page.evaluate(
            ({ nodeId, path }) => window.__H2K_TEST__.runTerminalCommand(nodeId, "DEL " + path),
            { nodeId, path: nodeId === 0 ? localPath : remotePath }
        );
        expect(deletion.output).toContain("Deleted file");
    }

    await page.reload();
    await page.waitForFunction(
        () => window.__H2K_TEST__?.isReady(),
        null,
        { timeout: 280000 }
    );
    expect(await page.evaluate(path => window.__H2K_TEST__.filesystemProbeExists(0, path), localPath)).toBe(false);
    expect(await page.evaluate(path => window.__H2K_TEST__.filesystemProbeExists(3, path), remotePath)).toBe(false);

    const unexpectedPageErrors = pageErrors.filter(message => message !== "WebGL unavailable");
    expect(unexpectedPageErrors).toEqual([]);
});
