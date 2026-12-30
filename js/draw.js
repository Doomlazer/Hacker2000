let mouseLabel = "";

function draw() {
    // clear
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, c.width, c.height);

    drawMap();
    if (player.intro) {
        drawIntro();
    } else {
        //console.log(-player.archDashOffset*2%180)
        player.archDashOffset -= 0.2;
        processNukes();

        // Release player.cNotStoring if complete.
        // this is a terrible name to mean if the game is in 
        // the process of storing or unstoring the deck.
        if (!player.cNotStoring) {
            let done = true;
            // check if all cards have finished moving to their targetXY
            for (let win of cast) {
                if (win.type == "card") {
                    if (!(win.x1 == win.targetX && win.y1 == win.targetY)) {
                        done = false;
                    }
                }
            }
            if (done) {
                player.cNotStoring = true;
                player.cResettingStack = false;
            }
        }

        if (
            (
                player.cHoles[0].length == 13 &&
                player.cHoles[1].length == 13 &&
                player.cHoles[2].length == 13 &&
                player.cHoles[3].length == 13
            ) || !player.cWon
        ) {
            ctxCards.clearRect(0, 0, cCards.width, cCards.height);
        }
        // draw windows based on priority, highest is top most window
        let s = cast.toSorted((a, b) => a.pri - b.pri);
        for (let i = 0; i < s.length; i++) {
            if (player.cWon && s[i].type == "card") {
                if(s[i] == player.cWonCard || player.cHoles[0].length == 13) {
                    drawWin(s[i]);  
                }
            } else {
                drawWin(s[i]);
            }
        }
        // cards have their own ctx drawn on top
        drawCards();
        //cardDebug();
    }

    //drawIcon()
    drawCursor();
}

function cardDebug() {
    let s = "stack: ",
    d = "discard: ",
    a0 = "a0: ",
    a1 = "a1: ",
    a2 = "a2: ",
    a3 = "a3: ",
    c0 = "c0: ",
    c1 = "c1: ",
    c2 = "c2: ",
    c3 = "c3: ",
    c4 = "c4: ",
    c5 = "c5: ",
    c6 = "c6: ",
    strings = [s, d, a0, a1, a2, a3, c0, c1, c2, c3, c4, c5, c6];
    arrays = [
        player.cStack,
        player.cDiscard,
        player.cHoles[0],
        player.cHoles[1],
        player.cHoles[2],
        player.cHoles[3],
        player.cColumns[0],
        player.cColumns[1],
        player.cColumns[2],
        player.cColumns[3],
        player.cColumns[4],
        player.cColumns[5],
        player.cColumns[6]
    ]
    for (let i = 0; i < strings.length; i++) {
        buildDebug(strings[i], arrays[i], i)
    }
}

function buildDebug(str, array, i) {
    for (let a of array) {
        str += `${a.card} `
    }
    ctx.fillStyle = '#f4efef';
    ctx.font = "14px arial";
    ctx.fillText(str, 10, 30 + (30 * i));
}

function drawCoords(coords) {

    function drawLine(points) {
        if (points.length < 3) return;

        mapStepsMax = Math.max(mapStepsMax, points.length - 1);

        const max = Math.min(mapSteps, points.length - 1);

        for (let i = 0; i < max; i++) {
            if (mapSteps < 2) {
                // some countrys have a short first line, other are very long. 
                // Keep them all the same while moving the map
                ctxMap.lineWidth = 3;
                drawLineMap([
                    points[i][0] * mapScale + mapXOff,
                    -points[i][1] * mapScale + mapYOff,
                    points[i][0] * mapScale + mapXOff+1,
                    -points[i][1] * mapScale + mapYOff+1
                ]);
            } else {
                drawLineMap([
                    points[i][0] * mapScale + mapXOff,
                    -points[i][1] * mapScale + mapYOff,
                    points[i + 1][0] * mapScale + mapXOff,
                    -points[i + 1][1] * mapScale + mapYOff
                ]);
            }
        }
    }

    function walk(node) {

        if (!Array.isArray(node) || node.length === 0)
            return;

        // Are we looking at an array of [lon, lat] pairs?
        if (
            Array.isArray(node[0]) &&
            node[0].length >= 2 &&
            typeof node[0][0] === "number"
        ) {
            drawLine(node);
            return;
        }

        // Otherwise recurse into the next level.
        for (const child of node) {
            walk(child);
        }
    }

    walk(coords);
}

function drawMap() {
    let win = cast[0];

    // only update the map context if 
    // needed because it's expensive
    if (updateMap || mapSteps < mapStepsMax) {
        mouseLabel = "";
        updateMap = false;

        // draw map a bit at a time, 
        // but increasingly faster
        mapSteps += mapInc;
        mapInc ++;

        // clear map context
        ctxMap.globalAlpha = 1;
        ctxMap.fillStyle = '#000000';
        ctxMap.clearRect(0, 0, c.width, c.height);
        ctxMap.lineWidth = 1;
        ctxMap.strokeStyle = mapColor;

        // do each country's line data
        for (let i = 0; i < map.length; i++) {
            const f = map[i];
            if (true) {
                const cords = f.geometry.coordinates;
                // the player's selected contry needed to be drawn on top to 
                // avoid overlaps with neighbors
                if (f.properties.name == player.selCountry) {
                    mapSel = cords;
                }
                drawCoords(cords);
            }
        }
        //console.log(mySet)

        // Draw the player selected country
        ctxMap.strokeStyle = win.mapSelCountryColor;
        ctxMap.lineWidth = 2;
        drawCoords(mapSel);

        // Draw the map's boarder
        ctxMap.strokeStyle = win.mapBoarderColor;
        ctxMap.lineWidth = win.mapBoarderLineWidth;
        ctxMap.strokeRect(-180 * mapScale + mapXOff,
                        (-90 * mapScale) + mapYOff,
                        360 * mapScale,
                        (180 * mapScale));
    }

    // copy map to main ctx
    ctx.drawImage(cMap, 0, 0);

    // size of node/city sqaures
    let bSize = 0.5;

    if (!player.intro) {
        drawCities(bSize);
        drawNodes(bSize);
        drawProxyConnections();
        drawBruteConnections();
    }

    // draw the mouse hover label
    player.windowHover = true;
    // but not if mousing over a window
    for (let w = 0; w < cast.length; w ++) {
        let c = cast[w];
        if (mouseX > c.x1 &&
            mouseX < c.x1 + c.xW &&
            mouseY > c.y1 &&
            mouseY < c.y1 + c.yH
        ) {
            player.windowHover = false;
        }
    }
    if (player.windowHover) {
        ctx.save();
        ctx.beginPath;
        ctx.rect(
            -180 * mapScale + mapXOff,
            (-90 * mapScale) + mapYOff,
            360 * mapScale,
            (180 * mapScale)
        );
        ctx.clip();
        ctx.fillStyle = '#ff3838';
        ctx.font = Math.max(6, Math.min(20, 12 * mapScale)) + "px courier";
        ctx.fillText(mouseLabel, mouseX, mouseY);
        ctx.restore();
    }

    if (player.selectedCity && mapCitiesSteps > 1) {
        let city = player.selectedCity;

        // loc marker
        ctx.strokeStyle = '#00FF00';
        ctx.lineWidth = 4;
        ctx.strokeRect(
            (city.lon * mapScale) + mapXOff - (bSize * mapScale/2),
            (-(city.lat) * mapScale) + mapYOff - (bSize * mapScale/2),
            bSize * mapScale,
            bSize * mapScale
        );

        // loc label
        ctx.fillStyle = '#20974c';
       //ctx.font = scaleFont(0.018, "arial");
        ctx.font = Math.max(6, Math.min(20, 12 * mapScale)) + "px courier";
        let str = city.name + ", " + city.country + ", population: " + (city.population);
        ctx.fillText(str,
                    (city.lon * mapScale) + mapXOff,
                    (-city.lat * mapScale) + mapYOff);
    }

    // selected node marker
    if (player.selectedNode && mapNodeSteps > 1) {
        let node = player.selectedNode;
        // loc marker
        ctx.strokeStyle = '#f1700d';
        ctx.lineWidth = 3;
        ctx.strokeRect(
            (node.longitude * mapScale) + mapXOff - (bSize * mapScale/2),
            (-node.latitude * mapScale) + mapYOff - (bSize * mapScale/2),
            bSize * mapScale,
            bSize * mapScale
        );

        // loc label
        ctx.fillStyle = '#FFFFFF';
        //ctx.font = scaleFont(0.018, "arial");
        ctx.font = Math.max(6, Math.min(20, 12 * mapScale)) + "px courier";
        let lt = node.country + ", ip: " + node.ip_address;
        ctx.fillText(
            lt,
            (node.longitude * mapScale) + mapXOff,
            (-node.latitude * mapScale) + mapYOff
        );
    }

    // nuked to death
    let thresh = 70;
    if (nukes.length >= thresh) {
        let i = 0;
        let count = 0;
        let crash = 100;
        // count completed ICBM strikes
        while (i < nukes.length - 1) {
            let n = nukes[i];
            let p = nukeProgress(n.city0, n.city1, n.launchTime).progress;
            if (p == 100) {
                count ++;
            }
            i ++;
        }
        if (count >= thresh) {
            ctx.fillStyle = '#03fa30';
            const fontSize = mapScale * 30;
            ctx.font = `${fontSize}px Impact, "Arial Black", sans-serif`;
            ctx.globalAlpha = 0.5;
            ctx.fillText(
                "NUCL34R W1N74R",
                mapXOff - (130 * mapScale),
                mapYOff
            );
            ctx.font = `${mapScale * 6}px Impact, "Arial Black", sans-serif`;
            ctx.globalAlpha = 0.5;
            ctx.fillText(
                "I guess the auto retaliate computers were Y2K Complyant after all",
                mapXOff - (105 * mapScale),
                mapYOff + (20 * mapScale)
            );
            ctx.globalAlpha = 1;
        }
        if (count >= crash) {
            alert("The planet is now uninhabitable. Game data deleted.")
            H2K_resetGameData()
                .then(() => location.reload())
                .catch(error => console.error("[Hacker2000] Game-over reset aborted before deletion:", error));
        }
    }
}

