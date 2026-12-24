/* <possum>DON'T TOUCH MY TRASH!</possum> */

(() => {
    "use strict";

    const RADII = [100, 225, 330];  // inner, middle, outer
    const ROTATE_DUR_MS = 400;
    const DEGREE_LABELS = [  // theta, major?, display text
        [0,  true,  "\u2160"],
        [-1, false, "\u2171"],
        [1,  false, "\u2172"],
        [-1, true,  "\u2163"],
        [1,  true,  "\u2164"],
        [0,  false, "\u2175"],
        [2,  false, "\u2176\u00B0"],
    ];
    const NOTES = ["C", "G", "D", "A", "E", "B", "F\u266F", "D\u266D", "A\u266D", "E\u266D", "B\u266D", "F"];
    const NOTES_MINOR = ["A", "E", "B", "F\u266F", "C\u266F", "G\u266F", "D\u266F", "B\u266D", "F", "C", "G", "D"];
    const NUM_NOTES = NOTES.length;
    const BARS = [  // key note, chord note, major?
        [3, 4, true],
        [3, 3, true],
        [3, 2, false],
        [3, 4, true],
        [3, 3, true],
        [2, 2, true],
        [2, 1, false],
        [2, 3, true],
        [2, 2, true],
        [2, 1, true],
        [2, 3, true],
        [2, 1, false],
        [2, 1, true],
        [2, 2, true],
    ];
    const NUM_BARS = BARS.length;
    const LYRICS = [  // bar, start-of-line?, display text
        [0,  true,  "So this is"],
        [1,  false, "Christmas / And what have you"],
        [2,  false, "done"],
        [2,  true,  "Another year"],
        [3,  false, "over / And a new one just"],
        [4,  false, "begun"],
        [4,  true,  "And so this is"],
        [5,  false, "Christmas / I hope you had"],
        [6,  false, "fun"],
        [6,  true,  "The near and the"],
        [7,  false, "dear ones / The old and the"],
        [8,  false, "young"],
        [8,  true,  "A very merry"],
        [9,  false, "Christmas / And a happy New"],
        [10, false, "Year"],
        [10, true,  "Let\u2019s hope it\u2019s a"],
        [11, false, "good one"],
        [12, false, "/ Without any"],
        [13, false, "fear"],
        [0,  false, "\u2026"]
    ];

    const sectorDrawFns = [];
    const sectorActivateFns = [];
    let currentBar = 1;  // skip initial "So this is..."
    let currentKey = 0;
    let rotateTs1 = null;
    let rotateTs2 = null;
    let rotateTheta1 = null;
    let rotateTheta2 = null;

    function barBefore(b) {
        b--;
        if (b < 0) b = NUM_BARS - 1;

        return b;
    }

    function barAfter(b) {
        b++;
        if (b >= NUM_BARS) b = 0;

        return b;
    }

    function chordName(theta, isMajor) {
        const noteSet = isMajor? NOTES : NOTES_MINOR;

        return `${noteSet[theta]}${isMajor ? "" : "m"}`;
    }

    function isElementVisible(el) {
        const rect = el.getBoundingClientRect();
        const vw = window.innerWidth || document.documentElement.clientWidth;
        const vh = window.innerHeight || document.documentElement.clientHeight;

        return (rect.right >= 0 && rect.bottom >= 0 && rect.left < vw && rect.top < vh);
    }

    function makeSvgEl(name, attrs = {}, parent = null) {
        const el = document.createElementNS("http://www.w3.org/2000/svg", name);

        for (const [key, value] of Object.entries(attrs)) {
            el.setAttribute(key, value);
        }

        if (parent) parent.append(el);

        return el;
    }

    function getBoundingBox(el) {
        // https://bugs.webkit.org/show_bug.cgi?id=211282
        // return el.getBBox();
        const tspPos = el.getStartPositionOfChar(0);

        return {
            x: tspPos.x,
            y: tspPos.y,
            width: el.getComputedTextLength(),
            height: el.getExtentOfChar(0).height
        };
    }

    function pol2rect(theta, radius) {
        const thetaRadians = (theta / NUM_NOTES) * Math.PI * 2;
        const x = radius * Math.cos(thetaRadians);
        const y = radius * Math.sin(thetaRadians);

        return [x, y];
    }

    function sectorPath(theta1, theta2, r1, r2) {
        const [x1, y1] = pol2rect(theta1, r2);
        const [x2, y2] = pol2rect(theta2, r2);
        const [x3, y3] = pol2rect(theta2, r1);
        const [x4, y4] = pol2rect(theta1, r1);
        const largeArc = Math.abs(theta2 - theta1) > NUM_NOTES / 2;
        const sweep = theta2 > theta1;

        return `M ${x1} ${y1} ` +
               `A ${r2} ${r2} 0 ${largeArc ? 1 : 0} ${sweep ? 1 : 0} ${x2} ${y2} ` +
               `L ${x3} ${y3} ` +
               `A ${r1} ${r1} 0 ${largeArc ? 1 : 0} ${sweep ? 0 : 1} ${x4} ${y4} ` +
               "Z";
    }

    function arrowPath(fromX, fromY, toX, toY, width = 10, spread = Math.PI / 6) {
        const theta = Math.atan2(toY - fromY, toX - fromX);
        const xa = toX - (Math.cos(theta - spread) * width);
        const ya = toY - (Math.sin(theta - spread) * width);
        const xb = toX - (Math.cos(theta + spread) * width);
        const yb = toY - (Math.sin(theta + spread) * width);

        return `M ${fromX} ${fromY} L ${toX} ${toY} ` +
               `M ${xa} ${ya} L ${toX} ${toY} L ${xb} ${yb} Z`;
    }

    function drawCircle(parent, fudge = 25) {
        const [rInner, rMiddle, rOuter] = RADII;
        const majorRing = (rMiddle + rOuter) / 2;
        const minorRing = (rInner + rMiddle) / 2;

        for (let theta = 0; theta < NUM_NOTES; theta++) {
            const sectorMaj = makeSvgEl("path", {class: "sector"}, parent);
            const textMaj = makeSvgEl("text", {}, parent);
            textMaj.textContent = chordName(theta, true);

            sectorDrawFns.push((t) => {
                const [x, y] = pol2rect(t + theta, majorRing + fudge);
                textMaj.setAttribute("x", x);
                textMaj.setAttribute("y", y);
                sectorMaj.setAttribute("d", sectorPath(t + theta - 0.5, t + theta + 0.5, rMiddle, rOuter));
            });

            const sectorMin = makeSvgEl("path", {class: "sector"}, parent);
            const textMin = makeSvgEl("text", {}, parent);
            textMin.textContent = chordName(theta, false);

            sectorDrawFns.push((t) => {
                const [x, y] = pol2rect(t + theta, minorRing + fudge);
                textMin.setAttribute("x", x);
                textMin.setAttribute("y", y);
                sectorMin.setAttribute("d", sectorPath(t + theta - 0.5, t + theta + 0.5, rInner, rMiddle));
            });

            sectorActivateFns.push((note, major, className = "active") => {
                sectorMaj.classList.remove(className);
                sectorMin.classList.remove(className);
                if (note === theta) {
                    (major ? sectorMaj : sectorMin).classList.add(className);
                }
            });
        }

        for (const [theta, major, label] of DEGREE_LABELS) {
            const [x, y] = pol2rect(theta, (major ? majorRing : minorRing) - fudge);
            const deg = makeSvgEl("text", {x: x, y: y, class: "degree"}, parent);
            deg.textContent = `(${label})`;
        }

        makeSvgEl("path", {d: sectorPath(1.5, 10.5, rMiddle, rOuter), class: "key-overlay"}, parent);
        makeSvgEl("path", {d: sectorPath(2.5, 10.5, rInner, rMiddle), class: "key-overlay"}, parent);
    }

    function drayKeyIndicator(parent, arrowLen = 30, margin = 5) {
        makeSvgEl("path", {d: arrowPath(arrowLen, 0, 0, 0)}, parent);
        makeSvgEl("text", {id: "key-label", x: arrowLen + margin, y: 0}, parent);
    }

    function drawLyrics(parent, newlineDy = "3.25em", spaceDx = "0.25em") {
        function clickHandler(event) {
            event.stopPropagation();
            currentBar = this.dataset.bar;
            activate();
        }

        let prevBar = null;
        const chordQueue = [];

        for (const [bar, needsNewLine, lyric] of LYRICS) {
            // Draw one fragment of lyrics
            const attrs = {"data-bar": bar};
            if (needsNewLine) {
                attrs.x = 0;
                attrs.dy = newlineDy;
            } else {
                attrs.dx = spaceDx;
            }
            const lyricEl = makeSvgEl("tspan", attrs, parent);
            lyricEl.textContent = lyric;
            lyricEl.addEventListener("click", clickHandler);

            // Queue one chord if the lyric fragment is a chord change
            if (bar !== prevBar) {
                prevBar = bar;
                const {x, y, height} = getBoundingBox(lyricEl);
                const chordEl = makeSvgEl("tspan", {"data-bar": bar, x: x, y: y - height});
                const [, theta, major] = BARS[bar];
                chordEl.textContent = chordName(theta, major);
                chordEl.addEventListener("click", clickHandler);
                chordQueue.push(chordEl);
            }
        }

        // Defer drawing chords to avoid interfering with lyric dx/dy
        parent.append(...chordQueue);
    }

    function drawButtons(parent, width = 150, height = 60) {
        const pad = height / 2;

        const bb = makeSvgEl("g", {class: "button back"}, parent);
        makeSvgEl("rect", {width: width, height: height}, bb);
        makeSvgEl("path", {d: arrowPath(width - pad, pad, pad, pad)}, bb);
        bb.addEventListener("click", (event) => {
            event.stopPropagation();
            currentBar = barBefore(currentBar);
            activate();
        });

        const fb = makeSvgEl("g", {class: "button forward"}, parent);
        makeSvgEl("rect", {width: width, height: height}, fb);
        makeSvgEl("path", {d: arrowPath(pad, pad, width - pad, pad)}, fb);
        fb.addEventListener("click", (event) => {
            event.stopPropagation();
            currentBar = barAfter(currentBar);
            activate();
        });
    }

    function activate(pad = 7) {
        const tspans = document.querySelectorAll(`#lyrics tspan[data-bar="${currentBar}"]`);
        const hlContainer = document.getElementById("highlights-container");

        hlContainer.replaceChildren();
        tspans.forEach((tspan) => {
            const bbox = getBoundingBox(tspan);
            makeSvgEl("rect", {
                x: bbox.x - pad,
                y: bbox.y - bbox.height,  // ignore pad; it ends up too high
                width: bbox.width + (2 * pad),
                height: bbox.height + (2 * pad),
                rx: pad,
                ry: pad,
                class: "highlight"
            }, hlContainer);
        });

        const [key, chord, maj] = BARS[currentBar];

        for (const a of sectorActivateFns) {
            a(chord, maj);
        }

        if (key != currentKey) {
            rotateTheta1 = currentKey;
            rotateTheta2 = key;
            requestAnimationFrame(rotateCircle);
            currentKey = key;
            document.getElementById("key-label").textContent = `Key: ${chordName(key, true)}`;
        }
    }

    function rotateCircle(ts) {
        let running = true;

        if (rotateTs1 === null) {
            rotateTs1 = ts;
            rotateTs2 = ts + ROTATE_DUR_MS;
        }

        const progress = (ts - rotateTs1) / (rotateTs2 - rotateTs1);
        const dist = Math.abs(rotateTheta2 - rotateTheta1) * progress;
        let t = (rotateTheta2 > rotateTheta1) ? rotateTheta1 + dist : rotateTheta1 - dist;

        if (progress >= 1) {
            t = rotateTheta2;
            rotateTs1 = rotateTs2 = rotateTheta1 = rotateTheta2 = null;
            running = false;
        }

        for (const d of sectorDrawFns) {
            d(-t);
        }

        if (running) requestAnimationFrame(rotateCircle);
    }

    addEventListener("load", () => {
        const svg = document.getElementById("circle");

        function tryInit() {
            if (isElementVisible(svg)) {
                removeEventListener("scroll", tryInit);
                svg.replaceChildren();

                const circleG = makeSvgEl("g", {class: "circle-container"}, svg);
                drawCircle(circleG);

                const keyG = makeSvgEl("g", {class: "key-indicator"}, svg);
                drayKeyIndicator(keyG);

                const lyricsG = makeSvgEl("g", {class: "lyrics-container"}, svg);
                makeSvgEl("g", {id: "highlights-container"}, lyricsG);
                const lyricsText = makeSvgEl("text", {id: "lyrics"}, lyricsG);
                drawLyrics(lyricsText);

                drawButtons(svg);

                activate();
            }
        }

        addEventListener("scroll", tryInit);
        tryInit();
    });
})();
