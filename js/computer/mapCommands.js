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

function scanCommand(win, command) {
    // To Do: rework scanning feature
    if (command.length == 1) {
        // default country scan
        win.textDisplayChar = 0;
        win.text = `Scanning ${player.selCountry}: \n`;
        // only scans 100 random nodes at a time 
        // and hopes one is in the selected country
        for (let i = 0; i < 100; i++) {
            const r = getRandInt(nodes.length);
            const n = nodes[r];
            if (n.country == player.selCountry && !n.discovered && !n.nuked) {
                n.discovered = true;
                win.text += `Found...${n.ip_address}\n`;
                win.setText(win.text);
                player.lastScanIP.push(n.ip_address);
                //mapCitiesSteps = 0;
                mapNodeSteps = 0; //nodes.length - 1;
                //updateMap = true;

            }
        }
        win.text += "Scan Complete"
        win.setText(win.text);
    } else if (command[1].toLowerCase() == "reg") {
        let c = 0;
        for (let i = 0; i < player.lastScanIP.length; i++) {
            let s = player.lastScanIP[i];
            for (let j = 0; j < nodes.length; j++) {
                if (s == nodes[j].ip_address) {
                    console.log(nodes.ip_address);
                    c ++;
                    regCommand(win, j);
                }
            }
        }
        if (c == 0) {
            win.setText("Nothing in SCAN QUEUE")
        }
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
