const { test, expect } = require("@playwright/test");

test("local and remote file commands persist creation, contents, and deletion", async ({ page }) => {
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));

    await page.goto("/?testMode=1");
    await page.waitForFunction(
        () => window.__H2K_TEST__?.isReady(),
        null,
        { timeout: 280000 }
    );

    const credentials = await page.evaluate(() => window.__H2K_TEST__.credentials);
    expect(credentials.local.username).toBe("qa-local");
    expect(credentials.remote.username).toBe("qa-remote");

    const localLogin = await page.evaluate(() => window.__H2K_TEST__.authenticate(0));
    expect(localLogin.authenticated).toBe(true);
    expect(localLogin.accountIndex).toBe(1);

    const remoteLogin = await page.evaluate(() => window.__H2K_TEST__.authenticate(3));
    expect(remoteLogin.authenticated).toBe(true);
    expect(remoteLogin.accountIndex).toBe(1);

    const path = "C:\\QA-PERSISTENCE-TEST.txt";
    const localContent = "H2K filesystem persistence verified after reload for node 0.";
    const remoteContent = "H2K filesystem persistence verified after reload for node 3.";

    for (const [nodeId, content] of [[0, localContent], [3, remoteContent]]) {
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

    expect(await page.evaluate(() => window.__H2K_TEST__.readFilesystemProbe(0))).toBe(localContent);
    expect(await page.evaluate(() => window.__H2K_TEST__.readFilesystemProbe(3))).toBe(remoteContent);

    const remoteLoginAfterReload = await page.evaluate(
        () => window.__H2K_TEST__.authenticate(3)
    );
    expect(remoteLoginAfterReload.authenticated).toBe(true);
    expect(remoteLoginAfterReload.accountIndex).toBe(1);

    for (const nodeId of [0, 3]) {
        const deletion = await page.evaluate(
            ({ nodeId, path }) => window.__H2K_TEST__.runTerminalCommand(nodeId, "DEL " + path),
            { nodeId, path }
        );
        expect(deletion.output).toContain("Deleted file");
    }

    await page.reload();
    await page.waitForFunction(
        () => window.__H2K_TEST__?.isReady(),
        null,
        { timeout: 280000 }
    );
    expect(await page.evaluate(() => window.__H2K_TEST__.filesystemProbeExists(0))).toBe(false);
    expect(await page.evaluate(() => window.__H2K_TEST__.filesystemProbeExists(3))).toBe(false);

    const unexpectedPageErrors = pageErrors.filter(message => message !== "WebGL unavailable");
    expect(unexpectedPageErrors).toEqual([]);
});