function drawCities(bSize) {
    if (
        mapSteps >= mapStepsMax && 
        player.drawCities &&
        mapCitiesSteps < cities.length
    ) {
        mapCitiesSteps += 1 + mapCitiesSteps / 4;
        for (let i = 0; i < cities.length; i++) {
            if (i < mapCitiesSteps) {
                let city = cities[i];

                if (city.population > player.cityPopulationThreshold) {
                    // gradient effect
                    ctxMarkers.globalAlpha = 1;
                    if (city.nuked) {
                        ctxMarkers.lineWidth = 1;
                        ctxMarkers.strokeStyle = brighten('#ff0000', city.lat * 0.4 - 20);
                    } else {
                        ctxMarkers.lineWidth = 1;
                        ctxMarkers.strokeStyle = brighten('#0048ff', city.lat * 0.4 - 20);
                    }
        
                    ctxMarkers.strokeRect(
                        (city.lon * mapScale) + mapXOff - (bSize * mapScale/2),
                        (-city.lat * mapScale) + mapYOff  - (bSize * mapScale/2),
                        bSize * mapScale,
                        bSize * mapScale
                    );
                }
            }  else {
                // save cycles when i >= mapCitiesSteps
                break;
            }         
        }
    }
}

function drawNodes(bSize) {
    if (
        (mapCitiesSteps >= cities.length || !player.drawCities) &&
        player.drawNodes &&
        mapNodeSteps < nodes.length
    ) {
        mapNodeSteps += 1 + mapNodeSteps/4;
        for (let i = 0; i < nodes.length; i++) {
            let node = nodes[i];
            if (i < mapNodeSteps && node.discovered && !node.nuked) {
                ctxMarkers.strokeStyle = '#a40396';
                ctxMarkers.lineWidth = 4;
                ctxMarkers.strokeRect(
                    (node.longitude * mapScale) + mapXOff - (bSize * mapScale/2),
                    (-node.latitude * mapScale) + mapYOff - (bSize * mapScale/2),
                    bSize * mapScale,
                    bSize * mapScale
                );
            }          
        }
    }

    // copy the markers to the main ctx
    ctx.drawImage(cMarkers, 0, 0);
}

function drawProxyConnections() {
    // draw lines between network proxy connections on map
    if (mapSteps >= mapStepsMax && player.drawNodes) {
        let g = 155;
        if (player.nodeStack.length > 1) {
            for (let i = 0; i < player.nodeStack.length - 1; i++) {
                //console.log(g/(player.nodeStack.length-i))
                ctx.strokeStyle = `rgb(${(g/player.nodeStack.length)*(i+1)+100}, 20, 20)`;
                let l1 = nodes[player.nodeStack[i]];
                let l2 = nodes[player.nodeStack[i+1]];
                mapNodeStackSteps += 0.02;
                if (i < mapNodeStackSteps) {
                    ctx.lineWidth = 1 * mapScale;
                    drawLine([(l1.longitude * mapScale) + mapXOff, -(l1.latitude * mapScale) + mapYOff, 
                              (l2.longitude * mapScale) + mapXOff, -(l2.latitude * mapScale) + mapYOff]);
                }
            }
        }
    }

    //label network proxy connection cities
    if (mapSteps >= mapStepsMax && player.drawNodes) {
        let g = 155;
        ctx.lineWidth = mapScale * 0.5;
        if (player.nodeStack.length > 1) {
            for (let i = 0; i < player.nodeStack.length - 1; i++) {
                if (i < mapNodeStackSteps) {
                    let node = nodes[player.nodeStack[i+1]];
                    if (node.compromisedAccounts.length > 0) {
                        // node aquired
                        ctx.strokeStyle = `rgb(19, 195, 39)`;
                    } else {
                        // un hacked
                        ctx.strokeStyle = `rgb(138, 6, 6)`;
                    }
                    // ring
                    ctx.beginPath();
                    ctx.arc((node.longitude * mapScale) + mapXOff,
                            -(node.latitude * mapScale) + mapYOff,
                            1 * mapScale,
                            0,
                            2 * Math.PI); // x, y, radius, startAngle, endAngle
                    ctx.stroke();

                    // country, city label
                    let label = node.country + ", " + node.city;
                    ctx.fillStyle = '#f4eded';
                    ctx.font = scaleFont(0.010, "arial");
                    ctx.fillText(label, (node.longitude * mapScale) + mapXOff,
                                        -(node.latitude * mapScale) + mapYOff);
                }
            }
        }
    }
}

function drawBruteConnections() {
    // draw lines between brute force and homme
    if (mapSteps >= mapStepsMax) {
        if (player.bruteWindow.length > 0) {
            for (let i = 0; i < player.bruteWindow.length; i++) {
                ctx.strokeStyle = `rgb(200, 200, 200)`;
                let l1 = nodes[player.nodeStack[0]];
                let l2 = nodes[player.bruteWindow[i].bNode];
                ctx.lineWidth = 1 //Math.min(mapScale * 1, 4)
                drawLine([(l1.longitude * mapScale) + mapXOff, -(l1.latitude * mapScale) + mapYOff, 
                            (l2.longitude * mapScale) + mapXOff, -(l2.latitude * mapScale) + mapYOff]);
            }
        }
    }

    //label
    if (mapSteps >= mapStepsMax) {
        ctx.lineWidth = Math.min(mapScale * 1, 4);
        for (let i = 0; i < player.bruteWindow.length; i++) {
            let w = player.bruteWindow[i];
            let node = nodes[w.bNode];
            ctx.strokeStyle = w.backgroundColor;
            
            // ring
            ctx.beginPath();
            ctx.arc((node.longitude * mapScale) + mapXOff,
                    -(node.latitude * mapScale) + mapYOff,
                    1 * mapScale,
                    0,
                    2 * Math.PI); // x, y, radius, startAngle, endAngle
            ctx.stroke();

            /*console.log(
                i,
                "window:",
                player.bruteWindow[i],
                "bNode:",
                player.bruteWindow[i].bNode,
                "color:",
                player.bruteWindow[i].backgroundColor
            );*/

            // cit, country label
            let label = `${node.city}, ${node.country}`;
            ctx.fillStyle = '#f4eded';
            ctx.font = scaleFont(0.010, "arial");
            ctx.fillText(label, (node.longitude * mapScale) + mapXOff,
                                -(node.latitude * mapScale) + mapYOff);
        }
    }
}

function drawCursor() {
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    let x = mouseX,
    y = mouseY;
    const line = [x,y,x,y+10,x+5,y+10,x+8,y+15,x+5,y+10,x+10,y+10,x,y];
    drawLine(line);

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    drawLine(line);

    if (debug) {
        ctx.font = scaleFont(0.015, "arial"); //"30px Hyperspace";
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText("x:" + x + ", y:" + y, x + 10, y+20);
    }
}

function drawLine(l) {
    ctx.beginPath();
    ctx.moveTo(l[0], l[1]);
    for (let i = 2; i < l.length; i += 2) {
        ctx.lineTo(l[i], l[i+1]);
    }
    ctx.stroke();
}

function drawLineMap(l) {
    ctxMap.beginPath();
    ctxMap.moveTo(l[0], l[1]);
    for (let i = 2; i < l.length; i += 2) {
        ctxMap.lineTo(l[i], l[i+1]);
    }
    ctxMap.stroke();
}

