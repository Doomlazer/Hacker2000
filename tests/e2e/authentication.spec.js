const { test, expect } = require("@playwright/test");

test("temporary local and remote QA accounts authenticate and survive reload", async ({ page }) => {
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

    const localLogin = await page.evaluate(
        () => window.__H2K_TEST__.authenticate(0)
    );
    expect(localLogin.authenticated).toBe(true);
    expect(localLogin.accountIndex).toBe(1);

    const remoteLogin = await page.evaluate(
        () => window.__H2K_TEST__.authenticate(3)
    );
    expect(remoteLogin.authenticated).toBe(true);
    expect(remoteLogin.accountIndex).toBe(1);

    await page.evaluate(() => window.__H2K_TEST__.saveWorld());
    await page.reload();
    await page.waitForFunction(
        () => window.__H2K_TEST__?.isReady(),
        null,
        { timeout: 280000 }
    );

    const afterReload = await page.evaluate(
        () => window.__H2K_TEST__.authenticate(3)
    );
    expect(afterReload.authenticated).toBe(true);
    expect(afterReload.accountIndex).toBe(1);

    // WebGLRenderer is currently unused by the active Canvas 2D renderer.
    // Headless Chromium may not provide WebGL; that known fallback error
    // should not mask unrelated page errors in this regression test.
    const unexpectedPageErrors = pageErrors.filter(
        message => message !== "WebGL unavailable"
    );
    expect(unexpectedPageErrors).toEqual([]);
});
