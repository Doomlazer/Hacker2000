const { test, expect } = require("@playwright/test");

test("filesystem saves and deletes are ordered across instances by node ID", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => typeof FileSystem !== "undefined");

    const result = await page.evaluate(async () => {
        const nodeID = 987654321;
        const originalCommit = H2KContentRepository.commitPreparedBatchUnqueued;
        let releaseFirst;
        let firstEnteredResolve;
        const firstEntered = new Promise(resolve => { firstEnteredResolve = resolve; });
        const gate = new Promise(resolve => { releaseFirst = resolve; });
        let calls = 0;
        H2KContentRepository.commitPreparedBatchUnqueued = async (...args) => {
            calls++;
            if (calls === 1) {
                firstEnteredResolve();
                await gate;
            }
            return originalCommit.apply(H2KContentRepository, args);
        };

        try {
            const older = new FileSystem(nodeID);
            const newer = new FileSystem(nodeID);
            older.createFile("C:\\version.txt", 0, 0, "older");
            newer.createFile("C:\\version.txt", 0, 0, "newer");

            const firstSave = older.save();
            await firstEntered;
            const secondSave = newer.save();
            await Promise.resolve();
            const callsBeforeRelease = calls;
            releaseFirst();
            await Promise.all([firstSave, secondSave]);

            const afterSaves = await FileSystem.load(nodeID);
            const saveValue = afterSaves.readFile("C:\\version.txt");

            const pendingSave = older.save();
            await pendingSave;
            const deletion = FileSystem.delete(nodeID);
            await deletion;
            const afterDelete = await FileSystem.load(nodeID);

            return { callsBeforeRelease, saveValue, existsAfterDelete: afterDelete.existsOnDisk };
        } finally {
            H2KContentRepository.commitPreparedBatchUnqueued = originalCommit;
            releaseFirst();
            await FileSystem.withTransaction("readwrite", store => store.delete(nodeID));
        }
    });

    expect(result.callsBeforeRelease).toBe(1);
    expect(result.saveValue).toBe("newer");
    expect(result.existsAfterDelete).toBe(false);
});