function drawIcon() {
    ctxMap.strokeStyle = '#ff1f02';
    ctxMap.lineWidth = 3;
    let icon = [[149, 9, 175, 10, 251, 43, 297, 101, 307, 125, 279, 72, 162, 34, 141, 38], [184, 16, 189, 19, 187, 25, 184, 30, 184, 35, 183, 29, 186, 25, 188, 22], [133, 19, 133, 23, 133, 27, 132, 27, 134, 26, 134, 24, 134, 22, 132, 21], [123, 21, 123, 25, 123, 29, 124, 31, 121, 30, 122, 27, 124, 24, 121, 22], [127, 23, 127, 25, 128, 26, 128, 28, 127, 29, 126, 30, 129, 26, 129, 24], [177, 23, 179, 25, 179, 29, 178, 32, 176, 34, 178, 29, 181, 27, 180, 24], [173, 24, 172, 27, 171, 30, 170, 33, 172, 34, 168, 31, 169, 28, 170, 30], [91, 26, 88, 29, 84, 31, 80, 33, 76, 35, 73, 37, 70, 38, 74, 38], [112, 26, 113, 30, 114, 34, 117, 33, 120, 31, 118, 36, 115, 32, 114, 29], [108, 28, 109, 32, 109, 37, 108, 41, 108, 46, 108, 51, 107, 47, 107, 43], [189, 28, 189, 31, 189, 34, 187, 35, 190, 32, 191, 30, 187, 31, 190, 30], [195, 30, 195, 33, 194, 35, 195, 37, 196, 36, 192, 34, 193, 34, 194, 32], [205, 30, 205, 33, 203, 34, 202, 36, 201, 37, 200, 35, 201, 35, 203, 33], [211, 31, 211, 34, 209, 35, 209, 38, 210, 39, 207, 37, 205, 37, 208, 35], [101, 32, 100, 39, 96, 43, 95, 36, 94, 40, 101, 40, 99, 37, 104, 33], [129, 32, 129, 42, 125, 44, 124, 38, 121, 42, 119, 42, 131, 41, 130, 39], [216, 34, 216, 38, 213, 40, 216, 37, 220, 34, 223, 35, 225, 38, 225, 35], [90, 38, 90, 40, 90, 42, 90, 44, 90, 46, 89, 47, 89, 45, 89, 43], [227, 39, 225, 41, 225, 45, 224, 45, 223, 42, 225, 40, 230, 39, 231, 42], [67, 40, 66, 43, 64, 43, 62, 46, 60, 46, 58, 49, 56, 50, 65, 43], [76, 40, 77, 45, 78, 50, 80, 54, 82, 50, 80, 46, 82, 53, 80, 50], [115, 41, 114, 44, 115, 47, 117, 45, 113, 46, 111, 44, 112, 47, 111, 47], [236, 43, 235, 44, 235, 46, 234, 47, 232, 47, 231, 47, 230, 48, 230, 47], [158, 44, 110, 73, 112, 56, 103, 58, 147, 70, 143, 73, 188, 87, 204, 108], [239, 45, 240, 47, 239, 49, 238, 50, 236, 49, 235, 52, 234, 52, 234, 50], [173, 46, 175, 46, 177, 46, 178, 47, 180, 47, 182, 47, 183, 48, 185, 48], [103, 47, 102, 49, 102, 52, 103, 54, 104, 53, 106, 52, 101, 51, 103, 50], [193, 48, 204, 62, 214, 77, 224, 92, 234, 107, 240, 113, 223, 89, 208, 67], [251, 48, 249, 49, 244, 51, 239, 54, 241, 53, 249, 57, 244, 59, 250, 55], [94, 49, 94, 54, 94, 59, 96, 58, 93, 55, 96, 51, 97, 53, 98, 54], [73, 50, 72, 53, 72, 57, 74, 59, 74, 58, 73, 56, 71, 53, 75, 50], [136, 51, 134, 53, 138, 51, 140, 53, 142, 53, 144, 54, 143, 58, 143, 54], [207, 52, 213, 60, 218, 68, 224, 76, 229, 85, 235, 93, 241, 100, 226, 78], [61, 53, 61, 60, 64, 64, 66, 68, 66, 63, 65, 57, 64, 59, 64, 62], [187, 56, 188, 58, 187, 60, 185, 59, 183, 60, 181, 60, 179, 61, 179, 60], [160, 58, 163, 63, 168, 80, 161, 96, 151, 86, 161, 85, 160, 86, 183, 94], [46, 59, 46, 60, 46, 61, 46, 62, 45, 62, 45, 63, 44, 63, 43, 63], [142, 59, 142, 64, 140, 63, 138, 64, 137, 68, 140, 68, 139, 68, 141, 63], [216, 60, 217, 60, 218, 60, 218, 61, 219, 61, 220, 61, 220, 62, 221, 62], [251, 60, 250, 62, 249, 64, 249, 62, 247, 61, 252, 62, 253, 60, 256, 61], [42, 64, 34, 77, 26, 90, 29, 103, 31, 103, 20, 91, 18, 103, 23, 92], [57, 64, 58, 65, 59, 66, 59, 68, 60, 69, 60, 71, 61, 72, 62, 71], [190, 64, 189, 65, 188, 66, 187, 65, 186, 66, 185, 67, 184, 66, 191, 65], [196, 65, 196, 66, 196, 67, 197, 67, 197, 68, 197, 66, 197, 65, 198, 65], [250, 65, 256, 65, 260, 68, 256, 68, 254, 70, 262, 69, 266, 72, 267, 71], [56, 67, 56, 69, 56, 71, 56, 73, 56, 75, 56, 77, 55, 72, 55, 70], [126, 67, 123, 71, 128, 68, 132, 74, 134, 78, 133, 83, 129, 83, 131, 85], [102, 70, 101, 73, 100, 76, 98, 78, 97, 81, 95, 82, 97, 79, 99, 75], [153, 70, 150, 77, 146, 83, 143, 90, 139, 96, 142, 88, 147, 81, 150, 75], [198, 70, 197, 72, 195, 71, 193, 72, 191, 73, 189, 74, 188, 73, 199, 72]];
    for (let i = 0; i < icon.length; i++) {
        drawLineMap(icon[i]);
    }
    ctxMap.strokeStyle = '#c91b04';
    ctxMap.lineWidth = 2;
    for (let i = 0; i < icon.length; i++) {
        drawLineMap(icon[i]);
    }
    ctxMap.strokeStyle = '#8b1404';
    ctxMap.lineWidth = 1;
    for (let i = 0; i < icon.length; i++) {
        drawLineMap(icon[i]);
    }
}

