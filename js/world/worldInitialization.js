// World initialization and fresh-world generation.
// Loaded as a classic script to preserve the existing shared-global runtime.

function loadPasswords() {
    h2kSetStartupPhase("Loading password data");
    return h2kFetchJson('data/passwords.json', 'passwords')
        .then(data => data)
        .then(data => passwords = data)
        .then(result => {
            shuffle(passwords);
            return loadCities();
        });
}

function loadCities() {
    h2kSetStartupPhase("Loading city data");
    return h2kFetchJson('data/cities.json', 'cities')
        .then(data => data)
        .then(data => cities = data)
        .then(result => {
            //console.log(cities);
            shuffle(cities);

            return loadNodes();
        });
}

function loadNodes() {
    h2kSetStartupPhase("Loading computer records");
    return h2kFetchJson('data/nodes.json', 'nodes')
        .then(data => data)
        .then(data => nodes = data)
        .then(result => {
            shuffle(nodes);

            // Discovery state applies to every node, including entries without
            // a corresponding location record in the generated world dataset.
            for (const node of nodes) {
                node.discovered = false;
                delete node.dicovered;
            }

            ip_addresses = generateIPs();
            shuffle(ip_addresses);

            player = new Player("Robort Copeland");
            locations[0].homeowner = player.name;
            //player = new user(prompt("enter player name:"));
            //player.askedForName = true;
            gUsers.push(player);

            // need to update node info for the time being. 
            // To Do: Update the json instead
            h2kSetStartupPhase("Preparing world records");
            const worldPreparationStartedAt = performance.now();
            h2kStartupMark("world-record-preparation-start", {
                nodeCount: nodes.length,
                locationCount: locations.length
            });
            for (let i = 0; i < locations.length; i++) {
                let node = nodes[i];
                let city = cities[i];

                node.id = i;
                node.ip_address = ip_addresses[i];
                locations[i].id = i;
                locations[i].network.ipv4 = ip_addresses[i];
                locations[i].address.city = city.name;
                locations[i].address.country = city.country;
                node.city = city.name;
                node.country = city.country;
                node.latitude = city.lat;
                node.longitude = city.lon;
                node.fileSystem = [];
                node.dns = [];
                node.dns.push(DNSServers[getRandInt(DNSServers.length-1)]);
                node.dns.push(DNSServers[getRandInt(DNSServers.length-1)]);
                node.type = "mal-90";
                node.text = `Welcome to the mal-90.${i} OS\nDate: ${gameTimer.formatted()}\nMight I suggest some AUDIO or asking for HELP if you need it.`;
                node.promptChar = ">";
                createAccounts(i);
            }

            if (H2K_TEST_MODE) configureDevelopmentTestAccounts();

            h2kStartupMark("world-records-prepared", {
                nodeCount: nodes.length,
                locationCount: locations.length,
                preparationMs: Math.round(performance.now() - worldPreparationStartedAt)
            });
            return createAllFS();
        });
}

async function loadMap() {
    h2kSetStartupPhase("Loading map data");
    const mapSetupStartedAt = performance.now();
    h2kStartupMark("map-setup-start");
    return h2kFetchJson('data/map.json', 'map')
        .then(data => data)
        .then(data => map = data)
        .then(async result => {
            h2kSetStartupPhase("Preparing network services");
            // sluff unused map stuff
            map = map.features;

            let playersWindow = new aniRect(getWidth()/20, getHeight()/8, getWidth()/3, getHeight()/1.5);
            attachNode(playersWindow, nodes[0]);
            playersWindow.admins.push(0); // add player as admin to own computer
            cast.push(playersWindow);
            showDevelopmentTestCredentials();

            // dns
            fsDNS(nodes[1].fileSystem, DNSServers[0], 1);
            await nodes[1].fileSystem.save();
            fsDNS(nodes[2].fileSystem, DNSServers[1], 2);
            await nodes[2].fileSystem.save();
            h2kStartupMark("map-and-dns-setup-complete", {
                mapFeatureCount: map.length,
                dnsFilesystemsSaved: 2,
                elapsedMs: Math.round(performance.now() - mapSetupStartedAt)
            });

            h2kSetStartupPhase("Preparing email services");
            if (!nodes[256].fileSystem.getFolder(`C:\\Email`)) {
                console.log("creating all emails")
                h2kStartupMark("email-population-start");
                await createAllEmails();
                await saveAllArrays();
            } else {
                console.log("skipping email creation")
                h2kStartupMark("email-population-skipped-existing");
                requestAnimationFrame(frame);
            }

            /*/ broswer test
            let browser = new CanvasBrowser(
                100,
                100,
                600,
                400
            );
            cast.push(browser);
            browser.open("./js/browser/test.html");*/

        });
}

