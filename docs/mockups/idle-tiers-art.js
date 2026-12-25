var Hunt = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// src/ghosts/hunt/brush.ts
	const INKLINE = "#2a2240";
	/** A filled ellipse with hard pixel edges. */
	function ell(x, cx, cy, rx, ry, c) {
		x.fillStyle = c;
		for (let j = -Math.floor(ry); j <= ry; j++) {
			const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - j * j / (ry * ry + .5))));
			x.fillRect(Math.round(cx) - half, Math.round(cy) + j, half * 2 + 1, 1);
		}
	}
	/** Puts a two pixel dark line round everything drawn so far. */
	function outline(x, w, h) {
		for (let n = 0; n < 2; n++) {
			const d = x.getImageData(0, 0, w, h).data, solid = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 200;
			x.fillStyle = INKLINE;
			for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!solid(i, j) && (solid(i + 1, j) || solid(i - 1, j) || solid(i, j + 1) || solid(i, j - 1))) x.fillRect(i, j, 1, 1);
		}
	}
	/** Everything a drawing is made with, in grid cells. `at` moves every point, to swing a weapon. */
	function brush(x, s, at) {
		const px = (n) => Math.round(n * s);
		const move = (p) => at ? at(p) : p;
		/** A filled shape with hard pixel edges. */
		const poly = (points, c) => {
			const pts = points.map(move).map(([a, b]) => [a * s, b * s]), ys = pts.map((p) => p[1]);
			x.fillStyle = c;
			for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
				const mid = y + .5, cross = [];
				pts.forEach(([x1, y1], i) => {
					const [x2, y2] = pts[(i + 1) % pts.length];
					if (y1 <= mid !== y2 <= mid) cross.push(x1 + (mid - y1) / (y2 - y1) * (x2 - x1));
				});
				cross.sort((a, b) => a - b);
				for (let i = 0; i + 1 < cross.length; i += 2) x.fillRect(Math.round(cross[i]), y, Math.round(cross[i + 1]) - Math.round(cross[i]), 1);
			}
		};
		const box = (a, b, w, h, c) => {
			if (at && (w > 1.2 || h > 1.2)) {
				poly([
					[a, b],
					[a + w, b],
					[a + w, b + h],
					[a, b + h]
				], c);
				return;
			}
			if (at) {
				const [cx, cy] = at([a + w / 2, b + h / 2]);
				a = cx - w / 2;
				b = cy - h / 2;
			}
			x.fillStyle = c;
			x.fillRect(px(a), px(b), Math.max(1, px(a + w) - px(a)), Math.max(1, px(b + h) - px(b)));
		};
		const oval = (cx, cy, rx, ry, c) => {
			const [a, b] = move([cx, cy]);
			ell(x, px(a), px(b), px(rx), px(ry), c);
		};
		const line = (from, to, w, c) => {
			const a = move(from), b = move(to), steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * s) || 1, t = Math.max(1, px(w));
			x.fillStyle = c;
			for (let i = 0; i <= steps; i++) x.fillRect(Math.round((a[0] + (b[0] - a[0]) * i / steps) * s - t / 2), Math.round((a[1] + (b[1] - a[1]) * i / steps) * s - t / 2), t, t);
		};
		/** A round part lit from the upper left, with its own dark edge so it stands out from what is behind. */
		const ball = (cx, cy, rx, ry, dark, mid, light) => {
			oval(cx, cy, rx + .5, ry + .5, INKLINE);
			oval(cx, cy, rx, ry, dark);
			oval(cx - rx * .1, cy - ry * .12, rx * .85, ry * .82, mid);
			oval(cx - rx * .32, cy - ry * .42, rx * .4, ry * .3, light);
		};
		/** A flat part with its own dark edge. */
		const shape = (points, c) => {
			points.forEach((p, i) => line(p, points[(i + 1) % points.length], .8, INKLINE));
			poly(points, c);
		};
		/** Draws only on what is already there ('source-atop'), or only behind it ('destination-over'). */
		const layer = (how, fn) => {
			x.save();
			x.globalCompositeOperation = how;
			fn();
			x.restore();
		};
		/** Grain on what is already there, never outside it. */
		const grain = (a, b, w, h, n, c) => layer("source-atop", () => {
			for (let i = 0; i < n; i++) box(a + i * 7.31 % w, b + (i * 3.77 + i * i / 9) % h, .34, .34, c);
		});
		const eye = (cx, cy, r, iris) => {
			oval(cx, cy, r + .35, r + .35, INKLINE);
			oval(cx, cy, r, r, iris);
			oval(cx + .15, cy + .2, r * .55, r * .7, "#241d3c");
			box(cx - r * .6, cy - r * .7, .7, .7, "#fff");
			box(cx + r * .3, cy + r * .35, .34, .34, "#fff");
		};
		return {
			box,
			oval,
			poly,
			line,
			ball,
			shape,
			layer,
			grain,
			eye
		};
	}
	// src/ghosts/hunt/arms.ts
	/** The nine weapons of the classes, each drawn in six tiers and with an attack of its own. */
	const clamp = (n) => Math.max(0, Math.min(1, n));
	const ease = (n) => {
		const p = clamp(n);
		return p * p * (3 - 2 * p);
	};
	/** Runs through points in time: [seconds, value]. */
	const along = (t, ...k) => {
		if (t <= k[0][0]) return k[0][1];
		for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]));
		return k.at(-1)[1];
	};
	const STUFF = [
		{
			m: "#a9743a",
			d: "#75502c",
			l: "#dcae74",
			g: "#8f9ab0",
			h: "#6b4425",
			k: "#a57a4c",
			s: ["#e0b070", "#a9743a"]
		},
		{
			m: "#cfd8ea",
			d: "#97a3bd",
			l: "#ffffff",
			g: "#f2bb35",
			h: "#6b4425",
			k: "#b98f55",
			s: ["#bcd4ff", "#dfe6f5"]
		},
		{
			m: "#f2bb35",
			d: "#b8860f",
			l: "#fff3c4",
			g: "#3f6fc4",
			h: "#2f3f7a",
			k: "#6f8fe0",
			s: ["#ffd36b", "#ffb02e"]
		},
		{
			m: "#8fe0ff",
			d: "#3f9cc8",
			l: "#ffffff",
			g: "#6f5a9a",
			h: "#4f4480",
			k: "#a996d8",
			s: ["#bdf3ff", "#55b4dd"]
		},
		{
			m: "#ff7a2a",
			d: "#c2331a",
			l: "#ffe680",
			g: "#8f2430",
			h: "#4a1f22",
			k: "#a8503a",
			s: ["#ffb02e", "#ff5a2a"]
		},
		{
			m: "#c99bff",
			d: "#7a4fc0",
			l: "#ffffff",
			g: "#ece8f4",
			h: "#3a2f55",
			k: "#7a6aa8",
			s: ["#d9c4ff", "#8a5fd0"]
		}
	];
	const haft = (b, from, to, s) => {
		b.line(from, to, 2.3, INKLINE);
		b.line(from, to, 1.5, s.h);
		b.line([from[0] - .4, from[1]], [to[0] - .4, to[1]], .34, s.k);
	};
	const skull = (b, x, y, r) => {
		b.ball(x, y, r, r, "#b9b2cc", "#ece8f4", "#fff");
		for (const d of [-1, 1]) {
			b.box(x + d * r * .42 - r * .24, y - r * .1, r * .48, r * .5, INKLINE);
			b.box(x + d * r * .42 - .17, y, .34, .34, "#c99bff");
		}
		b.box(x - r * .4, y + r * .7, r * .8, .34, INKLINE);
	};
	const flame = (b, x, y, h) => {
		b.shape([
			[x - h * .34, y],
			[x - h * .3, y - h * .45],
			[x - h * .05, y - h * .6],
			[x + h * .1, y - h],
			[x + h * .36, y - h * .4],
			[x + h * .32, y]
		], "#ff5a2a");
		b.poly([
			[x - h * .16, y],
			[x, y - h * .5],
			[x + h * .18, y]
		], "#ffe680");
	};
	const gem = (b, x, y, r, c, l = "#fff") => {
		b.shape([
			[x, y - r * 1.5],
			[x + r, y],
			[x, y + r * 1.5],
			[x - r, y]
		], c);
		b.line([x - r * .3, y - r * .6], [x - r * .3, y + r * .2], .34, l);
	};
	const mirror = (f, at) => {
		for (const d of [-1, 1]) f((n) => at + d * n, d);
	};
	const BLADES = [
		[[
			[27.4, 21.4],
			[27.2, 10],
			[28.4, 8],
			[30.2, 8.8],
			[30.6, 21.4]
		], [
			[29.4, 9],
			[30.2, 8.8],
			[30.6, 21.4],
			[29.4, 21.4]
		]],
		[[
			[27.6, 21.4],
			[27.6, 8.4],
			[29, 5.4],
			[30.4, 8.4],
			[30.4, 21.4]
		], [
			[29, 6],
			[30.4, 8.4],
			[30.4, 21.4],
			[29, 21.4]
		]],
		[[
			[26.4, 21.4],
			[26.8, 16],
			[25.6, 8],
			[29, 3],
			[32.4, 8],
			[31.2, 16],
			[31.6, 21.4]
		], [
			[29, 3.6],
			[32.4, 8],
			[31.2, 16],
			[31.6, 21.4],
			[29, 21.4]
		]],
		[[
			[27, 21.4],
			[25.4, 17.6],
			[27.2, 16.4],
			[25.8, 11.4],
			[27.8, 10.4],
			[28.4, 3.6],
			[31, 8.6],
			[30.4, 12],
			[32.6, 14.6],
			[30.8, 17],
			[31.4, 21.4]
		], [
			[29.2, 6],
			[31, 8.6],
			[30.4, 12],
			[32.6, 14.6],
			[30.8, 17],
			[31.4, 21.4],
			[29.4, 21.4]
		]],
		[[
			[27.2, 21.4],
			[26, 18.4],
			[28, 15.6],
			[26.2, 12.4],
			[28.4, 9.4],
			[27.6, 6.4],
			[30, 2.6],
			[30.4, 6.6],
			[32, 9.6],
			[30.4, 12.6],
			[32.2, 15.6],
			[30.4, 18.4],
			[31, 21.4]
		], [
			[29.4, 20],
			[28.8, 16],
			[29.6, 12.6],
			[29.2, 9.4],
			[30, 4.6],
			[30.4, 6.6],
			[32, 9.6],
			[30.4, 12.6],
			[32.2, 15.6],
			[30.4, 18.4],
			[31, 21.4]
		]],
		[[
			[27.4, 21.4],
			[26.2, 15],
			[27.2, 8.6],
			[31, 4.2],
			[36.6, 2.6],
			[33, 7],
			[31.4, 11.6],
			[32.6, 13],
			[31, 15.6],
			[31.2, 21.4]
		], [
			[29.6, 21.4],
			[28.8, 14],
			[30, 8.8],
			[36.6, 2.6],
			[33, 7],
			[31.4, 11.6],
			[32.6, 13],
			[31, 15.6],
			[31.2, 21.4]
		]]
	];
	function sword(b, n) {
		const s = STUFF[n], [edge, shade] = BLADES[n];
		b.shape(edge, s.m);
		b.poly(shade, s.d);
		if (n === 0) {
			b.line([28.4, 10], [28.6, 20], .34, s.l);
			b.line([27.6, 15], [29, 13.4], .5, "#f3e4c4");
			b.line([27.6, 16.4], [29.4, 15], .5, "#f3e4c4");
		}
		if (n === 1) b.line([28.2, 9], [28.2, 20.6], .34, s.l);
		if (n === 2) {
			b.line([27.8, 9], [28, 20.6], .5, s.l);
			b.line([29, 9], [29, 20], .8, "#fff3c4");
			for (const c of [
				11,
				14,
				17
			]) b.box(28.7, c, .7, .7, "#3f6fc4");
		}
		if (n === 3) {
			b.line([28, 11.4], [28.2, 20], .5, s.l);
			b.line([28.6, 6], [28.6, 10], .34, s.l);
			b.box(33.6, 9.4, .8, .8, "#fff");
			b.box(24, 13, .7, .7, "#fff");
		}
		if (n === 4) {
			b.line([28, 20], [28.6, 9], .9, "#ffb02e");
			b.line([28.4, 19], [29, 10], .34, s.l);
			for (const [a, c] of [
				[34, 7],
				[24.6, 9.6],
				[33.6, 13]
			]) b.box(a, c, .8, .8, "#ffd36b");
		}
		if (n === 5) {
			b.line([28, 20], [28, 13], .5, s.l);
			b.line([28, 13], [30.6, 7], .5, s.l);
			for (const c of [
				12.4,
				15.4,
				18.4
			]) b.box(28.6, c, 1.2, .8, "#3a2f55");
		}
		const wide = [
			3,
			3.6,
			5,
			4,
			4.4,
			4
		][n];
		b.line([29 - wide, 21.8], [29 + wide, 21.8], 2.2, INKLINE);
		b.line([29 - wide, 21.8], [29 + wide, 21.8], 1.4, s.g);
		if (n === 2) mirror((X) => b.shape([
			[X(4.4), 21],
			[X(7), 18.6],
			[X(6.4), 22.4]
		], s.g), 29);
		if (n === 4) mirror((X) => b.shape([
			[X(3.6), 21],
			[X(6.8), 17.4],
			[X(6), 22.6]
		], s.g), 29);
		b.line([29, 23], [29, 27], 2, INKLINE);
		b.line([29, 23], [29, 27], 1.3, s.h);
		b.oval(29, 28, 1.3, 1.3, INKLINE);
		b.oval(29, 28, .9, .9, s.g);
		if (n === 5) skull(b, 29, 21.6, 1.9);
		else if (n > 1) b.oval(29, 21.8, .9, .9, s.l);
	}
	function shield(b, n) {
		const s = STUFF[n], star = (c) => {
			b.line([9, 19.6], [9, 27.4], .8, c);
			b.line([5.8, 22.8], [12.2, 22.8], .8, c);
		};
		if (n === 0) {
			b.ball(9, 23.6, 5, 5, s.d, s.m, s.l);
			for (const a of [
				6.4,
				9,
				11.6
			]) b.line([a, 20], [a, 27.4], .34, s.d);
			b.ball(9, 23.6, 1.4, 1.4, "#59627a", "#aebad0", "#fff");
		}
		if (n === 1) {
			b.shape([
				[4.4, 19.4],
				[9, 18],
				[13.6, 19.4],
				[13.2, 25],
				[9, 29.6],
				[4.8, 25]
			], "#4a78c8");
			b.poly([
				[9, 18.4],
				[13.2, 19.8],
				[12.8, 24.8],
				[9, 28.8]
			], "#2f5aa8");
			star("#dfe6f5");
		}
		if (n === 2) {
			b.shape([
				[3.6, 17.6],
				[6.4, 18.6],
				[9, 16.8],
				[11.6, 18.6],
				[14.4, 17.6],
				[14, 25],
				[9, 30.4],
				[4, 25]
			], s.m);
			b.poly([
				[5.4, 19.8],
				[12.6, 19.8],
				[12.2, 24.6],
				[9, 28],
				[5.8, 24.6]
			], "#c23a35");
			b.ball(9, 23, 1.9, 1.9, "#b8860f", "#ffd36b", "#fff3c4");
			for (const a of [6.6, 11.4]) b.line([9, 23], [a, 20.4], .5, "#ffd36b");
		}
		if (n === 3) {
			b.shape([
				[9, 16.8],
				[13.6, 19.4],
				[14.4, 24],
				[11.4, 26],
				[9, 30.6],
				[6.6, 26],
				[3.6, 24],
				[4.4, 19.4]
			], s.m);
			b.poly([
				[9, 17.4],
				[13.2, 19.8],
				[13.8, 23.8],
				[9, 25]
			], s.d);
			for (const [a, c] of [
				[9, 17.6],
				[4.8, 20],
				[6.8, 25.6]
			]) b.line([a, c], [9, 22.8], .5, "#fff");
		}
		if (n === 4) {
			flame(b, 5.4, 20, 5);
			flame(b, 12.6, 20, 5);
			b.shape([
				[4, 19],
				[9, 20.4],
				[14, 19],
				[13.4, 25.4],
				[9, 30],
				[4.6, 25.4]
			], "#8f2430");
			b.poly([
				[9, 20.8],
				[13.4, 19.8],
				[12.8, 25],
				[9, 29]
			], "#5f1620");
			flame(b, 9, 27, 5.6);
		}
		if (n === 5) {
			b.shape([
				[4, 18],
				[6.6, 19.4],
				[9, 17],
				[11.4, 19.4],
				[14, 18],
				[14.4, 23.4],
				[9, 31],
				[3.6, 23.4]
			], "#3a2f55");
			b.line([4.6, 19.4], [4.6, 23], .5, s.m);
			b.line([4.6, 23], [9, 29.4], .5, s.m);
			b.line([13.4, 19.4], [13.4, 23], .5, s.m);
			b.line([13.4, 23], [9, 29.4], .5, s.m);
			skull(b, 9, 22.8, 2.7);
		}
	}
	function axe(b, n) {
		const s = STUFF[n];
		haft(b, [29, 30], [29, n === 0 ? 8 : 5], s);
		for (const c of [
			20,
			22,
			27
		]) b.line([28.2, c], [29.8, c + .5], .4, INKLINE);
		const wing = (pts, edge, both) => {
			for (const d of both ? [-1, 1] : [1]) {
				const at = (l) => l.map(([a, c]) => [29 + d * a, c]);
				b.shape(at(pts), s.m);
				b.poly(at(edge), n === 1 || n === 2 ? s.l : s.d);
			}
		};
		if (n === 0) {
			b.shape([
				[27, 8.4],
				[33.4, 6.6],
				[36.4, 9.6],
				[35.6, 13.4],
				[31.6, 13.6],
				[27, 12.2]
			], "#8f9ab0");
			b.poly([
				[33.4, 7],
				[36, 9.6],
				[35.2, 13],
				[33, 13]
			], "#c3cedf");
			for (const c of [9, 10.6]) b.line([27.4, c], [31, c + 1.4], .6, "#e3c3a5");
		}
		if (n === 1) {
			wing([
				[.8, 6.6],
				[5, 5],
				[8.4, 4],
				[9.2, 9],
				[8, 15.6],
				[5.6, 17],
				[4.6, 12.6],
				[.8, 11.8]
			], [
				[7, 4.6],
				[8.4, 4],
				[9.2, 9],
				[8, 15.6],
				[6.4, 16.2],
				[7.4, 10]
			], false);
			b.shape([
				[28, 7],
				[24.4, 8.6],
				[28, 11.4]
			], s.d);
		}
		if (n === 2) {
			wing([
				[1, 7],
				[5, 4.4],
				[7.6, 7],
				[8.2, 10.6],
				[7, 14.4],
				[4.6, 16],
				[1, 12.8]
			], [
				[5, 4.8],
				[7.6, 7],
				[8.2, 10.6],
				[7, 14.4],
				[4.8, 15.6],
				[6, 10.4]
			], true);
			b.ball(29, 10, 1.6, 2, "#2f3f7a", "#3f6fc4", "#bcd4ff");
			b.shape([
				[27.6, 5.6],
				[29, 1.6],
				[30.4, 5.6]
			], s.m);
		}
		if (n === 3) {
			wing([
				[.8, 9],
				[3, 3.4],
				[4.6, 7],
				[8.6, 3],
				[7.8, 8.6],
				[10.4, 11],
				[7, 12.4],
				[6.8, 17],
				[3.4, 13.4],
				[.8, 14]
			], [
				[4.6, 9.4],
				[7.8, 8.6],
				[10.4, 11],
				[7, 12.4],
				[6.8, 17],
				[4, 12.8]
			], false);
			gem(b, 26.4, 10, 1.6, s.m);
			b.line([31, 8.4], [33, 10], .5, "#fff");
			b.box(38, 5, .8, .8, "#fff");
			gem(b, 29, 4.4, 1.1, "#d5f4ff");
		}
		if (n === 4) {
			wing([
				[1, 8.4],
				[4, 6.6],
				[7, 1.6],
				[8, 5.4],
				[11, 5],
				[9.6, 8.6],
				[11, 11.6],
				[8, 12.2],
				[6.4, 15.6],
				[4, 12.4],
				[1, 12.4]
			], [
				[3, 9],
				[6.6, 6],
				[8.2, 8.6],
				[6.6, 12],
				[3, 11.4]
			], true);
			mirror((X) => {
				b.line([X(2), 10.2], [X(6.4), 8.6], .8, "#ffe680");
				b.line([X(2), 11], [X(6), 11.2], .5, "#ffb02e");
			}, 29);
			b.ball(29, 10.2, 1.8, 2, "#8f2430", "#ffb02e", "#fff3a0");
		}
		if (n === 5) {
			wing([
				[1, 8.6],
				[4.6, 9.6],
				[6.4, 7.6],
				[5.6, 3],
				[9.4, 6],
				[10.4, 10.6],
				[8.6, 15.4],
				[4.8, 18],
				[6.4, 14],
				[4.4, 12],
				[1, 12.4]
			], [
				[7.2, 5],
				[9.4, 6],
				[10.4, 10.6],
				[8.6, 15.4],
				[6, 17],
				[8, 11.6]
			], true);
			skull(b, 29, 9.8, 2.8);
			mirror((X) => b.line([X(9), 7.6], [X(9.6), 11], .34, "#fff"), 29);
		}
	}
	function hammer(b, n) {
		const s = STUFF[n];
		haft(b, [29, 30], [29, 9], s);
		if (n === 0) {
			b.shape([
				[24, 6.8],
				[34, 6.8],
				[34, 14],
				[24, 14]
			], s.m);
			b.poly([
				[24, 11.6],
				[34, 11.6],
				[34, 14],
				[24, 14]
			], s.d);
			for (const a of [25, 32.4]) b.box(a, 6.6, .9, 7.4, "#8f9ab0");
			b.oval(29, 9.4, 1.4, 1, s.d);
			b.oval(29, 9.4, .7, .5, s.l);
			b.line([26.6, 8], [31.6, 8], .34, s.l);
		}
		if (n === 1) {
			b.shape([
				[22.6, 6],
				[35.4, 6],
				[36.4, 7.4],
				[36.4, 13.4],
				[35.4, 14.8],
				[22.6, 14.8],
				[21.6, 13.4],
				[21.6, 7.4]
			], "#8f9ab0");
			b.poly([
				[22.6, 11.6],
				[36.4, 11.6],
				[35.4, 14.6],
				[22.6, 14.6]
			], "#6f7f99");
			for (const a of [22.4, 33]) {
				b.box(a, 6.4, 2.6, 8, "#d9e2f3");
				b.box(a, 12, 2.6, 2.4, "#aebad0");
			}
			b.poly([
				[29, 7.6],
				[31, 10.4],
				[29, 13.2],
				[27, 10.4]
			], "#ffd36b");
		}
		if (n === 2) {
			mirror((X) => {
				b.shape([
					[X(1.4), 6.6],
					[X(5), 6],
					[X(8.6), 3.6],
					[X(8.6), 17],
					[X(5), 14.6],
					[X(1.4), 14]
				], s.m);
				b.poly([
					[X(6.4), 5.6],
					[X(8.6), 3.8],
					[X(8.6), 16.8],
					[X(6.4), 15]
				], s.l);
				b.line([X(4.6), 6.6], [X(4.6), 14], .6, s.d);
			}, 29);
			b.ball(29, 10.2, 2.8, 4.4, "#2f3f7a", "#3f6fc4", "#bcd4ff");
			b.line([29, 7.6], [29, 12.8], .5, "#ffd36b");
			b.line([27.6, 9.4], [30.4, 9.4], .5, "#ffd36b");
		}
		if (n === 3) {
			b.shape([
				[23, 14.6],
				[20.6, 11],
				[22.4, 5.6],
				[27, 6.4],
				[28.6, 1.6],
				[31, 5.6],
				[36, 4],
				[35.4, 8.6],
				[38, 12],
				[34, 15.6],
				[29, 14]
			], s.m);
			b.poly([
				[29, 9],
				[35.4, 8.6],
				[38, 12],
				[34, 15.6],
				[29, 14],
				[23, 14.6]
			], s.d);
			b.line([23.6, 7.6], [27.6, 9.6], .6, "#fff");
			b.line([28.8, 4], [29, 9], .5, "#fff");
			b.line([29, 9], [34, 7], .34, "#fff");
			for (const [a, c] of [[19.4, 6], [38.4, 6.4]]) b.box(a, c, .9, .9, "#fff");
		}
		if (n === 4) {
			flame(b, 24.4, 6.4, 4.4);
			flame(b, 29, 5.6, 5.6);
			flame(b, 33.6, 6.4, 4.4);
			b.shape([
				[22, 7],
				[36, 7],
				[37, 10],
				[35.6, 15],
				[22.4, 15],
				[21, 10]
			], "#4a3038");
			b.line([22.4, 9], [26, 11], .9, "#ff7a2a");
			b.line([26, 11], [28, 8.6], .9, "#ffb02e");
			b.line([28, 8.6], [31.4, 12.6], .9, "#ffe680");
			b.line([31.4, 12.6], [35.8, 10], .9, "#ff7a2a");
			b.line([26, 11], [26.6, 14.6], .7, "#ff7a2a");
		}
		if (n === 5) {
			mirror((X) => {
				b.shape([
					[X(4), 7],
					[X(10), 4.6],
					[X(7.4), 9]
				], "#ece8f4");
				b.shape([
					[X(4), 11],
					[X(10), 14.4],
					[X(4), 14]
				], "#ece8f4");
				b.line([X(2), 17], [X(4.6), 20], .7, "#8f9ab0");
				b.ball(X(5), 21, 1.2, 1.2, "#3a2f55", "#7a4fc0", "#d9c4ff");
			}, 29);
			b.shape([
				[27.4, 5],
				[29, .8],
				[30.6, 5]
			], "#ece8f4");
			skull(b, 29, 9.8, 5.2);
			b.box(26.4, 14.2, 5.2, 1.4, "#ece8f4");
			for (const a of [
				27.4,
				29,
				30.6
			]) b.box(a - .17, 14, .34, 1.6, INKLINE);
		}
	}
	function bow(b, n, r, pull, far) {
		const s = STUFF[n], X = 30, Y = 21.5, curl = far ? [
			0,
			.6,
			1.4,
			.4,
			1.2,
			2
		][n] : [
			.4,
			2.2,
			2.6,
			1.4,
			2.8,
			1.6
		][n], thick = far ? 1.3 : 1.15, pts = [];
		for (let k = 0; k <= 16; k++) {
			const a = -1.25 + k / 16 * 2.5, tip = Math.max(0, Math.abs(a) - .8) / .45;
			pts.push([X - r * .55 + Math.cos(a) * r * .85 + tip * tip * curl - pull * .12 * Math.abs(a), Y + Math.sin(a) * r]);
		}
		const top = pts[0], low = pts.at(-1), at = (k, d) => pts[8 + d * k];
		const both = (f) => {
			for (const d of [-1, 1]) f(d, (k) => at(k, d));
		};
		if (n === 2) both((d, p) => {
			const [a, c] = p(5);
			b.shape([
				[a, c],
				[a + 4.4, c + d * .4],
				[a + 3, c + d * 2],
				[a + 3.6, c + d * 3.6],
				[a, c + d * 3]
			], "#fff3c4");
		});
		if (n === 3) both((d, p) => {
			for (const k of far ? [
				2,
				4,
				6
			] : [3, 6]) {
				const [a, c] = p(k);
				b.shape([
					[a - .4, c - .9],
					[a + 3.6, c + d * 1.4],
					[a - .4, c + .9]
				], "#d5f4ff");
			}
		});
		if (n === 4) both((d, p) => {
			for (const k of far ? [
				3,
				5,
				7
			] : [4, 7]) {
				const [a, c] = p(k);
				b.shape([
					[a, c - 1],
					[a + 2.6, c - 1 + d * .6],
					[a + 4.6, c + d * 3.2],
					[a + 1.4, c + d * 1.8]
				], k % 2 ? "#ffb02e" : "#ff5a2a");
			}
		});
		if (n === 5) both((d, p) => {
			for (const k of far ? [
				2,
				4,
				6
			] : [3, 5]) {
				const [a, c] = p(k);
				b.line([a, c], [a + 3, c + d * 1.6], 1.5, INKLINE);
				b.line([a, c], [a + 3, c + d * 1.6], .8, "#ece8f4");
			}
		});
		const wood = [
			s.m,
			far ? "#6f8a4a" : "#a9743a",
			s.m,
			s.m,
			s.d,
			"#ece8f4"
		][n], light = [
			s.l,
			far ? "#c9e08a" : "#e0b070",
			s.l,
			s.l,
			"#ffb02e",
			"#fff"
		][n];
		for (const [w, c] of [[thick + 1, INKLINE], [thick, wood]]) pts.slice(1).forEach((p, i) => b.line(pts[i], p, w, c));
		pts.slice(1).forEach((p, i) => b.line([pts[i][0] - .3, pts[i][1]], [p[0] - .3, p[1]], .34, light));
		if (n === 0) both((d, p) => {
			const [a, c] = p(4);
			b.line([a, c], [a + 1.6, c + d * -1.4], .6, s.d);
			if (far) b.oval(a + 2.2, c - d * 1.8, 1, .7, "#6cc256");
		});
		if (n === 1) for (const p of [top, low]) b.oval(p[0], p[1], .9, .9, "#cfd8ea");
		if (n === 2) for (const p of [top, low]) b.oval(p[0], p[1], 1, 1, "#3f6fc4");
		const grip = pts[8];
		b.line([grip[0], 19.7], [grip[0], 23.3], thick + .9, INKLINE);
		b.line([grip[0], 19.9], [grip[0], 23.1], thick + .4, s.h);
		if (n === 5) skull(b, grip[0] + .8, 18.5, 1.8);
		if (n === 3) gem(b, grip[0] + .4, 18.5, .9, "#fff");
		const hold = [Math.min(top[0], low[0]) - pull, Y], cord = [
			"#fff3dc",
			"#fff3dc",
			"#fff3c4",
			"#d5f4ff",
			"#ffe680",
			"#d9c4ff"
		][n];
		b.line(top, hold, .4, cord);
		b.line(hold, low, .4, cord);
		if (pull > .4) {
			const tip = X + r * .45;
			b.line(hold, [tip, Y], .8, n > 2 ? s.m : "#8a5a30");
			b.poly([
				[tip, 20.6],
				[tip + 2, Y],
				[tip, 22.4]
			], n > 1 ? s.l : "#e8eefc");
			b.ball(hold[0], 21.9, 1.2, 1.2, "#c9ac7c", "#f3e4c4", "#fff");
		}
	}
	function cross(b, n, t) {
		const s = STUFF[n], loaded = t < .42 || t > 1.3, back = loaded ? 3.4 : 0, limb = [
			"#8a5a30",
			"#aebad0",
			s.m,
			s.m,
			s.d,
			"#ece8f4"
		][n], tip = [
			s.l,
			"#e8eefc",
			s.l,
			"#fff",
			"#ffb02e",
			"#fff"
		][n], stock = [
			"#a9743a",
			"#8a5a30",
			"#2f4f9a",
			"#6f5a9a",
			"#5a2228",
			"#3a2f55"
		][n];
		b.shape([
			[22.6, 22.6],
			[38, 21],
			[38, 23.2],
			[30, 24.4],
			[25, 27.4],
			[22.6, 26.6]
		], stock);
		b.line([24, 23.2], [37.4, 21.6], .4, [
			s.l,
			"#d6a870",
			"#ffd36b",
			"#d5f4ff",
			"#ff7a2a",
			"#c99bff"
		][n]);
		const arms = (x, long) => {
			for (const d of [-1, 1]) {
				const mid = [x - 2, 22 + d * long * .62], end = [x - 4.6, 22 + d * long];
				b.line([x, 22], mid, 1.9, INKLINE);
				b.line(mid, end, 1.7, INKLINE);
				b.line([x, 22], mid, 1.1, limb);
				b.line(mid, end, .9, tip);
				if (n === 3) b.shape([
					[mid[0], mid[1] - .8],
					[mid[0] + 3.4, mid[1] + d],
					[mid[0], mid[1] + .8]
				], "#d5f4ff");
				if (n === 4) b.shape([
					[end[0] - .6, end[1]],
					[end[0] + 1.6, end[1] + d * 3],
					[end[0] + 1.6, end[1]]
				], "#ffb02e");
				if (n === 5) b.line(mid, [mid[0] + 2.6, mid[1] + d * 1.4], .8, "#ece8f4");
				b.line(end, [32 - back, 22], .4, "#fff3dc");
			}
		};
		arms(36.4, [
			6,
			7.4,
			8,
			8.4,
			8,
			8.6
		][n]);
		if (n === 2) arms(33.4, 5.6);
		if (n === 0) for (const a of [25, 28]) b.line([a, 22.6], [a, 25], .7, "#f3e4c4");
		if (n === 2) b.ball(29, 23, 1.2, 1.2, "#b8860f", "#ffd36b", "#fff");
		if (n === 3) gem(b, 28, 21, 1.3, "#d5f4ff");
		if (n === 4) {
			b.shape([
				[36, 19.6],
				[40, 18.6],
				[42.4, 20.6],
				[39.6, 21.6],
				[42, 23.4],
				[36.4, 24.4]
			], "#c2331a");
			b.box(38, 19.6, .9, .9, "#ffe680");
			b.shape([
				[36, 19.6],
				[33.4, 17.4],
				[37.4, 19]
			], "#f3e4c4");
		}
		if (n === 5) skull(b, 37.8, 21.8, 2.3);
		if (loaded) {
			b.line([29, 21.4], [39, 20.6], 1, n > 2 ? s.d : "#59627a");
			b.poly([
				[39, 19.4],
				[41.4, 20.4],
				[39, 21.8]
			], tip);
		}
	}
	function wand(b, n, t) {
		const s = STUFF[n], big = t > .1 && t < .4 ? 1.3 : 1, X = 32;
		b.line([28.6, 27], [31.6, 14.6], 1.9, INKLINE);
		b.line([28.6, 27], [31.6, 14.6], 1.2, s.h);
		b.line([28.4, 26], [31.2, 15], .34, s.k);
		if (n === 0) {
			b.shape([
				[31.6, 15],
				[33.4, 10],
				[37, 9.6],
				[36, 13],
				[33, 14.8]
			], "#6cc256");
			b.line([32.4, 14], [36, 10.4], .34, "#c9f07a");
			b.shape([
				[31.4, 15],
				[27.6, 13.6],
				[28, 10.6],
				[30.8, 12]
			], "#4fa048");
			b.oval(30, 20.6, .8, .6, "#6cc256");
		}
		if (n === 1) {
			b.shape([
				[X, 14 - 3.4 * big],
				[32.9, 13],
				[X + 3 * big, 13.200000000000001],
				[33, 14.4],
				[33.4, 17],
				[31.8, 15.200000000000001],
				[29.4, 16.2],
				[30.6, 14],
				[29, 12],
				[31.2, 12.6]
			], "#ffe680");
			b.box(31.5, 13, 1, 1, "#fff");
		}
		if (n === 2) {
			b.oval(X, 12, 4.4 * big, 4.4 * big, INKLINE);
			b.oval(X, 12, 3.8 * big, 3.8 * big, s.m);
			b.oval(33.6, 11, 3 * big, 3 * big, INKLINE);
			b.layer("destination-out", () => b.oval(34.2, 10.600000000000001, 2.7 * big, 2.7 * big, "#000"));
			gem(b, 34, 11, 1, "#3f6fc4", "#bcd4ff");
			for (const [k, c] of [[29.6, 22.6], [30.4, 19]]) b.line([k - .8, c], [k + .8, c + .3], .6, s.m);
		}
		if (n === 3) {
			for (let k = 0; k < 6; k++) {
				const a = k * Math.PI / 3 + .26, e = [X + Math.cos(a) * 4.4 * big, 12.4 + Math.sin(a) * 4.4 * big];
				b.line([X, 12.4], e, 1.5, INKLINE);
			}
			for (let k = 0; k < 6; k++) {
				const a = k * Math.PI / 3 + .26, e = [X + Math.cos(a) * 4.4 * big, 12.4 + Math.sin(a) * 4.4 * big];
				b.line([X, 12.4], e, .7, s.m);
				b.oval(e[0], e[1], .7, .7, "#fff");
			}
			gem(b, X, 12.4, 1, "#d5f4ff");
		}
		if (n === 4) {
			flame(b, X, 14.8, 7.4 * big);
			b.ball(X, 14.8, 1.5, 1.2, "#8f2430", "#e0473f", "#ffb0a8");
			b.shape([
				[30.6, 17.4],
				[26.6, 16],
				[28.4, 19.4],
				[30.2, 19.6]
			], "#ff5a2a");
		}
		if (n === 5) {
			mirror((D) => b.shape([
				[D(1), 12.4],
				[D(4.4), 8.4],
				[D(4), 14],
				[D(1), 14.8]
			], s.d), X);
			b.ball(X, 12.4, 2.8 * big, 2.8 * big, "#b9b2cc", "#ffffff", "#fff");
			b.oval(32.4, 12.4, 1.6, 1.6, s.d);
			b.oval(32.5, 12.4, .7, 1.2, INKLINE);
			b.box(31.6, 11.4, .5, .5, "#fff");
		}
	}
	function staff(b, n, t) {
		const s = STUFF[n], hot = t > .2 && t < 1;
		haft(b, [29, 31], [29, 10], s);
		if (n === 0) {
			const pts = [
				[29, 11],
				[28.6, 7],
				[30, 4],
				[33, 3.2],
				[35, 5.2],
				[34, 7.6],
				[31.8, 7]
			];
			for (const [w, c] of [[2.3, INKLINE], [1.5, s.h]]) pts.slice(1).forEach((p, i) => b.line(pts[i], p, w, c));
			b.oval(27.4, 12, 1.4, .9, "#6cc256");
			b.oval(30.8, 15.4, 1.2, .8, "#6cc256");
			b.ball(32.4, 6, hot ? 1.5 : 1, hot ? 1.5 : 1, "#4fa048", "#c9f07a", "#fff");
		}
		if (n === 1) {
			mirror((X) => b.shape([
				[X(.6), 12],
				[X(4), 9.4],
				[X(3.8), 5],
				[X(2.4), 8.4],
				[X(.6), 9.8]
			], "#8a5a30"), 29);
			b.ball(29, 5.6, hot ? 3.2 : 2.6, hot ? 3.4 : 2.8, "#2a6f99", hot ? "#d5f4ff" : "#55b4dd", "#fff");
		}
		if (n === 2) {
			for (let k = 0; k < 8; k++) {
				const a = k * Math.PI / 4, q = a + .24, w = a - .24;
				b.shape([
					[29 + Math.cos(w) * 3.4, 6 + Math.sin(w) * 3.4],
					[29 + Math.cos(a) * 7, 6 + Math.sin(a) * 7],
					[29 + Math.cos(q) * 3.4, 6 + Math.sin(q) * 3.4]
				], k % 2 ? "#ffb02e" : s.m);
			}
			b.ball(29, 6, 3.6, 3.6, s.d, s.m, s.l);
			b.oval(29, 6, 1.7, 1.7, hot ? "#fff" : "#3f6fc4");
		}
		if (n === 3) {
			b.ball(29, 7.4, 3, 3, "#2f7aa8", "#55b4dd", "#d5f4ff");
			for (const [a, c, r] of [
				[
					29,
					1.6,
					1.9
				],
				[
					24.6,
					4.6,
					1.4
				],
				[
					33.4,
					4.6,
					1.4
				],
				[
					23.6,
					10.4,
					1
				],
				[
					34.4,
					10.4,
					1
				]
			]) gem(b, a, c, r, hot ? "#fff" : "#bdeeff");
			mirror((X) => b.line([X(.6), 12.4], [X(3), 11], .9, s.m), 29);
		}
		if (n === 4) {
			mirror((X) => {
				b.shape([
					[X(1), 10],
					[X(4), 9],
					[X(8.4), 3.4],
					[X(8.2), 7],
					[X(9.4), 8],
					[X(7), 10.4],
					[X(7.4), 12.2],
					[X(3.6), 12.6],
					[X(1), 12.4]
				], "#ff5a2a");
				b.line([X(2.4), 11], [X(7), 7], .8, "#ffb02e");
			}, 29);
			flame(b, 29, 9.6, hot ? 9 : 7);
			b.ball(29, 10.4, 1.7, 1.7, "#8f2430", "#e0473f", "#ffb0a8");
		}
		if (n === 5) {
			b.shape([
				[29, 4],
				[24.4, 3.2],
				[20.6, 5.4],
				[18.4, 9.4],
				[18.4, 14],
				[21.4, 9.8],
				[25, 8.2],
				[29, 9]
			], s.m);
			b.poly([
				[29, 7],
				[24, 6.6],
				[20.4, 9],
				[18.4, 14],
				[21.4, 9.8],
				[25, 8.2],
				[29, 9]
			], s.d);
			b.line([28, 4.6], [24.4, 4.2], .34, "#fff");
			b.line([24.4, 4.2], [20.6, 7], .34, "#fff");
			b.shape([
				[30, 5],
				[33.6, 3],
				[32, 8]
			], s.d);
			skull(b, 29.2, 7, hot ? 2.7 : 2.3);
		}
	}
	function sphere(b, n, t, clock) {
		const s = STUFF[n], x = 32, y = 16 - along(t, [0, 0], [.4, 4], [1.1, 4], [1.5, 0]) + Math.sin(clock * 3) * .5, r = along(t, [0, 3.6], [.5, 4.6], [1.1, 4.6], [1.4, 3.6]);
		const round = (front, count, far, c, z = .9) => {
			for (let k = 0; k < count; k++) {
				const a = clock * 3 + k * 2 * Math.PI / count;
				if (Math.sin(a) >= 0 === front) b.box(x + Math.cos(a) * (r + far) - z / 2, y + Math.sin(a) * 2, z, z, c);
			}
		};
		if (n === 0) {
			b.ball(x, y, r, r * .9, "#5f6a72", "#8f9a9e", "#d9e2e0");
			b.oval(x - r * .3, y - r * .6, r * .6, r * .35, "#6cc256");
			b.oval(x + r * .5, y + r * .2, r * .3, r * .24, "#4fa048");
			b.line([x - r * .4, y + r * .4], [x + r * .1, y + r * .1], .4, "#c9f07a");
			b.line([x + r * .1, y + r * .1], [x, y + r * .6], .4, "#c9f07a");
		}
		if (n === 1) {
			round(false, 6, 2.6, "#bdf3ff");
			b.ball(x, y, r, r, "#1f6f8f", "#3fc0d8", "#e6ffff");
			b.oval(32.8, y + 1, r * .45, r * .3, "#8ff0f0");
			round(true, 6, 2.6, "#fff");
		}
		if (n === 2) {
			b.ball(x, y, r * .6, r * .6, "#2f4f9a", "#3f6fc4", "#bcd4ff");
			for (const [w, c] of [[1.3, INKLINE], [.7, s.m]]) for (const lean of [clock * 1.4, clock * 1.4 + 1.6]) for (let k = 0; k < 28; k++) {
				const at = (j) => {
					const a = j / 28 * 2 * Math.PI, u = Math.cos(a) * (r + 1.4), v = Math.sin(a) * (r + 1.4) * .34;
					return [x + u * Math.cos(lean) - v * Math.sin(lean), y + u * Math.sin(lean) + v * Math.cos(lean)];
				};
				b.line(at(k), at(k + 1), w, c);
			}
		}
		if (n === 3) {
			round(false, 4, 3, "#fff", 1);
			const a = r * 1.15;
			b.shape([
				[x, y - a * 1.2],
				[x + a, y - a * .4],
				[x + a * .8, y + a * .7],
				[x, y + a * 1.2],
				[x - a * .8, y + a * .7],
				[x - a, y - a * .4]
			], s.m);
			b.poly([
				[x, y - a * 1.2],
				[x + a, y - a * .4],
				[x + a * .2, y]
			], "#d5f4ff");
			b.poly([
				[x + a * .2, y],
				[x + a, y - a * .4],
				[x + a * .8, y + a * .7],
				[x, y + a * 1.2]
			], s.d);
			b.line([x - a, y - a * .4], [x + a * .2, y], .34, "#fff");
			b.line([x + a * .2, y], [x, y + a * 1.1], .34, "#fff");
			round(true, 4, 3, "#d5f4ff", 1);
		}
		if (n === 4) {
			for (let k = 0; k < 9; k++) {
				const a = k * 2 * Math.PI / 9 + clock * .7, h = r + 2.2 + Math.sin(clock * 6 + k * 2) * .9;
				b.shape([
					[x + Math.cos(a - .3) * r * .9, y + Math.sin(a - .3) * r * .9],
					[x + Math.cos(a) * h, y + Math.sin(a) * h],
					[x + Math.cos(a + .3) * r * .9, y + Math.sin(a + .3) * r * .9]
				], k % 2 ? "#ff5a2a" : "#ffb02e");
			}
			b.ball(x, y, r, r, "#ff7a2a", "#ffb02e", "#fff3a0");
			b.oval(x + r * .35, y + r * .3, r * .3, r * .2, "#ff7a2a");
		}
		if (n === 5) {
			const ring = (front) => {
				for (let k = 0; k < 40; k++) {
					const a = k / 40 * 2 * Math.PI;
					if (Math.sin(a) >= 0 === front) {
						const p = [x + Math.cos(a) * (r + 2.6), y + Math.sin(a) * 1.9 - Math.cos(a) * 1.2];
						b.oval(p[0], p[1], .7, .6, (k + Math.floor(clock * 12)) % 6 < 2 ? "#fff" : k % 2 ? "#c99bff" : "#ff9ae0");
					}
				}
			};
			ring(false);
			b.oval(x, y, r + .5, r + .5, "#7a4fc0");
			b.oval(x, y, r, r, "#150f26");
			b.oval(x - r * .3, y - r * .4, r * .3, r * .16, "#5a3a9a");
			ring(true);
		}
	}
	const still = () => ({
		far: 0,
		up: 0,
		turn: 0
	});
	const dot = (g, x, y, s, c) => {
		g.fillStyle = c;
		g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
	};
	const burst = (g, [x, y], t, cs, n, far, miss) => {
		if (miss || t < 0 || t > .4) return;
		const q = t / .4;
		for (let k = 0; k < n; k++) {
			const a = k * 2 * Math.PI / n + .3, r = 8 + far * q * (k % 3 ? 1 : .6);
			dot(g, x + Math.cos(a) * r, y + Math.sin(a) * r * .8, q < .5 ? 5 : 3, cs[k % cs.length]);
		}
	};
	const cut = (g, [x, y], t, r, from, to, c) => {
		if (t < 0 || t > .28) return;
		const q = clamp(t / .14);
		g.globalAlpha = t > .14 ? 1 - (t - .14) / .14 : 1;
		for (let k = 0; k <= 34 * q; k++) {
			const p = k / 34, a = from + (to - from) * p, w = Math.sin(p * Math.PI) * 9 + 2;
			for (let j = 0; j < w; j += 3) dot(g, x + Math.cos(a) * (r - j), y + Math.sin(a) * (r - j), 4, j < 4 ? "#fff" : c);
		}
		g.globalAlpha = 1;
	};
	/** An arrow from the bow to the monster, for `time` seconds. */
	const fly = (g, t, time, from, to, rise, long, tier, trail) => {
		if (t < 0 || t > time) return;
		const s = STUFF[tier], at = (q) => [from[0] + (to[0] - from[0]) * q, from[1] + (to[1] - from[1]) * q - Math.sin(q * Math.PI) * rise], q = t / time, p = at(q), n = at(q + .03), a = Math.atan2(n[1] - p[1], n[0] - p[0] || 1);
		if (trail || tier > 2) for (let k = 1; k < 16; k++) {
			const b = at(Math.max(0, q - k * .025));
			g.globalAlpha = 1 - k / 16;
			dot(g, b[0], b[1], 4, s.s[k % 2]);
		}
		g.globalAlpha = 1;
		for (let k = 0; k < long; k += 2) dot(g, p[0] - Math.cos(a) * k, p[1] - Math.sin(a) * k, 3, k < 5 ? s.l : k > long - 8 ? s.g : tier > 2 ? s.m : "#8a5a30");
	};
	const tint = (n) => STUFF[n].s;
	const ARM = {
		sword: {
			time: 1.3,
			hits: [.5],
			draw: (b, n) => sword(b, n),
			behind: (b, n) => shield(b, n),
			pose: (t) => ({
				far: along(t, [.1, 0], [.42, 1], [.75, 1], [1.2, 0]),
				up: 0,
				turn: along(t, [0, 0], [.3, -1.1], [.42, -1.1], [.54, 1.5], [.8, 1.3], [1.1, 0])
			}),
			fx: (g, t, _f, to, n, miss) => {
				cut(g, [to[0] - 26, to[1]], t - .44, 48, -1.5, 1.2, tint(n)[0]);
				burst(g, to, t - .5, ["#fff", ...tint(n)], 10, 34, miss);
			}
		},
		axe: {
			time: 1.6,
			hits: [.72],
			draw: (b, n) => axe(b, n),
			pose: (t) => ({
				far: along(t, [.2, 0], [.7, 1], [1.05, 1], [1.5, 0]),
				up: t < .2 || t > .7 ? 0 : Math.sin((t - .2) / .5 * Math.PI) * 74,
				turn: along(t, [0, 0], [.22, -1.2], [.6, -1.5], [.72, 1.7], [1.1, 1.6], [1.45, 0])
			}),
			fx: (g, t, _f, to, n, miss) => {
				cut(g, [to[0] - 34, to[1] - 10], t - .62, 62, -2.2, .9, tint(n)[0]);
				burst(g, to, t - .72, ["#fff", ...tint(n)], 18, 60, miss);
				if (t > .72 && t < 1.1) for (let k = 0; k < 14; k++) dot(g, to[0] - 40 + k * 6, to[1] + 62 + k * 7 % 5 - k % 3 * 40 * Math.sin((t - .72) / .38 * Math.PI) * .4, 5, k % 2 ? "#a9825c" : "#6a4f38");
			}
		},
		hammer: {
			time: 1.7,
			hits: [.95],
			draw: (b, n) => hammer(b, n),
			pose: (t) => ({
				far: along(t, [.1, 0], [.8, 1], [1.2, 1], [1.6, 0]),
				up: t > .75 && t < .95 ? Math.sin((t - .75) / .2 * Math.PI) * 26 : 0,
				turn: t < .8 ? ease(t / .8) * Math.PI * 4 - .6 * ease(t / .8) : along(t, [.8, -.6], [.95, 1.6], [1.25, 1.5], [1.6, 0])
			}),
			fx: (g, t, _f, to, n, miss) => {
				const q = (t - .95) / .5;
				if (q > 0 && q < 1) {
					g.globalAlpha = 1 - q;
					for (let k = 0; k < 28; k++) {
						const a = k * Math.PI / 14;
						dot(g, to[0] + Math.cos(a) * (16 + q * 70), to[1] + 64 + Math.sin(a) * (4 + q * 15), 5, k % 2 ? "#fff" : tint(n)[0]);
					}
					g.globalAlpha = 1;
				}
				burst(g, to, t - .95, ["#fff", ...tint(n)], 14, 50, miss);
			}
		},
		short: {
			time: 1.3,
			hits: [.5, .82],
			pose: still,
			draw: (b, n, t) => bow(b, n, 6.6, t <= 0 ? 0 : t < .28 ? 3.4 * ease(t / .24) : t < .36 ? 0 : t < .6 ? 3.4 * ease((t - .36) / .2) : 0, false),
			fx: (g, t, from, to, n, miss) => {
				const two = [to[0] + 8, to[1] + 16];
				fly(g, t - .28, .22, from, to, 14, 22, n, false);
				fly(g, t - .6, .22, [from[0], from[1] + 4], two, 14, 22, n, false);
				burst(g, to, t - .5, ["#fff", ...tint(n)], 8, 26, miss);
				burst(g, two, t - .82, ["#fff", ...tint(n)], 8, 26, miss);
			}
		},
		long: {
			time: 1.6,
			hits: [.95],
			draw: (b, n, t) => bow(b, n, 11.4, t > 0 && t < .8 ? 5.4 * ease(t / .6) : 0, true),
			pose: (t) => ({
				far: 0,
				up: 0,
				turn: along(t, [0, 0], [.5, -.1], [.8, -.1], [.86, .12], [1.1, 0])
			}),
			fx: (g, t, from, to, n, miss, clock) => {
				if (t > .35 && t < .8) for (let k = 0; k < 6; k++) {
					const a = clock * 3 + k;
					dot(g, from[0] + 14 + Math.cos(a) * 32 * (.8 - t), from[1] + Math.sin(a) * 32 * (.8 - t), 3, tint(n)[0]);
				}
				fly(g, t - .8, .15, from, to, 4, 34, n, true);
				burst(g, to, t - .95, ["#fff", ...tint(n)], 18, 58, miss);
			}
		},
		cross: {
			time: 1.6,
			hits: [.52],
			draw: (b, n, t) => cross(b, n, t),
			pose: (t) => ({
				far: along(t, [.4, 0], [.46, -.07], [.9, 0]),
				up: 0,
				turn: along(t, [0, 0], [.4, 0], [.45, -.35], [.7, 0], [.9, .35], [1.3, .35], [1.5, 0])
			}),
			fx: (g, t, from, to, n, miss) => {
				fly(g, t - .42, .1, [from[0] + 24, from[1]], to, 0, 20, n, true);
				burst(g, to, t - .52, ["#fff", ...tint(n)], 16, 44, miss);
			}
		},
		wand: {
			time: 1.4,
			hits: [
				.72,
				.86,
				1
			],
			draw: (b, n, t) => wand(b, n, t),
			pose: (t) => ({
				far: 0,
				up: 0,
				turn: along(t, [0, 0], [.18, -.9], [.32, .7], [.5, .5], [.9, 0])
			}),
			fx: (g, t, from, to, n, miss) => {
				for (let k = 0; k < 3; k++) {
					const c = [
						tint(n)[0],
						"#fff",
						tint(n)[1]
					][k], start = .3 + k * .14, end = [to[0] - 8 + k * 10, to[1] - 14 + k * 14], q = (t - start) / .42;
					if (q >= 0 && q <= 1) for (let j = 0; j < 14; j++) {
						const p = clamp(q - j * .022), side = Math.sin(p * Math.PI) * (k - 1 || .35) * 40;
						g.globalAlpha = 1 - j / 14;
						dot(g, from[0] + (end[0] - from[0]) * p, from[1] - 12 + (end[1] - from[1] + 12) * p + side, j ? 4 : 8, j ? c : "#fff");
					}
					g.globalAlpha = 1;
					burst(g, end, t - start - .42, ["#fff", c], 9, 28, miss);
				}
			}
		},
		staff: {
			time: 1.7,
			hits: [.85],
			draw: (b, n, t) => staff(b, n, t),
			pose: (t) => ({
				far: 0,
				up: along(t, [.1, 0], [.5, 16], [.85, 16], [1, 0]),
				turn: along(t, [0, 0], [.4, -.25], [.8, -.25], [.9, .3], [1.3, 0])
			}),
			fx: (g, t, from, to, n, miss, clock) => {
				const [a1, a2] = tint(n), sky = Math.max(12, to[1] - 128), drop = to[1] + 10 - sky - 12;
				if (t > .25 && t < .85) for (let k = 0; k < 10; k++) {
					const q = (t * 2.2 + k / 10) % 1, a = k * 2.4;
					dot(g, from[0] + 2 + Math.cos(a) * 34 * (1 - q), from[1] - 52 + Math.sin(a) * 30 * (1 - q), 3, k % 2 ? "#fff" : a1);
				}
				if (t > .35 && t < 1.25) {
					g.globalAlpha = clamp((t - .35) * 4) * clamp((1.25 - t) * 5);
					for (const [a, c, r] of [
						[
							-26,
							4,
							14
						],
						[
							-8,
							-4,
							19
						],
						[
							14,
							0,
							17
						],
						[
							30,
							6,
							12
						],
						[
							2,
							8,
							20
						]
					]) ell(g, to[0] + a, sky + c, r * 1.3, r * .7, a % 4 ? "#4a4566" : "#5f5a80");
					g.globalAlpha = 1;
				}
				if (t > .85 && t < 1.12 && Math.floor(clock * 22) % 3) {
					const pts = [[to[0], sky + 12]];
					for (let k = 1; k <= 7; k++) pts.push([to[0] + (k < 7 ? (k * 37 + Math.floor(clock * 22) * 13) % 34 - 17 : 0), sky + 12 + k / 7 * drop]);
					for (const [w, c] of [
						[11, a2],
						[7, a1],
						[3, "#fff"]
					]) pts.slice(1).forEach(([a, c2], i) => {
						const [p, q] = pts[i];
						for (let s = 0; s <= 1; s += .08) dot(g, p + (a - p) * s, q + (c2 - q) * s, w, c);
					});
				}
				burst(g, [to[0], to[1] + 8], t - .87, [
					"#fff",
					a1,
					a2
				], 18, 60, miss);
			}
		},
		sphere: {
			time: 1.6,
			hits: [
				.62,
				.82,
				1.02
			],
			draw: (b, n, t, clock) => sphere(b, n, t, clock),
			pose: (t) => ({
				far: 0,
				up: along(t, [0, 0], [.4, 8], [1.1, 8], [1.4, 0]),
				turn: 0
			}),
			fx: (g, t, from, to, n, miss) => {
				if (t < .5) return;
				const [a1, a2] = tint(n);
				if (t < 1.15) {
					const x = from[0] + 12, y = from[1] - 34, m = 60, wide = 1 - Math.abs(t - .82) / .42, reach = clamp((t - .5) / .12);
					for (const [w, c] of [
						[13, a2],
						[8, a1],
						[3, "#fff"]
					]) for (let k = 0; k <= m * reach; k++) {
						const q = k / m;
						dot(g, x + (to[0] - x) * q, y + (to[1] - y) * q + Math.sin(q * 20 - t * 40) * 3, Math.max(2, w * (.4 + .6 * wide)), c);
					}
				}
				for (const h of [
					.62,
					.82,
					1.02
				]) burst(g, to, t - h, ["#fff", a1], 10, 34, miss);
			}
		}
	};
	// src/ghosts/hunt/classes.ts
	const CLASSES = [
		{
			key: "fighter",
			name: "Fighter",
			say: "Stands where others fall",
			gain: "+40% health, +2 armor class, +5% damage",
			health: 1.4,
			ac: 2,
			aim: 0,
			damage: 1.05,
			arms: [
				"sword",
				"axe",
				"hammer"
			],
			hats: [
				"Kettle Hat",
				"Ironhorn Helm",
				"Lionplume Helm",
				"Sovereign Crown",
				"Dawnfire Halo"
			],
			armors: [
				"Tanner's Jerkin",
				"Linkguard Mail",
				"Bastion Plate",
				"Wyrmscale Aegis",
				"Sunforged Plate"
			]
		},
		{
			key: "ranger",
			name: "Ranger",
			say: "Misses less often",
			gain: "+1 to hit",
			health: 1,
			ac: 0,
			aim: 1,
			damage: 1,
			arms: [
				"short",
				"long",
				"cross"
			],
			hats: [
				"Crimson Scout Cap",
				"Greenwood Hood",
				"Hawkfeather Hat",
				"Antler Hood",
				"Moonleaf Crown"
			],
			armors: [
				"Patchwork Vest",
				"Trailworn Leather",
				"Hawkwing Cloak",
				"Frostfur Coat",
				"Starfall Cloak"
			]
		},
		{
			key: "mage",
			name: "Mage",
			say: "Hits the hardest",
			gain: "+20% damage, 20% less health",
			health: .8,
			ac: 0,
			aim: 0,
			damage: 1.2,
			arms: [
				"wand",
				"staff",
				"sphere"
			],
			hats: [
				"Novice Cap",
				"Starweaver Hat",
				"Crooked Witch Hat",
				"Rime Circlet",
				"Third Eye Halo"
			],
			armors: [
				"Novice Robe",
				"Astral Robe",
				"Runebound Robe",
				"Emberweave Robe",
				"Nebula Mantle"
			]
		}
	];
	/** The weapons, each with a name for every tier. Those of a class are equally strong: which one is a matter of taste. */
	const ARMS = {
		sword: {
			kind: "Sword and shield",
			how: "It runs in, cuts and steps back.",
			names: [
				"Splinterfang",
				"Moonsteel Edge",
				"Lionheart",
				"Rimecutter",
				"Phoenix Brand",
				"Soulreaver"
			]
		},
		axe: {
			kind: "Great axe",
			how: "It leaps and splits the monster from above.",
			names: [
				"Flint Chopper",
				"Stonesplitter",
				"Kingmaker",
				"Glacier Maw",
				"Cinderwing",
				"Widowmoon"
			]
		},
		hammer: {
			kind: "War hammer",
			how: "It whirls to the monster and slams it down.",
			names: [
				"Oak Mallet",
				"Stackbreaker",
				"Bellringer",
				"Avalanche",
				"Magma Heart",
				"Gravecaller"
			]
		},
		short: {
			kind: "Short bow",
			how: "Two quick arrows, one after the other.",
			names: [
				"Twigsnap",
				"Quickthorn",
				"Goldfinch",
				"Sleetsting",
				"Emberkiss",
				"Bonewhistle"
			]
		},
		long: {
			kind: "Long bow",
			how: "A slow draw and one far shot.",
			names: [
				"Hazelbough",
				"Farwhisper",
				"Sunstrider",
				"Northwind",
				"Dragonsinew",
				"Last Lament"
			]
		},
		cross: {
			kind: "Crossbow",
			how: "A hard bolt that kicks back.",
			names: [
				"Rattlebox",
				"Ironlatch",
				"Twinvault",
				"Icebreaker",
				"Drake Jaw",
				"Silent Verdict"
			]
		},
		wand: {
			kind: "Wand",
			how: "Three sparks that find their way.",
			names: [
				"Sprout Twig",
				"Sparkwillow",
				"Moonsliver",
				"Snowquill",
				"Matchless",
				"Gazer"
			]
		},
		staff: {
			kind: "Staff",
			how: "It calls lightning from the sky.",
			names: [
				"Shepherd Root",
				"Stormroot",
				"Sunwheel",
				"Rimewhisper",
				"Phoenix Perch",
				"Soul Harvester"
			]
		},
		sphere: {
			kind: "Sphere",
			how: "A beam from the orb that floats beside it.",
			names: [
				"Mossy Pebble",
				"Eye of Tides",
				"Clockwork Heaven",
				"Everfrost Prism",
				"Captive Sun",
				"Hungry Void"
			]
		}
	};
	/** What the pieces of one row are called for a ghost. */
	const namesOf = (c, arm, slot) => slot === "w" ? ARMS[arm].names : slot === "h" ? c.hats : c.armors;
	// src/ghosts/sprite.ts
	const COLOUR = {
		lantern: {
			a: "#f0893a",
			d: "#a9501a",
			t: "#ffcfa6"
		},
		"lantern-b": {
			a: "#d9a520",
			d: "#8a6410",
			t: "#ffe79a"
		},
		"lantern-c": {
			a: "#c456c9",
			d: "#7c2a80",
			t: "#efb6f1"
		},
		scholar: {
			a: "#8b68e0",
			d: "#4c3596",
			t: "#cdbcff"
		},
		"scholar-b": {
			a: "#1fa3a8",
			d: "#0f6569",
			t: "#9fe3e5"
		},
		"scholar-c": {
			a: "#5c9c93",
			d: "#2f625b",
			t: "#bfe0db"
		},
		rider: {
			a: "#2fae7e",
			d: "#14694a",
			t: "#a6e8cb"
		},
		"rider-b": {
			a: "#d9534a",
			d: "#8f2b25",
			t: "#ffb9b3"
		},
		"rider-c": {
			a: "#4a5fc9",
			d: "#2a3889",
			t: "#b7c1f7"
		},
		tinker: {
			a: "#3f92dc",
			d: "#1d5891",
			t: "#abd5fb"
		},
		"tinker-b": {
			a: "#6f7f99",
			d: "#414e64",
			t: "#c3cedf"
		},
		"tinker-c": {
			a: "#a9744a",
			d: "#6b4425",
			t: "#e3c3a5"
		},
		gardener: {
			a: "#e4638c",
			d: "#97305a",
			t: "#ffbdd1"
		},
		"gardener-b": {
			a: "#86ad35",
			d: "#50701a",
			t: "#d3e8a0"
		},
		"gardener-c": {
			a: "#e08a6a",
			d: "#9c4c30",
			t: "#fcd0bf"
		}
	};
	const colourOf = (look) => COLOUR[look] ?? COLOUR.lantern;
	[...Array(7).fill("##############")];
	// src/ghosts/hunt/art.ts
	/** The pixel drawings of the Hunt's ghosts: a plain ghost in its tool's colour, and the gear it can wear. */
	const INK = "#2a2142";
	const HATS = [
		null,
		{
			name: "Crimson Scout Cap",
			draw: (b) => {
				b.shape([
					[12.4, 16.6],
					[13, 13.6],
					[15, 11.8],
					[19, 11],
					[23, 11.8],
					[25, 13.6],
					[25.6, 16.6]
				], "#e0473f");
				b.poly([
					[21.5, 11.4],
					[23, 11.8],
					[25, 13.6],
					[25.6, 16.6],
					[22.6, 16.6]
				], "#a82c33");
				b.line([14.2, 14], [16.4, 12.4], .7, "#ff8a7a");
				b.line([19, 11.6], [19, 15], .34, "#a82c33");
				b.box(12.4, 15.6, 13.2, 1, "#7d1f28");
				for (let a = 13.4; a < 25; a += 1.6) b.box(a, 16, .6, .34, "#ffb0a8");
				b.shape([
					[23, 15.2],
					[27, 15.2],
					[30.4, 16.4],
					[30, 17.4],
					[23, 17]
				], "#c23a35");
				b.line([24, 15.8], [29, 16.4], .34, "#ff8a7a");
				b.oval(19, 11, 1.1, .8, "#fff");
			}
		},
		{
			name: "Ironhorn Helm",
			draw: (b) => {
				for (const d of [-1, 1]) {
					const X = (n) => 19 + d * n;
					b.shape([
						[X(6), 12.6],
						[X(9), 11.4],
						[X(9.8), 9],
						[X(9.4), 5.6],
						[X(11.4), 8.6],
						[X(11.6), 12],
						[X(9.6), 14.4],
						[X(6.4), 15.4]
					], "#f3e4c4");
					b.line([X(10.4), 9], [X(9), 13.6], .34, "#c9ac7c");
					b.line([X(8.6), 12.2], [X(9.4), 14], .34, "#c9ac7c");
				}
				b.shape([
					[12, 16.8],
					[12.4, 13.4],
					[15, 11],
					[19, 10],
					[23, 11],
					[25.6, 13.4],
					[26, 16.8]
				], "#aebad0");
				b.poly([
					[21.6, 10.6],
					[23, 11],
					[25.6, 13.4],
					[26, 16.8],
					[23, 16.8]
				], "#8693ad");
				b.line([13.6, 14], [16, 11.8], .8, "#e8eefc");
				b.shape([
					[12, 15.2],
					[26, 15.2],
					[26, 17],
					[12, 17]
				], "#6f7f99");
				for (const a of [
					13,
					15.6,
					22,
					24.6
				]) b.box(a, 15.8, .7, .7, "#e8eefc");
				b.shape([
					[18.2, 10],
					[19.8, 10],
					[19.8, 19.6],
					[19, 20.4],
					[18.2, 19.6]
				], "#cfd8ea");
				b.line([18.6, 10.6], [18.6, 19], .34, "#fff");
			}
		},
		{
			name: "Starweaver Hat",
			draw: (b) => {
				b.ball(19, 15.8, 10, 1.7, "#2b2168", "#3b2f8a", "#6a58d0");
				b.shape([
					[13.2, 16],
					[15.6, 11.6],
					[17.4, 7],
					[20, 3.6],
					[23.6, 2.4],
					[26.8, 4.8],
					[23.4, 4.8],
					[22.2, 7.6],
					[23.2, 11.6],
					[24.8, 16]
				], "#5b47c8");
				b.poly([
					[22.2, 7.6],
					[23.2, 11.6],
					[24.8, 16],
					[21.4, 16],
					[21, 10]
				], "#43329f");
				b.line([16.2, 11.4], [18.8, 6], .6, "#8a78ec");
				b.line([20.4, 4.4], [23, 3.2], .34, "#8a78ec");
				b.poly([
					[14.2, 14],
					[23.9, 14],
					[24.8, 16],
					[13.2, 16]
				], "#ffd36b");
				b.box(18, 14.2, 2, 1.6, "#fff3a0");
				b.box(18.6, 14.7, .8, .6, "#e0473f");
				for (const [a, c] of [
					[18, 10],
					[21, 12.4],
					[20.4, 6.4]
				]) {
					b.line([a - .9, c], [a + .9, c], .34, "#fff3a0");
					b.line([a, c - .9], [a, c + .9], .34, "#fff3a0");
				}
				b.oval(26.8, 4.8, 1.2, 1.2, "#ffd36b");
				b.box(26.3, 4.3, .6, .6, "#fff");
			}
		},
		{
			name: "Sovereign Crown",
			draw: (b) => {
				b.shape([
					[12.6, 16.8],
					[11.8, 8.8],
					[15.4, 12],
					[19, 6.8],
					[22.6, 12],
					[26.2, 8.8],
					[25.4, 16.8]
				], "#f2bb35");
				b.poly([
					[21, 9.8],
					[22.6, 12],
					[26.2, 8.8],
					[25.4, 16.8],
					[22.4, 16.8]
				], "#cf921f");
				b.line([13.2, 11], [13.8, 14.4], .7, "#ffe680");
				b.line([18.2, 9.4], [16.6, 12], .5, "#ffe680");
				b.box(12.6, 14.2, 12.8, .5, "#8f6212");
				b.box(12.8, 16, 12.4, .5, "#8f6212");
				for (const [a, c] of [
					[11.8, 8.6],
					[19, 6.6],
					[26.2, 8.6]
				]) {
					b.oval(a, c, 1.3, 1.3, INKLINE);
					b.oval(a, c, .9, .9, "#fff3c4");
				}
				b.ball(19, 13, 1.5, 1.6, "#8f1f28", "#e0473f", "#ffb0a8");
				for (const a of [15, 23]) b.ball(a, 15.2, .8, .8, "#2a6f99", "#55b4dd", "#d5f4ff");
			}
		},
		{
			name: "Dawnfire Halo",
			draw: (b) => {
				for (const [a, c, h] of [
					[
						11.2,
						7.6,
						4
					],
					[
						19,
						5.8,
						5
					],
					[
						26.8,
						7.6,
						4
					]
				]) {
					b.shape([
						[a - 1.6, c],
						[a - 1, c - h * .5],
						[a + .6, c - h],
						[a + .4, c - h * .55],
						[a + 1.6, c - h * .4],
						[a + 1.4, c + .6]
					], "#ff7a2a");
					b.poly([
						[a - .8, c],
						[a + .2, c - h * .55],
						[a + .8, c]
					], "#ffd36b");
				}
				const ring = (w, c) => {
					for (let k = 0; k < 40; k++) {
						const a = k / 40 * Math.PI * 2, n = (k + 1) / 40 * Math.PI * 2;
						b.line([19 + Math.cos(a) * 8, 8.6 + Math.sin(a) * 2.4], [19 + Math.cos(n) * 8, 8.6 + Math.sin(n) * 2.4], w, c(a));
					}
				};
				ring(2, () => INKLINE);
				ring(1.2, (a) => Math.sin(a) > 0 ? "#ffb02e" : "#ffe680");
				b.line([13.4, 7.2], [17, 6.3], .34, "#fff");
				for (const [a, c] of [
					[8.6, 5],
					[29.6, 4.6],
					[23.4, 2.4]
				]) {
					b.line([a - .7, c], [a + .7, c], .34, "#fff3a0");
					b.line([a, c - .7], [a, c + .7], .34, "#fff3a0");
				}
			}
		}
	];
	/** The part of the body that armor covers, below the face. Only what is on the ghost shows. */
	const CHEST = [
		[10, 22.8],
		[16.6, 23.6],
		[19, 25],
		[21.4, 23.6],
		[28, 22.8],
		[28, 30],
		[10, 30]
	];
	const cover = (b, base, shade, details) => b.layer("source-atop", () => {
		b.poly(CHEST, base);
		b.poly([
			[23, 23.4],
			[28, 22.8],
			[28, 30],
			[22, 30]
		], shade);
		details();
		for (const d of [-1, 1]) b.line([19, 25], [19 + d * 2.4, 23.6], .5, INKLINE);
		b.line([10, 22.8], [16.6, 23.6], .5, INKLINE);
		b.line([21.4, 23.6], [28, 22.8], .5, INKLINE);
	});
	const ARMOR = [
		null,
		{
			name: "Tanner's Jerkin",
			draw: (b) => cover(b, "#9a6a3c", "#7a4f2a", () => {
				b.line([13.4, 24], [13.4, 27], .34, "#c99a66");
				for (let c = 25.2; c < 27.4; c += .9) b.line([18.3, c], [19.7, c + .5], .34, "#f3e4c4");
				b.box(10, 25.6, 18, 1, "#5a3a20");
				b.box(17.8, 25.2, 2.4, 1.8, "#ffd36b");
				b.box(18.5, 25.8, 1, .6, "#5a3a20");
				b.grain(12, 23, 14, 5, 22, "#6b4425");
			})
		},
		{
			name: "Linkguard Mail",
			draw: (b) => {
				cover(b, "#8f9ab0", "#727d95", () => {
					for (let row = 0; row < 8; row++) for (let a = 11 + row % 2 * .5; a < 27; a += 1) {
						b.box(a, 23.4 + row * .62, .5, .34, "#dfe6f5");
						b.box(a + .34, 23.7 + row * .62, .34, .34, "#59627a");
					}
				});
				for (const a of [12.4, 25.6]) {
					b.ball(a, 23.2, 2, 1.6, "#59627a", "#8f9ab0", "#dfe6f5");
					b.box(a - .4, 23, .7, .7, "#ffd36b");
				}
			}
		},
		{
			name: "Bastion Plate",
			draw: (b) => {
				cover(b, "#cfd8ea", "#97a3bd", () => {
					b.line([13, 24.4], [17, 25.2], .6, "#fff");
					b.box(18.7, 25, .6, 3, "#fff");
					b.box(10, 26.4, 18, .4, "#6f7f99");
					b.poly([
						[19, 23.9],
						[20.4, 25.2],
						[19, 26.6],
						[17.6, 25.2]
					], "#e0473f");
					b.box(18.3, 24.7, .6, .6, "#ffb0a8");
				});
				for (const d of [-1, 1]) {
					b.ball(19 + d * 7.2, 22.8, 2.8, 2.2, "#8f9ab0", "#cfd8ea", "#fff");
					b.line([19 + d * 5.2, 23.6], [19 + d * 9.2, 23.6], .34, "#6f7f99");
					b.box(19 + d * 7.2 - .3, 24, .6, .6, "#6f7f99");
				}
			}
		},
		{
			name: "Wyrmscale Aegis",
			draw: (b) => {
				cover(b, "#2f9a6a", "#1d6e4a", () => {
					for (let row = 0; row < 5; row++) for (let a = 11 + row % 2 * .9; a < 27.6; a += 1.8) {
						const c = 23.8 + row * .9;
						b.oval(a, c, .9, .7, "#1d6e4a");
						b.oval(a - .2, c - .2, .6, .45, "#5fd69a");
					}
				});
				for (const d of [-1, 1]) {
					const X = (n) => 19 + d * n;
					b.shape([
						[X(7), 21.6],
						[X(9.6), 17.6],
						[X(9.4), 22]
					], "#f3e4c4");
					b.ball(X(7.2), 22.8, 2.6, 2.1, "#14452f", "#1d6e4a", "#5fd69a");
					b.shape([
						[X(8.4), 22.6],
						[X(11.4), 21.4],
						[X(9.4), 24]
					], "#f3e4c4");
				}
			}
		},
		{
			name: "Nebula Mantle",
			draw: (b) => {
				b.layer("destination-over", () => {
					for (const [a, c] of [
						[9.4, 27.6],
						[28.4, 25.4],
						[8.8, 29.4],
						[29, 29],
						[11.6, 24.6]
					]) b.box(a, c, .7, .7, "#fff3a0");
					for (const d of [-1, 1]) {
						b.line([19 + d * 6.4, 23], [19 + d * 9.6, 30], .5, "#2f276e");
						b.line([19 + d * 7.4, 22.6], [19 + d * 11.2, 30], .34, "#7a6ee0");
					}
					b.poly([
						[13, 20.4],
						[25, 20.4],
						[28.4, 24.6],
						[31.6, 31],
						[27.8, 29.4],
						[24.4, 31.4],
						[21.4, 29.6],
						[19, 31],
						[16.6, 29.6],
						[13.6, 31.4],
						[10.2, 29.4],
						[6.4, 31],
						[9.6, 24.6]
					], "#4a3fa8");
				});
				cover(b, "#2a2f6e", "#1d2152", () => {
					for (const [a, c] of [
						[14, 24.6],
						[21.4, 26.4],
						[16.6, 26],
						[23.6, 24.2],
						[12.8, 26.6]
					]) b.box(a, c, .6, .6, "#fff3a0");
				});
				for (const d of [-1, 1]) b.line([19, 25.4], [19 + d * 6.6, 23], .6, "#ffd36b");
				b.ball(19, 25.4, 1.2, 1.2, "#b8860f", "#ffd36b", "#fff");
			}
		}
	];
	/** The bare ghost: a dome, a straight middle and three tails, lit from the upper left. */
	function body(b, look, face) {
		const c = colourOf(look), whole = (cx, cy, col) => {
			b.oval(cx, cy, 7, 6, col);
			b.box(cx - 7, cy, 14, 5.2, col);
		};
		whole(19, 20, c.a);
		for (const a of [
			14.3,
			19,
			23.7
		]) b.oval(a, 25, 2.2, 2.2, c.a);
		b.layer("source-atop", () => {
			whole(18.1, 19.2, c.t);
			for (const a of [
				13.8,
				18.5,
				23.2
			]) b.oval(a, 24.4, 1.7, 1.7, c.t);
			b.oval(15, 17, 1.5, 1.9, "rgba(255,255,255,.7)");
			b.oval(13.8, 20, .5, .7, "rgba(255,255,255,.7)");
		});
		for (const a of [16.2, 21.8]) {
			if (face === "rest") {
				b.line([a - 1.4, 19.6], [a, 20.6], .6, INK);
				b.line([a, 20.6], [a + 1.4, 19.6], .6, INK);
				continue;
			}
			b.oval(a, 19.8, 1.2, 1.7, INK);
			b.oval(a - .35, 19, .5, .6, "#fff");
			b.box(a + .2, 20.5, .4, .4, "#fff");
			if (face === "tired") {
				b.box(a - 1.6, 17.8, 3.2, 2, c.t);
				b.line([a - 1.5, 19.8], [a + 1.5, 19.8], .5, INK);
				b.line([a - 1, 22], [a + 1, 22], .34, c.d);
			}
		}
		for (const a of [14, 24]) b.oval(a, 22.4, 1.1, .6, "#ff8fa3");
		if (face === "needs") {
			b.oval(19, 22.8, 1, 1.2, INK);
			b.oval(19, 23.4, .5, .4, "#ff8fa3");
		} else if (face === "rest" || face === "tired") b.box(18.3, face === "rest" ? 22.6 : 23, 1.4, .5, INK);
		else {
			b.line([17.8, 22.3], [19, 23], .5, INK);
			b.line([19, 23], [20.2, 22.3], .5, INK);
		}
	}
	// src/ghosts/hunt/outfits.ts
	/** The hats and the armor of the three classes, and a ghost of a class put together with its weapon. */
	const old = (l, n) => (b) => l[n].draw(b);
	const spark = (b, a, c, col = "#fff3a0") => {
		b.line([a - .8, c], [a + .8, c], .34, col);
		b.line([a, c - .8], [a, c + .8], .34, col);
	};
	const both = (f) => {
		for (const d of [-1, 1]) f((n) => 19 + d * n, d);
	};
	const kettle = (b) => {
		b.shape([
			[13.4, 15.4],
			[13.8, 12.6],
			[16, 10.6],
			[19, 9.8],
			[22, 10.6],
			[24.2, 12.6],
			[24.6, 15.4]
		], "#8f9ab0");
		b.poly([
			[21.4, 10.4],
			[22, 10.6],
			[24.2, 12.6],
			[24.6, 15.4],
			[22, 15.4]
		], "#6f7f99");
		b.line([15, 13], [17, 11], .7, "#dfe6f5");
		b.shape([
			[9.6, 16.8],
			[13, 14.8],
			[25, 14.8],
			[28.4, 16.8],
			[25, 17],
			[13, 17]
		], "#aebad0");
		b.line([11.4, 16.2], [26, 16.2], .34, "#6f7f99");
		for (const a of [
			14,
			19,
			24
		]) b.box(a - .3, 15.2, .6, .6, "#59627a");
	};
	const lion = (b) => {
		b.shape([
			[17.4, 9.6],
			[14.6, 5.4],
			[10, 4],
			[6.6, 6.6],
			[6, 11],
			[8.6, 9],
			[9.4, 12],
			[12, 9.6],
			[14, 11.6]
		], "#c23a35");
		b.line([8, 7.4], [14, 7], .5, "#ff8a7a");
		b.line([9.6, 9.6], [14.6, 9], .34, "#7d1f28");
		b.shape([
			[12, 18.6],
			[12.2, 13],
			[15, 10],
			[19, 9],
			[23, 10],
			[25.8, 13],
			[26, 18.6],
			[23.4, 17],
			[19, 16.4],
			[14.6, 17]
		], "#f2bb35");
		b.poly([
			[22, 9.8],
			[23, 10],
			[25.8, 13],
			[26, 18.6],
			[23.4, 17]
		], "#b8860f");
		b.line([13.6, 13.4], [16, 11], .8, "#fff3c4");
		b.shape([
			[12.6, 15.4],
			[25.4, 15.4],
			[25.6, 16.8],
			[12.4, 16.8]
		], "#8f6212");
		b.ball(19, 13.4, 1.9, 1.9, "#8f6212", "#ffd36b", "#fff3c4");
		both((X) => b.box(X(.7) - .2, 13, .5, .5, INKLINE));
		b.box(18.6, 14.2, .8, .4, INKLINE);
	};
	const hooded = (main, dark, light, trim) => (b) => {
		b.shape([
			[11.6, 19.4],
			[11.4, 15.6],
			[13.4, 12.2],
			[17, 10.2],
			[20, 9.8],
			[24, 11],
			[26.4, 14.6],
			[26.6, 19.4],
			[24.6, 17.2],
			[22, 15.6],
			[19, 15],
			[16, 15.6],
			[13.4, 17.2]
		], main);
		b.poly([
			[22, 10.4],
			[24, 11],
			[26.4, 14.6],
			[26.6, 19.4],
			[24.6, 17.2],
			[23, 16]
		], dark);
		b.line([13.6, 13.4], [17, 11], .7, light);
		b.line([13.4, 17], [16, 15.4], .5, trim);
		b.line([16, 15.4], [22, 15.4], .5, trim);
		b.line([22, 15.4], [24.6, 17], .5, trim);
	};
	const green = (b) => {
		hooded("#3f8a4c", "#2c6638", "#74c47c", "#d6e7a0")(b);
	};
	const hawk = (b) => {
		b.shape([
			[22, 12.6],
			[27, 8],
			[32.6, 3.6],
			[31, 8.6],
			[25, 14]
		], "#f3e4c4");
		b.line([23, 13], [31.4, 5], .34, "#8a5a30");
		for (const [a, c] of [
			[26.4, 11],
			[28.4, 9],
			[30, 7.4]
		]) b.line([a, c], [a + 1.2, c + .4], .5, "#8a5a30");
		b.shape([
			[12.4, 15.6],
			[14, 11.4],
			[18, 8.6],
			[24, 9.4],
			[26, 15]
		], "#7a5a34");
		b.poly([
			[22, 9.2],
			[24, 9.4],
			[26, 15],
			[23, 15.2]
		], "#5a3f22");
		b.line([14.6, 12.6], [18, 9.8], .7, "#b98f55");
		b.shape([
			[8, 13.4],
			[12.6, 14.6],
			[26, 14.6],
			[32, 17.4],
			[25, 17.2],
			[12, 17]
		], "#8f6a3e");
		b.line([12.6, 14.4], [26, 14.4], .9, "#c23a35");
	};
	const antler = (b) => {
		both((X) => {
			for (const [w, c] of [[1.7, INKLINE], [.9, "#e3c3a5"]]) for (const [p, q] of [
				[[5, 12], [8, 7.6]],
				[[8, 7.6], [7.4, 2.8]],
				[[8, 7.6], [12, 5]],
				[[7.8, 5.4], [10, 2.4]],
				[[6.6, 9.8], [10.4, 9.6]]
			]) b.line([X(p[0]), p[1]], [X(q[0]), q[1]], w, c);
		});
		hooded("#cfe6f5", "#9cc0da", "#ffffff", "#ffffff")(b);
		for (let k = 0; k < 9; k++) b.oval(12.8 + k * 1.55, 16.8 - Math.sin(k / 8 * Math.PI) * 1.6, 1.1, .9, k % 2 ? "#ffffff" : "#e3f1fa");
	};
	const leaves = (b) => {
		for (let k = 0; k < 9; k++) {
			const q = k / 8, a = 11.6 + q * 14.8, c = 15.6 - Math.sin(q * Math.PI) * 3.4, up = k % 2 ? 5.4 : 3.4, lean = (q - .5) * 4;
			b.shape([
				[a - 1.4, c],
				[a - 1 + lean * .5, c - up * .6],
				[a + lean, c - up],
				[a + 1.4 + lean * .3, c - up * .5],
				[a + 1.2, c]
			], k % 2 ? "#7fe0b0" : "#4fb98a");
			b.line([a, c], [a + lean * .8, c - up * .8], .34, "#d5ffe9");
		}
		b.ball(19, 13, 1.6, 1.6, "#8a84b8", "#f6ecc4", "#fff");
		for (const [a, c] of [
			[9.4, 9],
			[28.8, 8],
			[19, 4.6]
		]) spark(b, a, c, "#d5ffe9");
	};
	const novice = (b) => {
		b.shape([
			[12.6, 16],
			[13.8, 11.8],
			[17, 8.6],
			[21, 7.6],
			[26, 9],
			[29.6, 13.4],
			[26.8, 13],
			[25.4, 16]
		], "#8a84b8");
		b.poly([
			[22, 8],
			[26, 9],
			[29.6, 13.4],
			[26.8, 13],
			[25.4, 16],
			[22.6, 16]
		], "#6a6496");
		b.line([14.8, 12], [17.6, 9.8], .7, "#c9c4ea");
		b.shape([
			[12, 14.6],
			[26, 14.6],
			[26.2, 17],
			[11.8, 17]
		], "#e3e0f2");
		b.oval(29.8, 14.2, 1.5, 1.5, INKLINE);
		b.oval(29.8, 14.2, 1.1, 1.1, "#fff");
	};
	const witch = (b) => {
		b.shape([
			[13, 15.6],
			[15, 10.6],
			[14.6, 6.4],
			[17.6, 3.6],
			[22, 1.6],
			[26, 3.4],
			[29.6, 1.8],
			[28, 6],
			[24, 6.6],
			[22.6, 9.6],
			[25, 15.6]
		], "#2f3a4a");
		b.poly([
			[22, 1.8],
			[26, 3.4],
			[29.6, 1.8],
			[28, 6],
			[24, 6.6],
			[22.6, 9.6],
			[25, 15.6],
			[21.6, 15.6],
			[20.4, 9]
		], "#1f2734");
		b.line([15.6, 8], [18, 5], .6, "#5f7088");
		b.line([15.6, 10.6], [18, 11.4], .5, "#1f2734");
		b.shape([
			[7, 17],
			[12, 14.8],
			[26, 14.8],
			[31.4, 16.6],
			[25, 17.6],
			[13, 17.6]
		], "#3a475a");
		b.poly([
			[14, 13],
			[24, 13],
			[24.8, 15],
			[13.2, 15]
		], "#8fc43f");
		b.shape([
			[17.4, 12.6],
			[20.6, 12.6],
			[20.6, 15.4],
			[17.4, 15.4]
		], "#ffd36b");
		b.box(18.3, 13.5, 1.4, 1, "#2f3a4a");
	};
	const rime = (b) => {
		for (const [a, h] of [
			[13, 4],
			[16, 6.4],
			[19, 9],
			[22, 6.4],
			[25, 4]
		]) {
			b.shape([
				[a - 1.3, 14.6],
				[a - .9, 14 - h * .6],
				[a, 13.6 - h],
				[a + 1.3, 14 - h * .5],
				[a + 1.3, 14.6]
			], "#8fe0ff");
			b.line([a - .4, 13.6], [a - .2, 14 - h * .7], .34, "#fff");
		}
		b.shape([
			[12, 14],
			[19, 15.4],
			[26, 14],
			[26, 16],
			[19, 17.4],
			[12, 16]
		], "#d5f4ff");
		b.ball(19, 15.6, 1.3, 1.3, "#2f7aa8", "#55b4dd", "#fff");
		for (const [a, c] of [[9, 9], [29.4, 10]]) spark(b, a, c, "#fff");
	};
	const third = (b) => {
		for (let k = 0; k < 40; k++) {
			const a = k / 40 * 2 * Math.PI, n = (k + 1) / 40 * 2 * Math.PI, p = (q) => [19 + Math.cos(q) * 8.6, 8 + Math.sin(q) * 2.6];
			b.line(p(a), p(n), 1.9, INKLINE);
		}
		for (let k = 0; k < 40; k++) {
			const a = k / 40 * 2 * Math.PI, n = (k + 1) / 40 * 2 * Math.PI, p = (q) => [19 + Math.cos(q) * 8.6, 8 + Math.sin(q) * 2.6];
			b.line(p(a), p(n), 1.1, k % 5 ? "#8a5fd0" : "#e6d0ff");
		}
		b.shape([
			[13.6, 7.4],
			[16, 4.8],
			[19, 3.8],
			[22, 4.8],
			[24.4, 7.4],
			[22, 10],
			[19, 11],
			[16, 10]
		], "#fff");
		b.ball(19, 7.4, 2.4, 2.6, "#7a4fc0", "#c99bff", "#fff");
		b.oval(19, 7.5, .7, 1.6, INKLINE);
		for (const [a, c] of [
			[9.4, 3.6],
			[28.8, 3],
			[19, .6]
		]) spark(b, a, c, "#e6d0ff");
	};
	const sunplate = (b) => {
		b.layer("destination-over", () => b.poly([
			[13, 20.4],
			[25, 20.4],
			[28.6, 25],
			[30.4, 31],
			[25, 29.4],
			[19, 31],
			[13, 29.4],
			[7.6, 31],
			[9.4, 25]
		], "#a82c33"));
		cover(b, "#ffd36b", "#d99a26", () => {
			b.line([13, 24.4], [17, 25.4], .6, "#fff");
			b.box(10, 26.8, 18, .4, "#8f6212");
			for (let k = 0; k < 7; k++) {
				const a = Math.PI + k * Math.PI / 6;
				b.line([19, 27], [19 + Math.cos(a) * 4, 27 + Math.sin(a) * 3.4], .5, "#ff7a2a");
			}
			b.oval(19, 27, 1.7, 1.5, "#e0473f");
		});
		both((X) => {
			b.shape([
				[X(5.4), 23.6],
				[X(6), 20.4],
				[X(9), 18.8],
				[X(11.4), 20.6],
				[X(10.4), 24]
			], "#ffd36b");
			b.line([X(7), 21.6], [X(9.6), 20.6], .6, "#fff3c4");
			b.ball(X(8), 22.4, .9, .9, "#8f1f28", "#e0473f", "#ffb0a8");
		});
	};
	/** What hangs on a ranger's back: a quiver, and a cloak that every tier has in its own way. */
	const cloak = (b, main, dark, feather, hem) => b.layer("destination-over", () => {
		for (const [a, c] of [
			[8.2, 9.6],
			[6.4, 11],
			[10, 8.6]
		]) {
			b.line([a, c], [a + 3.4, c + 8], .5, "#e3c3a5");
			b.poly([
				[a - 1, c - .6],
				[a + .6, c - 1.4],
				[a + 1.4, c + 1.4],
				[a, c + 1.8]
			], feather);
		}
		b.shape([
			[6.6, 14.6],
			[11, 12.8],
			[15, 23],
			[11, 25]
		], "#8a5a30");
		if (hem) for (let k = 0; k < 8; k++) b.oval(8.6 + k * 3, 30, 1.7, 1.3, hem);
		both((X) => {
			b.line([X(6.4), 23], [X(9), 29.6], .5, dark);
		});
		b.poly([
			[13, 20.4],
			[25, 20.4],
			[28.6, 25],
			[30, 30.4],
			[25, 29],
			[19, 30.6],
			[13, 29],
			[8, 30.4],
			[9.4, 25]
		], main);
	});
	const strap = (b, c, buckle) => {
		b.line([12.4, 22.6], [22.4, 28], .8, c);
		b.box(10, 25.8, 18, 1, c);
		b.box(17.8, 25.4, 2.4, 1.8, buckle);
	};
	const patch = (b) => {
		b.layer("destination-over", () => b.shape([
			[6.6, 14.6],
			[11, 12.8],
			[15, 23],
			[11, 25]
		], "#a9743a"));
		cover(b, "#b09a72", "#8d7850", () => {
			b.box(12, 24, 3, 2.6, "#7a9a5a");
			b.box(21.4, 25, 3, 2.4, "#b0603f");
			for (const [a, c] of [
				[12, 24],
				[14.4, 24],
				[21.4, 25],
				[24, 27]
			]) b.box(a, c, .5, .5, "#fff3dc");
			b.line([19, 25], [19, 28], .4, "#5a4a2a");
		});
	};
	const tunic = (b) => {
		cloak(b, "#2c6638", "#1d4726", "#ffd36b");
		cover(b, "#5f9a4e", "#437a3a", () => {
			strap(b, "#6b4425", "#ffd36b");
			b.grain(12, 23, 14, 5, 18, "#a5cf7c");
		});
	};
	const wings = (b) => {
		b.layer("destination-over", () => both((X) => {
			for (const [k, c] of [
				[0, "#f3e4c4"],
				[1, "#b98f55"],
				[2, "#7a5a34"]
			]) b.shape([
				[X(6), 20.6 + k],
				[X(12.4 - k), 21 + k * 2.4],
				[X(11.6 - k), 24.4 + k * 2.2],
				[X(6), 25 + k]
			], c);
		}));
		cloak(b, "#7a5a34", "#4f3820", "#f3e4c4");
		cover(b, "#a87c48", "#7f5b31", () => {
			strap(b, "#4f3820", "#ffd36b");
			for (let k = 0; k < 8; k++) b.line([12 + k * 1.9, 24.8], [12.6 + k * 1.9, 25.6], .5, "#f3e4c4");
		});
	};
	const fur = (b) => {
		cloak(b, "#5f8fb8", "#3f6a90", "#bdf3ff", "#fff");
		cover(b, "#8fc4e6", "#6a9fc4", () => {
			strap(b, "#3f6a90", "#fff");
			b.grain(12, 25, 14, 4, 14, "#fff");
		});
		for (let k = 0; k < 8; k++) {
			const q = k / 7;
			b.oval(11.6 + q * 14.8, 22.8 + Math.sin(q * Math.PI) * 1.8, 1.8, 1.3, k % 2 ? "#ffffff" : "#dceefa");
		}
	};
	const stars = (b) => {
		cloak(b, "#1f3f4a", "#7fe0b0", "#7fe0b0");
		cover(b, "#1c5a55", "#123f3e", () => {
			b.line([12.4, 22.6], [22.4, 28], .6, "#7fe0b0");
			for (const [a, c] of [
				[13.4, 25.6],
				[16, 27],
				[21.6, 25],
				[24.4, 26.4],
				[19, 26.6]
			]) b.box(a, c, .6, .6, "#fff3a0");
		});
		both((X) => b.shape([
			[X(5.6), 23.4],
			[X(8.6), 19.6],
			[X(11.6), 20.4],
			[X(9.6), 23.8]
		], "#4fb98a"));
		b.ball(19, 24.6, 1.2, 1.2, "#8a84b8", "#f6ecc4", "#fff");
	};
	const robe = (main, dark, light, trim, jewel, more) => (b) => {
		b.layer("destination-over", () => b.poly([
			[12.6, 21],
			[25.4, 21],
			[28.6, 26],
			[30.6, 31.4],
			[25, 30],
			[19, 31.6],
			[13, 30],
			[7.4, 31.4],
			[9.4, 26]
		], dark));
		cover(b, main, dark, () => {
			b.box(18.2, 24.6, 1.6, 4, trim);
			more?.(b);
		});
		both((X) => b.shape([
			[X(1.2), 24.4],
			[X(7), 21],
			[X(8.6), 23.4],
			[X(5), 25]
		], light));
		b.ball(19, 24.6, 1.1, 1.1, ...jewel);
	};
	const plain = (b) => {
		b.layer("destination-over", () => b.poly([
			[13, 21],
			[25, 21],
			[27.6, 26],
			[28.6, 30],
			[19, 30.6],
			[9.4, 30],
			[10.4, 26]
		], "#6a6496"));
		cover(b, "#8a84b8", "#6a6496", () => {
			b.box(10, 25.8, 18, .8, "#e3c3a5");
			b.line([20, 26.4], [21, 28.6], .6, "#e3c3a5");
			b.grain(12, 23, 14, 5, 14, "#b4aedb");
		});
	};
	const astral = robe("#5b47c8", "#43329f", "#7a68e6", "#ffd36b", [
		"#2a6f99",
		"#55b4dd",
		"#d5f4ff"
	], (b) => {
		for (const [a, c] of [
			[13.4, 25.6],
			[16, 27],
			[22, 26.6],
			[24.6, 24.8]
		]) b.box(a, c, .6, .6, "#fff3a0");
	});
	const runes = robe("#1f7f7a", "#125450", "#35a39a", "#0e3f3d", [
		"#0e3f3d",
		"#8fffe6",
		"#fff"
	], (b) => {
		for (const a of [
			12.6,
			15.4,
			21.8,
			24.4
		]) {
			b.line([a, 24.8], [a, 27.4], .5, "#8fffe6");
			b.line([a, 25.2], [a + 1, 26], .4, "#8fffe6");
			b.line([a + 1, 26], [a, 26.6], .4, "#8fffe6");
		}
	});
	const ember = (b) => {
		robe("#a8323a", "#6e1a26", "#d9534a", "#ffb02e", [
			"#8f2430",
			"#ffb02e",
			"#fff3a0"
		], (x) => {
			for (const a of [
				11.6,
				14,
				16.4,
				21.4,
				23.8,
				26
			]) x.poly([
				[a - 1, 29],
				[a, 24.8 + a % 2],
				[a + 1.1, 29]
			], "#ff7a2a");
		})(b);
		both((X) => b.shape([
			[X(6), 21.6],
			[X(7.6), 18],
			[X(8.4), 19.8],
			[X(10.6), 18.4],
			[X(9), 23]
		], "#ff7a2a"));
	};
	const GEAR = {
		fighter: {
			h: [
				kettle,
				old(HATS, 2),
				lion,
				old(HATS, 4),
				old(HATS, 5)
			],
			a: [
				old(ARMOR, 1),
				old(ARMOR, 2),
				old(ARMOR, 3),
				old(ARMOR, 4),
				sunplate
			]
		},
		ranger: {
			h: [
				old(HATS, 1),
				green,
				hawk,
				antler,
				leaves
			],
			a: [
				patch,
				tunic,
				wings,
				fur,
				stars
			]
		},
		mage: {
			h: [
				novice,
				old(HATS, 3),
				witch,
				rime,
				third
			],
			a: [
				plain,
				astral,
				runes,
				ember,
				old(ARMOR, 5)
			]
		}
	};
	/** Hats that float leave the face clear by themselves. */
	const floats = (cls, tier) => tier === 5 && cls !== "ranger";
	const S = 3;
	const OX = 12;
	const OY = 14;
	const HAND = [28.6, 24.6];
	const turned = (r) => ([a, c]) => {
		const x = a - HAND[0], y = c - HAND[1];
		return [HAND[0] + x * Math.cos(r) - y * Math.sin(r), HAND[1] + x * Math.sin(r) + y * Math.cos(r)];
	};
	const paper = () => {
		const c = document.createElement("canvas");
		c.width = 204;
		c.height = 150;
		return [c, c.getContext("2d", { willReadFrequently: true })];
	};
	const made = /* @__PURE__ */ new Map();
	/** A ghost of a class, `t` seconds into its attack; below 0 it only holds its weapon. `clock` moves what never rests. */
	function classHero(look, cls, arm, gear, face, t, clock) {
		const lively = arm === "sphere" && gear.w > 0, beat = lively ? Math.floor(clock * 12) / 12 : 0, at = Math.round(Math.max(0, t) * 24) / 24, key = `${look} ${cls} ${arm} ${gear.w}${gear.h}${gear.a} ${face} ${at} ${lively ? beat % 6.25 : ""}`, had = made.get(key);
		if (had) return had;
		const [c, x] = paper(), put = (f = (p) => p) => brush(x, S, (p) => {
			const [a, d] = f(p);
			return [a + OX, d + OY];
		}), b = put(), w = ARM[arm];
		body(b, look, face);
		if (gear.a) GEAR[cls].a[gear.a - 1](b);
		if (gear.h) GEAR[cls].h[gear.h - 1](floats(cls, gear.h) ? b : put(([a, d]) => [a, d - .7]));
		if (gear.w) {
			w.behind?.(b, gear.w - 1);
			w.draw(put(turned(w.pose(at).turn)), gear.w - 1, at, beat);
		}
		if (arm !== "sphere" && gear.w) {
			const col = colourOf(look);
			b.ball(HAND[0], HAND[1], 1.8, 1.7, col.a, col.t, "#fff");
		}
		outline(x, c.width, c.height);
		if (made.size > 700) made.clear();
		made.set(key, c);
		return c;
	}
	const signs = /* @__PURE__ */ new Map();
	/** One piece alone, cut to its size, as an image address. Armor is cut from a ghost that wears it. */
	function classPiece(cls, arm, slot, n) {
		const key = `${slot === "w" ? arm : cls}${slot}${n}`, had = signs.get(key);
		if (had) return had;
		const [c, x] = paper(), b = brush(x, S, ([a, d]) => [a + OX, d + OY]);
		if (slot === "w") {
			ARM[arm].behind?.(b, n - 1);
			ARM[arm].draw(b, n - 1, 0, 0);
		} else {
			if (slot === "a") body(b, "tinker-b", "plain");
			GEAR[cls][slot][n - 1](b);
		}
		outline(x, c.width, c.height);
		if (slot === "a") x.clearRect(0, 0, c.width, 33.4 * S);
		const d = x.getImageData(0, 0, c.width, c.height).data;
		let l = c.width, t = c.height, r = 0, u = 0;
		for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3] > 40) {
			l = Math.min(l, i);
			r = Math.max(r, i);
			t = Math.min(t, j);
			u = Math.max(u, j);
		}
		const o = document.createElement("canvas");
		o.width = Math.max(1, r - l + 1);
		o.height = Math.max(1, u - t + 1);
		o.getContext("2d").drawImage(c, -l, -t);
		const url = o.toDataURL();
		signs.set(key, url);
		return url;
	}
	exports.ARM = ARM;
	exports.ARMS = ARMS;
	exports.CLASSES = CLASSES;
	exports.classHero = classHero;
	exports.classPiece = classPiece;
	exports.namesOf = namesOf;
	return exports;
})({});