function drawWin(win) { // draw a window
        if (win.type == "card" || win.type == "mine") {
            // skip open/close if playing card
            blitWinRect(win);
            win.xP = win.xW;
            win.yP = win.yH;
            return;
        }

        // update the animation, blit the rect and 
        // boarders if fully open draw text.
        if (win.toOpen) {
            // is opening
            if (win.xP < win.xW) {
                win.xP += win.aniSpeed;
                if (win.xP > win.xW) {
                    win.xP = win.xW;
                }
            }
            if (win.yP < win.yH) {
                win.yP += win.aniSpeed;
                if (win.yP > win.yH) {
                    win.yP = win.yH;
                }
            }

            blitWinRect(win);

            if (win.xP == win.xW && win.yP == win.yH) {
                win.openedState();
            } else {
                win.aniSpeed += win.ease;
            }

        } else {
            // is closing
            if (win.xP > 0) {
                win.xP -= win.aniSpeed;
                if (win.xP < 0) {
                    win.xP = 0;
                }
            }
            if (win.yP > 0) {
                win.yP -= win.aniSpeed;
                if (win.yP < 0) {
                    win.yP = 0;
                }
            }
            
            blitWinRect(win);

            if (win.xP == 0 && win.yP == 0) {
                win.closedState();
            } else {
                win.aniSpeed -= win.ease;
            }
        }
    }

    function blitWinRect(win) {
        ctx.strokeStyle = win.rectColor;
        //ctx.rectLineWidth = win.rectLineWidth;
        ctx.lineWidth = win.rectLineWidth;

        if (win.xP > 0 || win.yP > 0) {
            // background
            if (
                win.opaqueBackground &&
                win.type != "card" &&
                win.type != "mine"
            ) {
                if (win.type != "reader") {
                    ctx.globalAlpha = win.alpha;
                }
                ctx.fillStyle = win.backgroundColor;
                if (win.isRounded) {
                    ctx.beginPath();
                    ctx.roundRect(win.x1, win.y1, win.xP, win.yP, win.cornerRad);
                    ctx.fill();
                } else {
                    ctx.fillRect(win.x1, win.y1, win.xP, win.yP);
                }
                ctx.globalAlpha = 1;
            }

            if (win.type == "browser") {

                drawBrowserWindow(win);

                return;

            }


            // main rect
            if (
                win.type != "audio" &&
                win.type != "card" //&&
                //win.type != "mine"
            ) {
                if (win.isRounded) {
                    ctx.beginPath();
                    ctx.roundRect(win.x1, win.y1, win.xP, win.yP, win.cornerRad);
                    ctx.stroke();
                } else {
                    ctx.strokeRect(win.x1, win.y1, win.xP, win.yP);
                }
            }

            // boarder
            if (win.hasBoarder) {
                ctx.lineWidth = win.boarderLineWidth;
                if (win.isRounded) {
                    ctx.beginPath();
                    ctx.roundRect(
                        win.x1 - (win.boarderWidth * (win.xP/win.xW)),
                        win.y1 - (win.boarderHeight * (win.yP / win.yH)),
                        win.xP + ((win.boarderWidth * (win.xP/win.xW)) * 2),
                        win.yP + ((win.boarderHeight * (win.yP / win.yH)) * 2),
                        win.cornerRad
                    );
                    ctx.stroke();
                } else {
                    ctx.strokeRect(
                        win.x1 - (win.boarderWidth * (win.xP/win.xW)),
                        win.y1 - (win.boarderHeight * (win.yP / win.yH)),
                        win.xP + ((win.boarderWidth * (win.xP/win.xW)) * 2),
                        win.yP + ((win.boarderHeight * (win.yP / win.yH)) * 2)
                    );
                }
            }

            // clock
            if (win.type == "clock") {
                if (win.text != gameTimer.formatted()) {
                    win.displayLines = [];
                    //console.log("clock change", win.text, gameTimer.formatted())
                    win.text = gameTimer.formatted();
                    win.setText(win.text, false);
                }
            }

            // minesweeper
            if (win.type == "mine") {
                drawMSGrid(win);
                return;
            }

            // card
            if (win.type == "card") {
                // check if game completed
                if (
                    player.cHoles[0].length == 13 &&
                    player.cHoles[1].length == 13 &&
                    player.cHoles[2].length == 13 &&
                    player.cHoles[3].length == 13 &&
                    !player.cWon
                ) {
                    player.cWonCard = player.cHoles[0].pop();
                    //console.log(player.cWonCard)
                    player.cWon = true;
                    player.cWonSpeed = getRandInt(10) + 1;
                    for (let i = 0; i<4; i++){
                        drawWin(player.cHoles[i][player.cHoles[i].length-1]);
                    }
                }

                if (player.cWon) {
                    if (win === player.cWonCard) {
                        bounce(win);
                        if (
                            win.x1 < (0 - win.xW)  ||
                            win.x1 > getWidth()
                        ) {
                            for (let i = 0; i < player.cHoles.length; i ++) {
                                if (player.cHoles[i].length > 0) {
                                    player.cWonSpeed = getRandInt(10) + 1;
                                    player.cWonCard = player.cHoles[i].pop();
                                    break;
                                }
                            }
                        }
                    }
                } else {
                    // move card twords dest
                    const speed = 40;

                    const dx = win.targetX - win.x1;
                    const dy = win.targetY - win.y1;
                    const dist = Math.hypot(dx, dy);

                    if (dist <= speed) {
                        win.x1 = win.targetX;
                        win.y1 = win.targetY;
                    } else {
                        win.x1 += (dx / dist) * speed;
                        win.y1 += (dy / dist) * speed;
                    }
                }

                if (win.scale != win.targetScale) {
                    win.cardLines = cardVector(win.card, 0, 0, win.scale);
                }
                
                const lines = win.cardLines;
                // Fill card
                const cardPath = new Path2D();
                
                cardPath.moveTo(lines[0][0]+win.x1, lines[0][1]+win.y1);

                for (let i = 0; i < 8; i++) {
                    cardPath.lineTo(lines[i][2]+win.x1, lines[i][3]+win.y1);
                }

                cardPath.closePath();
                
                if (win.shown) {
                    ctxCards.globalAlpha = 1;
                    ctxCards.fillStyle = win.backgroundColor;
                } else {
                    // back if card
                    ctxCards.globalAlpha = win.alpha;
                    ctxCards.fillStyle = '#0000FF'
                }
                ctxCards.fill(cardPath);
                ctxCards.lineWidth = 2;
                if (win.shown) {
                    // Red / black
                    const suit = win.card.slice(-1).toUpperCase();

                    ctxCards.strokeStyle =
                        (suit === "H" || suit === "D")
                            ? "#fe0303"
                            : "#0b0b0b";

                    // Entire card in ONE canvas path
                    drawCardLines(win, lines);
                } else {
                    // back of card
                    ctxCards.strokeStyle = "#f5f3f3"
                    drawCardLines(win, lines.slice(0, 8));
                    ctxCards.strokeStyle = "#080808"
                    drawCardLines(win, lines.slice(8, 16));
                }
            }
            if (win.type == "audio") {
                ctx.save();

                const px = win.x1;
                const py = win.y1;
                const pw = win.xP;
                const ph = win.yP;

                const accent = brighten(win.backgroundColor, 20);

                // ----------------------
                // Player background
                // ----------------------
                const radius = Math.min(pw, ph) * 0.06;

                ctx.globalAlpha = 0.25;
                ctx.fillStyle = "#111";
                if (win.isRounded) {
                    ctx.beginPath();
                    ctx.roundRect(px, py, pw, ph, radius);
                    ctx.stroke();
                } else {
                    ctx.strokeRect(px, py, pw, ph);
                }
                ctx.globalAlpha = 1;

                ctx.strokeStyle = accent;
                ctx.lineWidth = Math.max(1, pw * 0.01);
                ctx.stroke();


                // ----------------------
                // Song title display
                // ----------------------
                const marginX = pw * 0.05;
                const titleX = px + marginX;
                const titleY = py + ph * 0.12;
                const titleW = pw - marginX * 2;
                const titleH = ph * 0.25;

                const gradient = ctx.createLinearGradient(
                    titleX,
                    titleY,
                    titleX,
                    titleY + titleH
                );

                gradient.addColorStop(0, "#292929");
                gradient.addColorStop(1, "#151515");

                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.roundRect(
                    titleX,
                    titleY,
                    titleW,
                    titleH,
                    radius * 0.6
                );
                ctx.fill();

                ctx.strokeStyle = brighten(win.backgroundColor, 30);
                ctx.lineWidth = 1;
                ctx.stroke();


                // ----------------------
                // Song title text
                // ----------------------
                ctx.save();

                ctx.beginPath();
                ctx.rect(titleX, titleY, titleW, titleH);
                ctx.clip();

                ctx.fillStyle = "#fff";
                ctx.font = `${titleH * 0.45}px sans-serif`;
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";

                drawSongTitle(
                    titleX,
                    titleY,
                    titleW,
                    titleH,
                    decodeURIComponent(backgroundMusic[0].audio.src),
                    win
                );

                ctx.restore();


                // ----------------------
                // Buttons
                // ----------------------
                const buttons = [
                    "<<",
                    "▶",
                    "⏹",
                    ">>"
                ];

                const buttonAreaY = titleY + titleH + ph * 0.12;
                const buttonAreaH = ph * 0.28;

                const gap = pw * 0.025;
                const buttonSize = Math.min(
                    buttonAreaH,
                    (pw * 0.85 - gap * 3) / 4
                );

                const totalButtonsW =
                    buttonSize * buttons.length +
                    gap * (buttons.length - 1);

                const startX =
                    px + (pw - totalButtonsW) / 2;

                const audio = backgroundMusic[0]?.audio;

                buttons.forEach((text, i) => {

                    const bx = startX + i * (buttonSize + gap);
                    const by = buttonAreaY;

                    if (!win.audioButtons) {
                        win.audioButtons = [];
                    }

                    win.audioButtons[i] = {
                        x: bx,
                        y: by,
                        w: buttonSize,
                        h: buttonSize,
                        action: i
                    };

                    ctx.save();

                    ctx.shadowColor = "black";
                    ctx.shadowBlur = buttonSize * 0.15;
                    ctx.shadowOffsetY = buttonSize * 0.08;

                    if (mouseDown &&
                        mouseX >= bx &&
                        mouseX <= bx + buttonSize &&
                        mouseY >= by &&
                        mouseY <= by + buttonSize
                    ) {
                        ctx.fillStyle = brighten(win.backgroundColor, 25);
                    } else {
                        ctx.fillStyle = "#222";
                    }
                    ctx.beginPath();
                    ctx.roundRect(
                        bx,
                        by,
                        buttonSize,
                        buttonSize,
                        buttonSize * 0.2
                    );
                    ctx.fill();

                    ctx.restore();


                    ctx.strokeStyle = brighten(
                        win.backgroundColor,
                        25
                    );

                    ctx.lineWidth = Math.max(1, buttonSize * 0.04);

                    ctx.beginPath();
                    ctx.roundRect(
                        bx,
                        by,
                        buttonSize,
                        buttonSize,
                        buttonSize * 0.2
                    );
                    ctx.stroke();


                    ctx.fillStyle = "#eee";
                    ctx.font = `${buttonSize * 0.4}px sans-serif`;
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";

                    // play/paused button icon
                    if (i == 1) {
                        if (audio && !audio.paused) {
                            text = "⏸";
                        }
                    }

                    ctx.fillText(
                        text,
                        bx + buttonSize / 2,
                        by + buttonSize / 2
                    );
                });


                // ----------------------
                // Progress bar
                // ----------------------

                let progress = 0;

                if (audio && audio.duration && !isNaN(audio.duration)) {
                    progress = audio.currentTime / audio.duration;
                }

                progress = Math.max(0, Math.min(1, progress));

                const barW = pw * 0.8;
                const barH = Math.max(8, ph * 0.015);

                const barX = px + (pw - barW) / 2;
                const barY = py + ph * 0.82;

                // save bar for clicking
                win.progressBar = {
                    x: barX,
                    y: barY,
                    w: barW,
                    h: barH
                };


                // background
                ctx.fillStyle = "#6b6a6a";
                ctx.beginPath();
                ctx.roundRect(
                    barX,
                    barY,
                    barW,
                    barH,
                    barH / 2
                );
                ctx.fill();


                // progress
                ctx.fillStyle = accent;
                ctx.beginPath();
                ctx.roundRect(
                    barX,
                    barY,
                    barW * progress,
                    barH,
                    barH / 2
                );
                ctx.fill();

                // ----------------------
                // Time display
                // ----------------------

                function formatTime(seconds) {
                    if (!isFinite(seconds) || seconds < 0) {
                        return "0:00";
                    }

                    const mins = Math.floor(seconds / 60);
                    const secs = Math.floor(seconds % 60);

                    return `${mins}:${secs.toString().padStart(2, "0")}`;
                }

                const currentTime = audio ? audio.currentTime : 0;
                const duration =
                    audio && isFinite(audio.duration)
                        ? audio.duration
                        : 0;

                // Center vertically with the buttons
                const timeY = buttonAreaY + buttonSize / 2;

                // Place times just outside the first/last button
                const timeGap = pw * 0.025;

                ctx.fillStyle = "#ddd";
                ctx.font = `${Math.max(10, buttonSize * 0.22)}px sans-serif`;
                ctx.textBaseline = "middle";

                // Left timer
                ctx.textAlign = "right";
                ctx.fillText(
                    formatTime(currentTime),
                    startX - timeGap,
                    timeY
                );

                // Right timer
                ctx.textAlign = "left";
                ctx.fillText(
                    formatTime(duration),
                    startX + totalButtonsW + timeGap,
                    timeY
                );

                ctx.restore();
            }

            if (win.type == "mail") {
                ctx.save();
                if (win.authMode) {
                    drawMailAuth(win);
                } else {
                    let inOrOut = (win.showSent) ? "SENT" : "INBOX";
                    const buttons = [
                        inOrOut,
                        "NEW",
                        "REPLY",
                        "DELETE",
                        "QUIT"
                    ];

                    const buttonAreaY = win.x1/5;
                    const buttonAreaH = win.xW/20;
                    
                    const pw = win.xP;
                    const px = win.x1;

                    const gap = pw * 0.1;
                    const buttonSize = Math.min(
                        buttonAreaH,
                        (pw * 1.85 - gap * 3) / 4
                    );

                    const totalButtonsW =
                        buttonSize * 2 * buttons.length +
                        gap * (buttons.length - 1);

                    const startX =
                        px + (pw - totalButtonsW) / 2;

                    buttons.forEach((text, i) => {

                        const bx = startX + i * (buttonSize * 2 + gap);
                        const by = win.y1 + (gap*2); //buttonAreaY;

                        if (!win.mailButtons) {
                            win.mailButtons = [];
                        }

                        win.mailButtons[i] = {
                            x: bx,
                            y: by,
                            w: buttonSize * 2,
                            h: buttonSize,
                            action: i
                        };
                        //console.log(win.mailButtons)

                        ctx.save();

                        ctx.shadowColor = "black";
                        ctx.shadowBlur = buttonSize * 0.15;
                        ctx.shadowOffsetY = buttonSize * 0.08;

                        if (mouseDown &&
                            mouseX >= bx &&
                            mouseX <= bx + (buttonSize*2) &&
                            mouseY >= by &&
                            mouseY <= by + buttonSize
                        ) {
                            ctx.fillStyle = brighten(win.backgroundColor, 25);
                        } else {
                            ctx.fillStyle = "#222";
                        }
                        ctx.beginPath();
                        ctx.roundRect(
                            bx,
                            by,
                            buttonSize * 2,
                            buttonSize,
                            buttonSize * 0.2
                        );
                        ctx.fill();

                        ctx.restore();


                        ctx.strokeStyle = brighten(
                            win.backgroundColor,
                            25
                        );

                        ctx.lineWidth = Math.max(1, buttonSize * 2 * 0.04);

                        ctx.beginPath();
                        ctx.roundRect(
                            bx,
                            by,
                            buttonSize * 2,
                            buttonSize,
                            buttonSize * 0.2
                        );
                        ctx.stroke();

                        ctx.fillStyle = "#eee";
                        ctx.font = `${buttonSize * 0.4}px sans-serif`;
                        ctx.textAlign = "center";
                        ctx.textBaseline = "middle";

                        /*/ play/paused button icon
                        if (i == 1) {
                            if (audio && !audio.paused) {
                                text = "⏸";
                            }
                        }*/

                        ctx.fillText(
                            text,
                            bx + (buttonSize * 2) / 2,
                            by + buttonSize / 2
                        );
                    });

                    // inbox window
                    ctx.fillStyle = '#262626';
                    ctx.fillRect(
                        win.x1 + (gap/10), 
                        win.y1 + gap/10,
                        win.xW - (gap/10*2),
                        gap*2 - (gap/10*2)
                    )

                    // message window
                    //ctx.fillStyle = '#363535';
                    ctx.fillRect(
                        win.x1 + (gap/10), 
                        win.y1 + (gap*2.6),
                        win.xW - (gap/10*2),
                        win.yH - (gap/10) - (gap*2.6)
                    )

                    // draw inbox subject lines
                    ctx.font = `${buttonSize * 0.6}px courier`;
                    ctx.textAlign = "left";
                    ctx.textBaseline = "middle";
                    let whichBox = (win.showSent) ? win.sent : win.inbox;
                    let whichOff = (win.showSent) ? win.sentOffset : win.inboxOffset;
                    let whichSel = (win.showSent) ? win.sentMailSelected : win.mailSelected;
                    let h = whichSel;
                    if (whichBox.length > 0) {
                        //console.log(whichBox)
                        let min = Math.min(whichBox.length, 5);
                        for (let i = 0; i < min; i++) {
                            //let max = Math.min(whichBox.length-1, i+whichOff);
                            //console.log(max, whichBox.length)
                            let m = JSON.parse(whichBox[i]);
                            let str = m.from + " - " + m.subject;
                            if (m.read) {
                                ctx.fillStyle = "#818080";
                            } else {
                                ctx.fillStyle = "#d2d2d5";
                            }
                            ctx.fillText(
                                str,
                                win.x1 + (gap/6), 
                                win.y1 + ((buttonSize * 0.75) * i) + ((buttonSize * 0.75)/2),
                                win.xW - gap
                            );
                        }
                    } else {
                        let b = (win.showSent) ? "Sent Mail" : "Inbox"
                        ctx.fillText(
                            `(${b} Empty)`,
                            win.x1 + (gap/6), 
                            win.y1 + gap/4
                        );
                    }

                    ctx.fillStyle = "#b5b2b2";
                    //ctx.font = `${buttonSize * 0.6}px sans-serif`;
                    ctx.font = `${buttonSize * 0.6}px courier`;
                    ctx.textAlign = "left";
                    ctx.textBaseline = "middle";
                    let str = "";
                    //if (win.mailSelected != null) {
                        //console.log("here ", win.mailSelected)
                        let m = (win.showSent) ? win.sentMailSelected : win.mailSelected; 
                        if (m != "undefined" && m != null) {
                            if (!m.read) {
                                m.read = true;
                                for (let i = 0; i < whichBox.length; i++) {
                                    if (JSON.parse(whichBox[i]).messageId == m.messageId) {
                                        console.log("before ", whichBox[i]);
                                        whichBox[i] = JSON.stringify(m);
                                        console.log("after ", whichBox[i]);
                                    }
                                }
                                let arr1 = win.fs.list(`C:\\Email\\${win.user}\\Inbox`, 0, false);
                                let arr = arr1.split("\n");
                                arr.shift();
                                if (arr[0] !== "(empty)") {
                                    win.fs.writeFile(`C:\\Email\\${win.user}\\Inbox\\${m.messageId}`, JSON.stringify(m), 0);
                                    handleBackgroundPersistence(win.fs.save(), "Email read-state save");
                                }
                            } 
                            str = "From: " + m.from + "\n" +
                                "To: " + m.to + "\n" +
                                "Date: " + m.timestamp + "\n" +
                                "Subject: " + m.subject + "\n\n" +
                                m.message;
                        }
                        
                    //} else {
                    //    str = ""
                    //}

                    if (win.text != str) {
                        win.displayLines = [];
                        win.text = str;
                        win.setText(win.text, false);
                    }

                    for (let i = 0; i < 5; i++) {
                        if (
                            mouseX >= win.x1 &&
                            mouseX <= win.x1 + win.xW &&
                            mouseY >= win.y1 + ((buttonSize * 0.8) * i) &&
                            mouseY <= win.y1 + ((buttonSize * 0.8) * i) + (buttonSize * 0.8)
                        ) {
                            ctx.strokeStyle = "#cfcece";
                            h = i;
                        } else {
                            if (win.showSent) {
                                if (win.sentMailSelected == i) {
                                    ctx.strokeStyle = "#2ef002";
                                } else {
                                    ctx.strokeStyle = "#616161";
                                }
                                
                            } else {
                                if (win.mailSelected == i) {
                                    ctx.strokeStyle = "#0e02f0";
                                } else {
                                    ctx.strokeStyle = "#616161";
                                }
                            }
                        }
                        ctx.strokeRect(win.x1,
                            win.y1 + ((buttonSize * 0.8) * i),
                            win.xW,
                            (buttonSize * 0.8))
                    }
                    ctx.strokeStyle = "#cfcece";
                    ctx.strokeRect(win.x1,
                            win.y1 + ((buttonSize * 0.8) * h),
                            win.xW,
                            (buttonSize * 0.8))
                }
        

                ctx.restore();
            }

            // indicator box to resize window
            if (
                mouseX > win.x1 + win.xW - 20 &&
                mouseX < win.x1 + win.xW &&
                mouseY > win.y1 + win.yH - 20 &&
                mouseY < win.y1 + win.yH &&
                win.type != "card" &&
                win.type != "mine" &&
                win.type != "clock"
            ) {
                ctx.strokeRect(
                    win.x1 + win.xW - 20,
                    win.y1 + win.yH - 20,
                    20,
                    20
                );
            }
        }
    }

    function drawSongTitle(titleX, titleY, titleW, titleH, title, win) {
        ctx.save();

        // Clip to title display area
        ctx.beginPath();
        ctx.rect(titleX, titleY, titleW, titleH);
        ctx.clip();

        ctx.fillStyle = "#fff";
        ctx.font = `${titleH * 0.45}px sans-serif`;
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";

        const textWidth = ctx.measureText(title).width;

        const centerX = titleX + titleW / 2;
        const centerY = titleY + titleH / 2;

        if (textWidth > titleW - 20) {
            ctx.textAlign = "left";

            if (!backgroundMusic[0].audio.paused) {
                win.songScrollOffset -= win.songScrollSpeed;
            }

            if (win.songScrollOffset < -textWidth - 50) {
                win.songScrollOffset = titleW;
            }

            ctx.fillText(
                title,
                titleX + win.songScrollOffset,
                centerY
            );
        } else {
            ctx.textAlign = "center";

            ctx.fillText(
                title,
                centerX,
                centerY
            );
        }

        ctx.restore();
    }

    function brighten(hex, percent) {
        const num = parseInt(hex.slice(1), 16);
        const amt = Math.round(255 * (percent / 100));

        let r = Math.min(255, (num >> 16) + amt);
        let g = Math.min(255, ((num >> 8) & 0x00FF) + amt);
        let b = Math.min(255, (num & 0x0000FF) + amt);

        return `rgb(${r}, ${g}, ${b})`;
    }

    function drawBrowserWindow(win) {

    ctx.save();

    ctx.beginPath();

    ctx.rect(
        win.x1,
        win.y1,
        win.xW,
        win.yH
    );

    ctx.clip();


    ctx.drawImage(
        win.surface,
        win.x1,
        win.y1,
        win.xW,
        win.yH
    );


    ctx.restore();


    ctx.strokeStyle = win.rectColor;

    ctx.strokeRect(
        win.x1,
        win.y1,
        win.xW,
        win.yH
    );

}

