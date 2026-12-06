(() => {
    const SVG_ID = 'circle';
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const NAMES = ['C', 'G', 'D', 'A', 'E', `B`, 'G\u266D', 'D\u266D', 'A\u266D', 'E\u266D', 'B\u266D', 'F'];
    const THETA_MAX = NAMES.length;
    const RADIUS = 145;
    const cells = [];

    addEventListener('load', () => {
        const svg = document.getElementById(SVG_ID);
        const {width: svg_w, height: svg_h} = svg.viewBox.baseVal;

        while (svg.firstChild) {
            svg.removeChild(svg.lastChild);
        }

        const g = document.createElementNS(SVG_NS, 'g');
        g.setAttribute('transform', `translate(${svg_w / 2} ${svg_h / 2})`);
        svg.appendChild(g);

        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('class', 'outline');
        c.setAttribute('r', RADIUS);
        g.appendChild(c);

        for (const [theta, name] of NAMES.entries()) {
            const s = document.createElementNS(SVG_NS, 'line');
            s.setAttribute('class', 'outline');
            g.appendChild(s);

            const t = document.createElementNS(SVG_NS, 'text');
            t.setAttribute('class', 'chord');
            t.textContent = name;
            g.appendChild(t);

            cells.push({
                theta: theta,
                lx1: s.x1.baseVal,
                ly1: s.y1.baseVal,
                lx2: s.x2.baseVal,
                ly2: s.y2.baseVal,
                tx: t.x.baseVal.appendItem(svg.createSVGLength()),
                ty: t.y.baseVal.appendItem(svg.createSVGLength()),
            });
        }

        const p = makeSectorPath(-1.5, 1.5, RADIUS * 0.5, RADIUS);
        p.setAttribute('class', 'highlight');
        g.appendChild(p);

        const but = document.createElementNS(SVG_NS, 'rect');
        but.setAttribute('class', 'clicky');
        but.addEventListener('click', click);
        svg.appendChild(but);

        rot(0);
    });

    function pol2rect(theta, radius) {
        const theta_radians = (theta / THETA_MAX) * Math.PI * 2;
        const x = radius * Math.cos(theta_radians);
        const y = radius * Math.sin(theta_radians);
        return [x, y];
    }

    function makeSectorPath(t1, t2, r1, r2) {
        const [x1, y1] = pol2rect(t1, r2);
        const [x2, y2] = pol2rect(t2, r2);
        const [x3, y3] = pol2rect(t2, r1);
        const [x4, y4] = pol2rect(t1, r1);
        const largeArc = Math.abs(t2 - t1) > THETA_MAX / 2;
        const sweep = t2 > t1;

        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d',
            `M ${x1} ${y1} ` +
            `A ${r2} ${r2} 0 ${largeArc ? 1 : 0} ${sweep ? 1 : 0} ${x2} ${y2} ` +
            `L ${x3} ${y3} ` +
            `A ${r1} ${r1} 0 ${largeArc ? 1 : 0} ${sweep ? 0 : 1} ${x4} ${y4} ` +
            'Z'
        );

        return path;
    }

    function rot(ang) {
        for (const c of cells) {
            [c.lx1.value, c.ly1.value] = pol2rect(c.theta + ang + 0.5, RADIUS * 0.5);
            [c.lx2.value, c.ly2.value] = pol2rect(c.theta + ang + 0.5, RADIUS);
            [c.tx.value, c.ty.value] = pol2rect(c.theta + ang, RADIUS * 0.75);
        }
    }

    let ang = 0;
    function click(e) {
        ang += 0.333;
        rot(ang);
    }
})();
