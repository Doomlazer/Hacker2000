// Map display and network-discovery terminal commands.
// These handlers intentionally retain the classic-script global contract
// shared with the map renderer, player model and world datasets.

function mapCommand(win, command) {
    let helpText = 
        `Map Help:
        Various map related options
        \tformat: map [option]
        Toggle show/hide options:
        \tmap nodes
        \tmap cities
        reset to defaults:
        \tmap center
        \tmap reset (re-center; restore default zoom scale 5)
        \tmap zoom
        change cities display population threshold:
        \tmap pop [threshold]`;

    if (command.length < 2) {
        // not enough args, show map command help
        win.setText(helpText);
    } else if (command[1].toLowerCase() == "nodes") {
        // toggle nodes
        if (player.drawNodes) {
            player.drawNodes = false;
            win.setText("Hide nodes");
            ctxMarkers.clearRect(0, 0, cMarkers.width, cMarkers.height);
            mapCitiesSteps = cities.length - 1;
            mapNodeSteps = 0;
        } else {
            player.drawNodes = true;
            ctxMarkers.clearRect(0, 0, cMarkers.width, cMarkers.height);
            mapCitiesSteps = cities.length - 1;
            mapNodeSteps = nodes.length - 1;
            win.setText("Show nodes");
        }
    } else if (command[1].toLowerCase() == "cities" ||
                command[1].toLowerCase() == "city") {
        // toggle cities
        if (player.drawCities) {
            player.drawCities = false;
            win.setText("Hide Cities");
            ctxMarkers.clearRect(0, 0, cMarkers.width, cMarkers.height);
            mapCitiesSteps = 0;
            mapNodeSteps = nodes.length - 1;
        } else {
            player.drawCities = true;
            ctxMarkers.clearRect(0, 0, cMarkers.width, cMarkers.height);
            mapCitiesSteps = 0;
            mapNodeSteps = nodes.length - 1;
            win.setText(`Show Cities (Pop.Threshold: ${player.cityPopulationThreshold})`);
        }
    } else if (command[1].toLowerCase() == "center") {
        // re-center the map on screen
        mapXOff = getWidth()/2;
        mapYOff = getHeight()/2;
        mapSteps = 0;
        mapCitiesSteps = 0;
        mapNodeSteps = 0;
        mapNodeStackSteps = 0;
        mapInc = 1;
        win.setText("Map centered");
    } else if (command[1].toLowerCase() == "reset") {
        // Re-center and restore the default map zoom scale to 5.
        mapXOff = getWidth()/2;
        mapYOff = getHeight()/2;
        mapScale = 5;
        mapSteps = 0;
        mapCitiesSteps = 0;
        mapNodeSteps = 0;
        mapNodeStackSteps = 0;
        mapInc = 1;
        win.setText("Map re-centered; default zoom scale restored to 5");
    } else if (command[1].toLowerCase() == "zoom") {
        if (parseInt(command[2]) > 0) {
            mapScale = parseInt(command[2]);
            mapSteps = 0;
            mapCitiesSteps = 0;
            mapNodeSteps = 0;
            mapNodeStackSteps = 0;
            mapInc = 1;
            win.text = `Map Zoom is now ${mapScale}`;
            win.setText(win.text);
        } else {
            win.setText("USAGE: map zoom [level]");
        }
    } else if (command[1].toLowerCase() == "pop") {
        if (isNaN(command[2])) {
            player.cityPopulationThreshold = 0;
        } else {
            player.cityPopulationThreshold = parseInt(command[2]);
        }
        mapSteps = 0;
        mapCitiesSteps = 10000;
        let str = player.cityPopulationThreshold.toLocaleString(
        undefined, // leave undefined to use the visitor's browser 
                    // locale or a string like 'en-US' to override it.
        { minimumFractionDigits: 0 }
        );
        win.setText(`Population threshold set to ${str}`);
    } else {
        // the supplied argument doesn't exist, 
        // show map command help string
        win.setText(helpText);
    }
}

function getSimulatedScanServices(node) {
    const services = ["22/tcp ssh"];

    if (Array.isArray(DNSServers) && DNSServers.includes(node.ip_address)) {
        services.push("53/tcp domain");
    }

    if (node.type === "eMail Server") {
        services.push("25/tcp smtp", "110/tcp pop3", "143/tcp imap");
    }

    return services;
}

function scanCommand(win, command) {
    if (command.length === 1) {
        if (!Array.isArray(player.lastScanIP)) player.lastScanIP = [];
        const queue = player.lastScanIP;
        const queued = new Set(queue);
        const candidates = nodes.filter(node => node && node.country === player.selCountry &&
            !node.nuked && !node.discovered && !queued.has(node.ip_address));
        const results = candidates.slice(0, 100);

        win.textDisplayChar = 0;
        win.text = "Scanning " + player.selCountry + " — up to 100 undiscovered hosts...\n";

        for (const node of results) {
            node.discovered = true;
            player.lastScanIP.push(node.ip_address);
            win.text += node.ip_address + "  " + getSimulatedScanServices(node).join(", ") + "\n";
        }

        if (results.length === 0) {
            win.text += "No new hosts found. All eligible hosts in this scan area are already discovered.\n";
        } else if (candidates.length > results.length) {
            win.text += "\n" + results.length + " hosts found. Additional hosts remain; run SCAN again to continue.\n";
        } else {
            win.text += "\n" + results.length + " hosts found.\n";
        }

        win.text += "Scan Complete";
        mapNodeSteps = 0;
        win.setText(win.text);
    } else if (command[1].toLowerCase() === "reg") {
        const queued = new Set(Array.isArray(player.lastScanIP) ? player.lastScanIP : []);
        const records = [];

        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            if (!node || !queued.has(node.ip_address)) continue;

            const location = locations[i];
            if (!location) {
                records.push(node.ip_address + "\nRegistration: unavailable\n");
                continue;
            }

            records.push(location.homeowner + ",\n" +
                node.street + ",\n" +
                node.city + " " + node.country + " " + node.postal_code + ",\n" +
                node.telephone + ",\n" + node.ip_address + "\n");
        }

        win.setText(records.length
            ? "SCAN REG — " + records.length + " queued host(s):\n\n" + records.join("\n")
            : "Nothing in SCAN QUEUE");
    } else {
        win.setText("USAGE: SCAN | SCAN REG");
    }
}

function regCommand(win, s = win.locNum) {
    // shows node 'registration' info
    // To Do: this command is lame, improve it
    let l = locations[s];
    //console.log(s)
    if (!l) {
        return;
    }
    win.text = `${l.homeowner},
        ${nodes[s].street},
        ${nodes[s].city} ${nodes[s].country} ${nodes[s].postal_code},
        ${nodes[s].telephone},
        ${nodes[s].ip_address}`

    win.setText(win.text);
}