function cardVector(card, offsetX = 0, offsetY = 0, scale = 1) {
    const rank = card.slice(0, -1).toUpperCase();
    const suit = card.slice(-1).toUpperCase();

    const lines = [];

    function line(x1, y1, x2, y2) {
        lines.push([
            offsetX + x1 * scale,
            offsetY + y1 * scale,
            offsetX + x2 * scale,
            offsetY + y2 * scale
        ]);
    }

    function path(points, closed = false) {
        for (let i = 0; i < points.length - 1; i++) {
            line(
                points[i][0], points[i][1],
                points[i + 1][0], points[i + 1][1]
            );
        }

        if (closed) {
            const a = points[points.length - 1];
            const b = points[0];
            line(a[0], a[1], b[0], b[1]);
        }
    }

    // CARD OUTLINE
    path([[8,0],[92,0],[100,8],[100,132],[92,140],[8,140],[0,132],[0,8]],true);

    // Inner border
    path([[12,5],[88,5],[95,12],[95,128],[88,135],[12,135],[5,128],[5,12]],true);

    const glyphs = {
        A: [[[0,40],[20,0],[40,40]],[[8,25],[32,25]]],
        K: [[[0,0],[0,40]],[[0,20],[35,0]],[[0,20],[35,40]]],
        Q: [[[35,8],[32,4],[26,1],[20,0],[12,2],[6,7],[3,14],[3,26],[7,34],[14,39],[22,40],[29,37],[35,31],[37,24],[37,16],[35,8]],[[25,28],[40,43]]],
        J: [[[0,0],[35,0]],[[28,0],[28,31],[26,36],[22,40],[13,40],[7,38],[3,34],[1,29]]],
        T: [[[0,0],[40,0]],[[20,0],[20,40]]],
        "2": [[[3,8],[6,3],[12,0],[30,0],[36,3],[40,9],[40,14],[37,19],[4,36],[0,40],[40,40]]],
        "3": [[[2,4],[8,0],[31,0],[37,4],[40,9],[40,15],[36,19],[29,20],[36,21],[40,25],[40,32],[36,37],[30,40],[7,40],[2,36]]],
        "4": [[[30,40],[30,0]],[[30,0],[0,27],[0,29],[40,29]]],
        "5": [[[38,0],[5,0],[4,18],[7,18],[13,16],[25,16],[33,19],[38,24],[38,32],[34,37],[28,40],[8,40],[2,36]]],
        "6": [[[35,2],[28,0],[18,0],[10,4],[4,12],[1,22],[2,31],[7,37],[14,40],[25,40],[33,36],[38,30],[38,24],[34,19],[27,16],[18,16],[10,20],[5,26]]],
        "7": [[[1,0],[40,0],[40,4],[18,40]]],
        "8": [[[10,0],[30,0],[37,4],[40,10],[40,15],[37,19],[31,20],[37,21],[40,25],[40,31],[37,36],[30,40],[10,40],[3,36],[0,31],[0,25],[3,21],[9,20],[3,19],[0,15],[0,10],[3,4],[10,0]],[[7,20],[33,20]]],
        "9": [[[15,45],[25,43],[30,40],[36,34],[39,26],[40,16],[38,8],[33,3],[26,0],[15,0],[7,4],[2,10],[1,17],[4,23],[10,27],[18,28],[26,25],[32,20],[37,14]]],
        "10": [[[4,0],[4,40]],[[0,5],[4,0]],[[14,0],[14,40]],[[14,0],[34,0]],[[34,0],[34,40]],[[14,40],[34,40]]]
    };

    const suitGlyphs = {
        H: [[[20,40],[5,25],[0,16],[0,9],[4,3],[10,1],[15,3],[20,10],[25,3],[30,1],[36,3],[40,9],[40,16],[35,25],[20,40]]],
        D: [[[20,0],[40,20],[20,40],[0,20],[20,0]]],
        S: [[[20,0],[15,7],[8,14],[3,21],[2,27],[5,32],[10,34],[15,32],[20,27],[25,32],[30,34],[35,32],[38,27],[37,21],[32,14],[25,7],[20,0]],[[20,27],[20,40]],[[13,40],[27,40]]],
        C: [[[20,4],[16,5],[13,8],[12,12],[13,16],[16,19],[20,22],[17,21],[13,20],[9,21],[6,24],[5,28],[7,31],[10,33],[14,33],[17,31],[19,28],[20,25],[21,28],[23,31],[26,33],[30,33],[33,31],[35,28],[34,24],[31,21],[27,20],[23,21],[20,22],[24,19],[27,16],[28,12],[27,8],[24,5],[20,4]],[[20,25],[20,40]],[[14,40],[26,40]]]
    };

    // ------------------------------------------------------------
    // TOP-LEFT VALUE
    // ------------------------------------------------------------

    const glyph = glyphs[rank];

    if (glyph) {
        for (const p of glyph) {
            const translated = p.map(([x, y]) => [
                11 + x * 0.55,
                9 + y * 0.55
            ]);

            path(translated);
        }
    }

    // Top-left suit
    const suitGlyph = suitGlyphs[suit];

    /*if (suitGlyph) {
        for (const p of suitGlyph) {
            const translated = p.map(([x, y]) => [
                8 + x * 0.65,
                36 + y * 0.65
            ]);

            path(translated);
        }
    }*/

    // ------------------------------------------------------------
    // LARGE CENTER SUIT
    // ------------------------------------------------------------

    if (suitGlyph) {
        for (const p of suitGlyph) {
            const translated = p.map(([x, y]) => [
                50 + (x - 20) * 1.2,
                70 + (y - 20) * 1.2
            ]);

            path(translated);
        }
    }

    // ------------------------------------------------------------
    // BOTTOM-RIGHT VALUE (ROTATED 180°)
    // ------------------------------------------------------------

    if (glyph) {
        for (const p of glyph) {
            const translated = p.map(([x, y]) => [
                89 - x * 0.55,
                131 - y * 0.55
            ]);

            path(translated);
        }
    }

    return lines;
}