async function createAllFS() {
    h2kSetStartupPhase("Generating computer filesystems");
    const concurrency = 50;
    const filesystemGenerationStartedAt = performance.now();
    let batchIndex = 0;
    let totalGenerationMs = 0;
    let totalPersistenceMs = 0;
    let totalPreparationWorkMs = 0;
    let totalPreparationWallMs = 0;
    let totalTransactionMs = 0;
    const totalTransactionStages = Object.create(null);
    h2kStartupMark("filesystem-generation-start", { computerCount: locations.length, batchSize: concurrency });

    for (let i = 0; i < locations.length; i += concurrency) {
        const batchGenerationStartedAt = performance.now();

        const end = Math.min(
            i + concurrency,
            locations.length
        );

        await Promise.all(
            Array.from(
                { length: end - i },
                (_, j) => createFS(i + j).then(
                    fs => nodes[i + j].fileSystem = fs
                )
            )
        );
        // Persist each newly generated filesystem in this batch.
        // Existing filesystems loaded from IndexedDB do not need to be rewritten.
        const batchGenerationMs = performance.now() - batchGenerationStartedAt;
        const filesystemsToSave = nodes
            .slice(i, end)
            .map(node => node.fileSystem)
            .filter(fs => fs && !fs.existsOnDisk);
        const batchSaveStartedAt = performance.now();

        let batchSaveMetrics = null;
        if (filesystemsToSave.length > 0) {
            await FileSystem.saveMany(filesystemsToSave, { onTiming: metrics => {
                batchSaveMetrics = metrics;
            } });
        }
        const batchSaveMs = performance.now() - batchSaveStartedAt;
        if (batchSaveMetrics) {
            totalPreparationWorkMs += batchSaveMetrics.preparationTotalMs;
            totalPreparationWallMs += batchSaveMetrics.preparationWallMs;
            totalTransactionMs += batchSaveMetrics.transactionMs;
            for (const [key, value] of Object.entries(batchSaveMetrics.transaction || {})) {
                if (typeof value === "number" && Number.isFinite(value)) {
                    totalTransactionStages[key] = (totalTransactionStages[key] || 0) + value;
                }
            }
        }
        totalGenerationMs += batchGenerationMs;
        totalPersistenceMs += batchSaveMs;
        batchIndex++;
        if (batchIndex === 1 || end === locations.length || batchIndex % 10 === 0) {
            h2kStartupMark("filesystem-generation-batch", {
                completed: end,
                total: locations.length,
                generationMs: Math.round(batchGenerationMs),
                persistenceMs: Math.round(batchSaveMs),
                preparationWorkMs: Math.round(batchSaveMetrics?.preparationTotalMs || 0),
                preparationWallMs: Math.round(batchSaveMetrics?.preparationWallMs || 0),
                transactionMs: Math.round(batchSaveMetrics?.transactionMs || 0),
                transactionStages: batchSaveMetrics?.transaction || null,
                newlySavedFilesystems: filesystemsToSave.length
            });
        }

        drawFSProgress(end, locations.length, 0, "Creating game world");
        drawFSProgress(0, locations.length, 1);
    }
    h2kStartupMark("filesystem-generation-complete", {
        computerCount: locations.length,
        batchCount: batchIndex,
        generationMs: Math.round(totalGenerationMs),
        persistenceMs: Math.round(totalPersistenceMs),
        preparationWorkMs: Math.round(totalPreparationWorkMs),
        preparationWallMs: Math.round(totalPreparationWallMs),
        transactionMs: Math.round(totalTransactionMs),
        transactionStages: Object.fromEntries(
            Object.entries(totalTransactionStages).map(([key, value]) => [key, Math.round(value)])
        ),
        elapsedMs: Math.round(performance.now() - filesystemGenerationStartedAt)
    });
    console.log("ALL FILESYSTEMS CREATED");
    installDevelopmentTestBridge();
    const quota = await navigator.storage.estimate();
    console.log('Approx total allocated space:', formatBytes(quota.quota));
    console.log('Approx used space:', formatBytes(quota.usage));
    const retaliation = getRetaliationOptions("United States");
    console.log(retaliation);
    await loadMap();
}

async function createAllEmails() {
    h2kSetStartupPhase("Generating email services");
    // email population
    const emailPopulationStartedAt = performance.now();
    const concurrency = 50;
    console.log("Running createAllEmails()")
    for (let i = 0; i < locations.length; i += concurrency) {
        const end = Math.min(
            i + concurrency,
            locations.length
        );

        await Promise.all(
            Array.from(
                { length: end - i },
                (_, j) => populateEmailServers(i + j).then()
            )
        );
        drawFSProgress(end, locations.length, 1);
    }
    // Persist each email-provider filesystem after all accounts and
    // messages have been populated. Each provider has one server node.
    const emailPopulationMs = performance.now() - emailPopulationStartedAt;
    const emailSaveStartedAt = performance.now();
    const emailServerFileSystems = emailProviders
        .map((_, index) => nodes[(index + 1) * 256]?.fileSystem)
        .filter(Boolean);

    await Promise.all(
        emailServerFileSystems.map(fs => fs.save())
    );
    h2kStartupMark("email-population-complete", {
        providerFilesystemCount: emailServerFileSystems.length,
        populationMs: Math.round(emailPopulationMs),
        persistenceMs: Math.round(performance.now() - emailSaveStartedAt),
        totalMs: Math.round(performance.now() - emailPopulationStartedAt)
    });

    const quota = await navigator.storage.estimate();
    console.log('Approx total allocated space:', formatBytes(quota.quota));
    console.log('Approx used space:', formatBytes(quota.usage));
    
    speak(introText0, 0, 20);
    h2kStartupMark("intro-and-first-frame-scheduled");
    requestAnimationFrame(frame);
}