function drawCardLines(win, lines) {
    ctxCards.beginPath();

    for (const l of lines) {
        ctxCards.moveTo(l[0]+win.x1, l[1]+win.y1);
        ctxCards.lineTo(l[2]+win.x1, l[3]+win.y1);
    }

    ctxCards.stroke();
}

function drawEmptyStackIndicator() {
    if (
        mouseX > player.cX &&
        mouseX < player.cX + (100*player.cScale) &&
        mouseY > player.cY &&
        mouseY < player.cY + (140*player.cScale)
    ) {
        ctxCards.strokeStyle = '#ff00ee';
        ctxCards.strokeRect(
            player.cX,
            player.cY,
            100*player.cScale,
            140*player.cScale
        );
    }
}

function drawAceholes() {
    const y = player.cY;
    const w = 100 * player.cScale;
    const h = 140 * player.cScale;
    // check the aceholes
    for (let i = 0; i < 4; i++) {
        const x = player.cX + (i + 3) * (120 * player.cScale);
        if (
            mouseX > x &&
            mouseX < x + w &&
            mouseY > y &&
            mouseY < y + h
        ) {
            // is the hole empty? draw a little indicator for player comprehension
            if (player.cHoles[i].length < 1) {
                ctxCards.strokeStyle = '#ffff00';
                ctxCards.strokeRect(x, y, w, h);
            }
        }
    }
}

function drawCards() {
    // if the card deck loaded and not stored, 
    // draw empty stack and Acehole indicators
    if (
        !player.cStored &&
        player.cardWindow.length > 1
    ) {
        ctxCards.lineWidth = 2;
        if (player.cStack < 1) {
            drawEmptyStackIndicator();
        }
        drawAceholes();

    }
    
    // copy cards to main ctx
    ctx.drawImage(cCards, 0, 0);

    /*if (player.cardWindow.length > 1) {
        cardDebug();
    }*/
}

function drawMailAuth(win) {
    const fW = win.xW / 4;
    const fH = win.yH / 10;
    const fields = ["Host:", "User:","Password:"];
    const strings = [win.host, win.user];
    let pStr = "";
    for (let i = 0; i < win.password.length; i++) {
        pStr += "*";
    }
    strings.push(pStr);

    if (win.xP == win.xW) {
        ctx.fillStyle = '#f7f5f5';
        ctx.font = "22px arial"; //scaleFont(0.02, "Courier new");
        ctx.fillText(
            "ZMail Client v2.00m",
            win.x1 + (win.xW/8),
            win.y1 + (win.yH/8)
        );
    }

    ctx.font = "22px Courier new"; //scaleFont(0.02, "arial");
    for (let i = 0; i < fields.length; i++) {
        ctx.fillStyle = '#030303';
        ctx.fillRect(
            win.x1 + (win.xP/3) - (fW/2),
            win.y1 + (win.yP/3) - (fH/4) + (win.yP/5 * i),
            win.xP/1.8,
            win.xP/15
        );

        let f = fields[i];

        if (win.xP == win.xW) {
            ctx.fillStyle = '#c8c8c8';
            ctx.fillText(
                f,
                win.x1 + (win.xP/3) - (fW/2),
                win.y1 + (win.yP/3) - (fH/4) + (win.yP/5 * i) - 10
            );
        }
    
        if (win.xP == win.xW) {
            ctx.fillStyle = '#f7f5f5';
            ctx.fillText(
                strings[i],
                win.x1 + (win.xP/3) - (fW/2) + win.xP/15,
                win.y1 + (win.yP/3) - (fH/4) + (win.yP/5 * i) + win.xP/22
            );
        }
    }

    if (win.xP == win.xW) {
        ctx.fillStyle = '#f71111';
        ctx.font = "22px Courier new"; //scaleFont(0.02, "Courier new");
        ctx.fillText(
            win.text,
            win.x1 + (win.xW/4),
            win.y1 + ((win.yP/8)*7)
        );
    }

    // focus outline indicator
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#f5f1f1';
    ctx.strokeRect(
        win.x1 + (win.xP/3) - (fW/2),
        win.y1 + (win.yP/3) - (fH/4) + (win.yP/5 * win.focusNum),
        win.xP/1.8,
        win.xP/15
    );
}

function drawArch(
    city0,
    city1,
    color = "#0000FF",
    height = 0.18,
    point = 100,
    launchTime
) {
    if (gameTimer.elapsed() >= launchTime) {
        // --------------------------------------------------
        // Convert geographic coordinates to screen coordinates
        // --------------------------------------------------
        const x0 = (city0.lon * mapScale) + mapXOff;
        const y0 = (-city0.lat * mapScale) + mapYOff;

        const x1 = (city1.lon * mapScale) + mapXOff;
        const y1 = (-city1.lat * mapScale) + mapYOff;

        // --------------------------------------------------
        // Distance between cities in screen coordinates
        // --------------------------------------------------
        const dx = x1 - x0;
        const dy = y1 - y0;
        const distance = Math.hypot(dx, dy);

        if (distance < 1) return;

        // --------------------------------------------------
        // SCREEN-SPACE styling
        //
        // These should NOT change with mapScale.
        // --------------------------------------------------
        const lineWidth = Math.max(2, 0.3 * mapScale);
        const dashLength = 1.5 * mapScale;
        const gapLength = 0.5 * mapScale;

        let ballRadius;

        // --------------------------------------------------
        // ARCH GEOMETRY
        //
        // Height is proportional to the distance between
        // the cities. Since distance already contains
        // mapScale, the entire arch scales proportionally.
        //
        // Do NOT multiply archHeight by mapScale again.
        // --------------------------------------------------
        const archHeight = distance * height;

        // --------------------------------------------------
        // Perpendicular vector
        // --------------------------------------------------
        const perpX = -dy / distance;
        const perpY = dx / distance;

        // Always point north/up
        const direction = perpY > 0 ? -1 : 1;

        const nx = perpX * direction;
        const ny = perpY * direction;

        // --------------------------------------------------
        // Quadratic Bézier control point
        // --------------------------------------------------
        const cx = (x0 + x1) / 2;
        const cy = (y0 + y1) / 2;

        const cpx = cx + nx * archHeight;
        const cpy = cy + ny * archHeight;

        // --------------------------------------------------
        // Clamp progress
        // --------------------------------------------------
        const t = Math.max(0, Math.min(100, point)) / 100;

        // --------------------------------------------------
        // Ball size
        //
        // Keep the ball in screen pixels so it doesn't
        // change size when zooming.
        // --------------------------------------------------
        if (point == 100) {
            //console.log(!city1.nuked) 
            city1.nukeCounter += 0.2;
            city1.nukeCounter = Math.min(city1.nukeCounter, 20);
            ballRadius = (city1.nukeCounter/10) * mapScale;
        } else {;
            city1.nukeCounter = 0.25 * mapScale;
            ballRadius =  city1.nukeCounter;
        }

        // ICBM damage to city and nodes
        if (point == 100 && !city1.nuked) {
            city1.nuked = true;
            //console.log(!city1.nuked) 

            // kill player if direct nuke hit
            if (cities.indexOf(city1) == 0) {
                alert(`You have been killing in a nuclear attack on ${city1.name}. Game data deleted`);
                H2K_resetGameData()
                .then(() => location.reload())
                .catch(error => console.error("[Hacker2000] Game-over reset aborted before deletion:", error));
            }

            // --------------------------------------------------
            // Nuke origin
            // --------------------------------------------------
            const lat0 = city1.lat;
            const lon0 = city1.lon;

            // --------------------------------------------------
            // Damage to nodes
            // --------------------------------------------------
            for (let n of nodes) {
                const distance = distanceKm(lat0, lon0, n.latitude, n.longitude);
                // km blast radius
                if (distance < 200) {
                    if (!n.nuked) {
                        n.nuked = true;
                        mapNodeSteps = nodes.length - 1;
                        if (player.nodeStack.includes(n.id)) {
                            const i = player.nodeStack.indexOf(n.id);
                            // Remove this node and everything after it
                            player.nodeStack = player.nodeStack.slice(0, i);
                        }
                        // ayer if node 0 in blast radius
                        if (nodes.indexOf(n) == 0) {
                            alert(`You were too close to the blast radius of the attack on ${n.city} and have been knocked off-line. Game data deleted.`);
                            H2K_resetGameData()
                .then(() => location.reload())
                .catch(error => console.error("[Hacker2000] Game-over reset aborted before deletion:", error));
                        }
                    }
                }
            }

            // --------------------------------------------------
            // Damage to cities
            // --------------------------------------------------
            for (let city of cities) {
                const distance = distanceKm(lat0, lon0, city.lat, city.lon);
                // km blast radius
                if (distance < 200) {
                    if (!city.nuked) {
                        city.nuked = true;
                        mapCitiesSteps = cities.length - 1;
                        /*console.log(
                            "Nuked:",
                            n.name,
                            "distance:",
                            distance,
                            "km"
                        );*/

                        // kill player if city 0 in blast radius
                        if (nodes.indexOf(city) == 0) {
                            alert(`You were too close to the blast radius in ${city.name} and have died. Game data deleted.`);
                            H2K_resetGameData()
                .then(() => location.reload())
                .catch(error => console.error("[Hacker2000] Game-over reset aborted before deletion:", error));
                        }
                    }
                }
            }
        }


        // --------------------------------------------------
        // Position of ball on curve
        // --------------------------------------------------
        const u = 1 - t;

        const px =
            u * u * x0 +
            2 * u * t * cpx +
            t * t * x1;

        const py =
            u * u * y0 +
            2 * u * t * cpy +
            t * t * y1;

        // --------------------------------------------------
        // Control point for partial curve
        // --------------------------------------------------
        const partialCpx = x0 + t * (cpx - x0);
        const partialCpy = y0 + t * (cpy - y0);

        ctx.save();


        // --------------------------------------------------
        // Dashed arch
        // --------------------------------------------------
        if (point == 100) {
            ctx.strokeStyle = "#4b4a4a";
        } else {
            ctx.strokeStyle = color;
        }

        ctx.lineWidth = lineWidth;
        ctx.lineCap = "butt";

        ctx.setLineDash([dashLength, gapLength]);

        if (point == 100) {
            ctx.lineDashOffset = 0;
        } else {
            ctx.lineDashOffset = player.archDashOffset;

            ctx.beginPath();

            ctx.moveTo(x0, y0);

            ctx.quadraticCurveTo(
                partialCpx,
                partialCpy,
                px,
                py
            );

            ctx.stroke();
        }

        // --------------------------------------------------
        // Ball
        // --------------------------------------------------
        ctx.setLineDash([]);

        if (point == 100) {
            ctx.fillStyle = "#82f81c";
            ctx.globalAlpha = 0.35;
        } else {
            ctx.fillStyle = "#FFFFFF";
            ctx.globalAlpha = 1;
        }

        ctx.beginPath();

        ctx.arc(
            px,
            py,
            ballRadius,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.globalAlpha = 1;

        // --------------------------------------------------
        // Text
        // scale and clamp at 20px
        // --------------------------------------------------
        const fontSize = scaledFontSize(1.5, 20);
        ctx.font = `${fontSize}px arial`;

        // Keep line spacing proportional to the actual font size
        const lineGap = fontSize * 1.1;

    
        if (point == 100) {
            // ICMB reached target, print casualties
            if (mouseX > px - 5 &&
                mouseX < px + 5 &&
                mouseY > py - 5 &&
                mouseY < py + 5
            ) {
                shadowText(
                    ctx,
                    `Target: ${city1.name}, ${city1.country}`,
                    px + 10,
                    py + 5,
                    2,
                    "#FFFFFF",
                    "#000000"
                );
                shadowText(
                    ctx,
                    `Est. casualties: ${city1.population}`,
                    px + 10,
                    py + 5 + lineGap,
                    2,
                    "#FFFFFF",
                    "#000000"
                );
            }
        } else {
            if (mouseX > px - 10 &&
                mouseX < px + 10 &&
                mouseY > py - 10 &&
                mouseY < py + 10
            ) {
                // ICBM in transit, show ETA
                shadowText(
                    ctx,
                    `Target: ${city1.name}, ${city1.country}`,
                    px + 10,
                    py + 5,
                    2,
                    "#FFFFFF",
                    "#000000"
                );
                shadowText(
                    ctx,
                    `ETA: ${nukeProgress(city0, city1, launchTime).eta}`,
                    px + 10,
                    py + 5 + lineGap,
                    2,
                    "#FFFFFF",
                    "#000000"
                );
            }
        }
        ctx.restore();
    }
}

function shadowText(c1, text, x, y, dist, foreCol, backCol) {
    c1.fillStyle = backCol;
    c1.fillText(text, x - dist, y - dist);
    c1.fillText(text, x + dist, y + dist);
    c1.fillStyle = foreCol;
    c1.fillText(text, x, y);
}

function drawIntro() {
    mapSteps = 1;
    mapInc = 0;
    mapCitiesSteps = 0;
    mapNodeSteps = 0;
    mapNodeStackSteps = 0;
    //ctx.font = Math.max(20, Math.min(20, 12 * mapScale)) + "px courier";
    ctx.font = 24 + "px PerfectDOS";

    // falling letters
    let x = 0;
    let y = 0;
    for (let i = 0; i < introText0.length; i ++) {
        let char = introText0[i];
        if (introStep > i) {
            let col = "#08c801fb";
            if (
                mouseX > 100 + (15 * x) - 30 &&
                mouseX < 100 + (15 * x) + 45 &&
                mouseY > 60 + (30 * y) - 60 &&
                mouseY < 60 + (30 * y) + 30
            ) {
                
                if (char != " " && char != "\n") {
                    const hex = "0123456789ABCDEF";
                    char = hex[getRandInt(hex.length-1)];
                    col = `#${char}0${char}0${char}0`;
                }
            }
            shadowText(
                ctx,
                char,
                100 + (15 * x),
                60 + (30 * y),
                4,
                col,
                "#000000"
            ); 
        } else if (i > introStep && i - 10 < introStep) {
            const hex = "0123456789ABCDEF";
            let col = `#00${10 - (i - introStep)}000`;
            shadowText(
                ctx,
                char,
                80 + (15 * x),
                60 + (30 * y) + ((i - introStep) * 4),
                4,
                col,
                "#000000"
            );
        }

        x ++;
        if ((15 * x) + 250 >= getWidth() && char == " ") {
            x = 0;
            y ++;
        }
        // sentence breaks
        if (char == "\n") {
            x = 0;
            y ++;
        }
    }
    introStep ++;

    if (introStep > 600) {
        ctx.font = 150 + "px PerfectDOS";
        let r = getRandInt(20);
        let s = "";
        let w = 84;
        for (let l = 0; l < introText1.length; l ++) {
            if (
                getRandInt(130) == 0 ||
                (
                    mouseX > 100 + (w * l) &&
                    mouseX < 100 + (w * l) + w &&
                    mouseY > (y * 30) + 75 &
                    mouseY < (y * 30) + 75 + 150
                )
            ) {
                //ctx.strokeRect(100 + (w * l), (y * 30) + 75, 80, 150)
                //ctx.strokeRect(100, (y * 30) + 75, w*introText1.length, 150)
                const hex = "0123456789ABCDEF";
                s += hex[getRandInt(hex.length)];
            } else {
                s += introText1[l];
            }
        }
        //let rText = introText5;
        if (r == 1) {
            if (getRandInt(30) == 0) {
                r = getRandInt(26);
            } else {
                r = 4
            }
        } else {
            r = 4;
        }
        shadowText(
            ctx,
            s,
            100,
            (y * 30) + 200,
            0,
            "#08c801fb",
            "#028a16"
        );
        ctx.font = 40 + "px PerfectDOS";
        shadowText(
            ctx,
            gameTimer.formatted(),
            100,
            (y * 30) + 250,
            3,
            "#08c801fb",
            "#000000"
        );
    }
}
