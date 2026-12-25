var Hunt = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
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
	// src/ghosts/hunt/foes-more.ts
	/** Monsters 7 to 18 of the Hunt. Same grid and brush as the first six (foes.ts), each with a shape of its own. */
	const thick = (b, pts, w, dark, mid) => {
		const each = (fn) => {
			for (let i = 0; i + 1 < pts.length; i++) fn(pts[i], pts[i + 1], i / (pts.length - 1));
		};
		each((a, c, k) => b.line(a, c, w(k) + 1, INKLINE));
		each((a, c, k) => b.line(a, c, w(k), dark));
		each((a, c, k) => b.line([a[0] - .3, a[1] - .4], [c[0] - .3, c[1] - .4], w(k) * .6, mid));
	};
	// src/ghosts/hunt/foes.ts
	/**
	* The monsters of the Hunt, drawn at the same pixel size as the field behind them. Shapes are placed on a
	* 42 by 42 grid and filled at `s` pixels a cell (3, or 4 for a boss), so edges and details stay one pixel fine.
	*/
	const DRAW = [
		(b, f) => {
			b.oval(20, 37.5, 17 + f, 2.5, "#2c8a52");
			b.ball(20, 30 + f, 15 + f, 10 - f, "#2f9a5c", "#4cc47c", "#8ff0b0");
			b.oval(21, 33 + f, 10, 5 - f * .5, "#5fd68c");
			for (const [cx, cy, r] of [
				[
					29,
					29,
					1.6
				],
				[
					31,
					34,
					.9
				],
				[
					10,
					34,
					1.1
				],
				[
					26,
					24,
					.8
				]
			]) {
				b.oval(cx, cy + f, r, r, "#9af5bc");
				b.oval(cx + .2, cy + f + .2, r * .55, r * .55, "#4cc47c");
			}
			b.line([10, 25 + f], [14, 22.5 + f], 1, "#e2ffec");
			b.box(9, 27 + f, 1, 1, "#e2ffec");
			b.eye(15, 28.5 + f, 2.1, "#fff");
			b.eye(24, 28.5 + f, 2.1, "#fff");
			b.poly([
				[16, 33 + f],
				[24, 33 + f],
				[22, 36 + f],
				[18, 36 + f]
			], "#14452f");
			b.box(17, 33 + f, 1.4, 1.2, "#e2ffec");
			b.box(21.6, 33 + f, 1.4, 1.2, "#e2ffec");
			b.oval(20, 35.4 + f, 1.8, .7, "#ff8fa3");
			b.ball(35, 36 - f, 2.4, 2, "#2f9a5c", "#4cc47c", "#8ff0b0");
		},
		(b, f) => {
			const lift = f ? 5 : 0;
			for (const d of [-1, 1]) {
				const X = (n) => 20 + d * n;
				const wing = [
					[X(5), 18],
					[X(12), 10 + lift],
					[X(21), 9 + lift * 1.6],
					[X(20), 20 + lift],
					[X(17), 19 + lift * .7],
					[X(15), 25 + lift * .6],
					[X(12), 22 + lift * .3],
					[X(9), 27],
					[X(6), 24]
				];
				b.poly(wing, "#55398a");
				for (const tip of [
					[21, 9 + lift * 1.6],
					[20, 20 + lift],
					[15, 25 + lift * .6],
					[9, 27]
				]) b.line([X(12), 11 + lift], [X(tip[0]), tip[1]], .5, "#8b68c8");
				b.line([X(5), 18], [X(12), 10.5 + lift], 1.2, "#8b68c8");
				b.line([X(12), 10.5 + lift], [X(20.5), 9.3 + lift * 1.6], .9, "#8b68c8");
				b.line([X(12), 10 + lift], [X(12.5), 7.5 + lift], .6, "#f3e4c4");
				b.poly([
					[X(2), 16],
					[X(8), 7],
					[X(8.5), 18]
				], "#6a4a9a");
				b.poly([
					[X(3.5), 15],
					[X(7), 10],
					[X(7), 17]
				], "#ff8fa3");
				b.line([X(3), 30], [X(3.5), 33.5], .9, "#55398a");
				for (const t of [
					2.4,
					4,
					5
				]) b.line([X(3.5), 33], [X(t), 35], .4, "#f3e4c4");
			}
			b.ball(20, 22, 8, 9.5, "#5d3f96", "#7d5bbd", "#a98ae0");
			b.oval(20, 27, 4.6, 4, "#c3a8ee");
			b.grain(15, 22, 10, 10, 26, "#6a4a9a");
			for (const d of [-1, 1]) {
				b.eye(20 + d * 3.6, 19.5, 1.8, "#ff5a4a");
				b.line([20 + d * 1.6, 17.6], [20 + d * 5.8, 15.6], .7, INKLINE);
			}
			b.oval(20, 22.5, 1.1, .8, "#3a2860");
			b.poly([
				[16.5, 24.5],
				[23.5, 24.5],
				[22, 27.5],
				[18, 27.5]
			], "#2a1736");
			for (const a of [17, 21.6]) b.poly([
				[a, 24.5],
				[a + 1.4, 24.5],
				[a + .7, 27.8]
			], "#fff");
		},
		(b, f) => {
			for (const [a, d] of [[12, -1], [28, 1]]) b.ball(a + d, 37.5, 3.6, 2.4, "#c9ac7c", "#e4cfa0", "#f3e4c4");
			b.ball(20, 30, 9.5, 9, "#d4bb8e", "#f0dfba", "#fff6dc");
			b.ball(20, 18 + f, 17.5, 10.5, "#a82c33", "#d8433f", "#ff7a6a");
			b.box(3, 22 + f, 34, 3.4, "#a82c33");
			b.box(4, 25 + f, 32, 1.2, "#e8d2a6");
			for (let a = 6; a < 35; a += 2) b.line([a, 25.2 + f], [a + (20 - a) * .08, 26.4 + f], .34, "#a98a5c");
			for (const [cx, cy, rx, ry] of [
				[
					11,
					14,
					3.2,
					2.8
				],
				[
					24,
					11.5,
					4,
					3.2
				],
				[
					32,
					19,
					2.3,
					2
				],
				[
					17,
					20.5,
					1.6,
					1.3
				],
				[
					6,
					20.5,
					1.4,
					1.2
				],
				[
					18,
					9,
					1.2,
					.9
				]
			]) {
				b.oval(cx, cy + f, rx, ry, "#f3d9d0");
				b.oval(cx - .4, cy + f - .4, rx * .8, ry * .75, "#fff");
			}
			for (const d of [-1, 1]) {
				b.eye(20 + d * 4, 30, 1.9, "#ffe680");
				b.line([20 + d * 1.8, 28], [20 + d * 6.4, 26.8], .8, "#75502c");
				b.oval(20 + d * 6.6, 33, 1.3, .8, "#ffab9c");
			}
			b.poly([
				[16.5, 34],
				[23.5, 34],
				[22, 36.5],
				[18, 36.5]
			], "#5a3a1e");
			b.box(17.6, 34, 1.1, 1.1, "#fff");
			b.box(21.3, 34, 1.1, 1.1, "#fff");
			for (const [a, c] of [
				[1.5, 12],
				[38, 9],
				[35.5, 4]
			]) b.oval(a, c - f * 2, .7, .7, "#e8ffb0");
		},
		(b, f) => {
			const bone = "#ece8f4", shade = "#b9b2cc";
			const limb = (a, c, w = 1.6) => {
				b.line(a, c, w + .7, INKLINE);
				b.line(a, c, w, shade);
				b.line([a[0] - .3, a[1]], [c[0] - .3, c[1]], w * .5, bone);
				b.oval(a[0], a[1], w * .65, w * .65, bone);
				b.oval(c[0], c[1], w * .65, w * .65, bone);
			};
			b.line([20, 21 + f], [20, 33], 2, shade);
			for (let y = 23; y < 33; y += 2) b.box(19, y, 2, .8, bone);
			for (const [y, w] of [
				[24.5, 8],
				[27.5, 7.4],
				[30.3, 5.8]
			]) for (const d of [-1, 1]) {
				b.line([20, y], [20 + d * w * .75, y - .7], 1.1, bone);
				b.line([20 + d * w * .75, y - .7], [20 + d * w, y + 1], .9, shade);
			}
			b.poly([
				[14, 32],
				[26, 32],
				[23, 35.5],
				[17, 35.5]
			], bone);
			b.oval(17.5, 33.2, 1.2, .8, INKLINE);
			b.oval(22.5, 33.2, 1.2, .8, INKLINE);
			for (const d of [-1, 1]) {
				limb([20 + d * 3, 35], [20 + d * 4.5, 39]);
				b.box(20 + d * 4.5 - 2, 39, 4, 1.3, bone);
			}
			limb([13, 23.5], [8, 27]);
			limb([8, 27], [5.5, 22 + f]);
			limb([27, 23.5], [32, 27.5]);
			limb([32, 27.5], [33.5, 33 - f]);
			b.line([5, 21 + f], [2, 7 + f], 2.6, INKLINE);
			b.line([5, 21 + f], [2, 7 + f], 1.9, "#aebad0");
			b.line([4.4, 20 + f], [1.8, 8 + f], .5, "#e8eefc");
			b.line([2, 22 + f], [8.5, 20.5 + f], 1.2, "#8a6a34");
			b.oval(3.4, 13 + f, .6, .9, "#9a6a3c");
			b.ball(34, 30 - f, 5, 5.5, "#5f4326", "#8a6434", "#b98f55");
			b.oval(34, 30 - f, 1.7, 1.9, "#cfd8ea");
			for (const [dx, dy] of [
				[0, -4],
				[0, 4],
				[-3.6, 0],
				[3.6, 0]
			]) b.box(34 + dx - .4, 30 - f + dy - .4, .9, .9, "#cfd8ea");
			b.ball(20, 13 + f, 10, 9, shade, bone, "#fff");
			b.box(14.5, 19 + f, 11, 4.5, bone);
			b.box(14.5, 21.4 + f, 11, .5, INKLINE);
			for (let a = 16; a < 25; a += 1.8) b.box(a, 20.2 + f, .45, 2.8, INKLINE);
			for (const d of [-1, 1]) {
				b.oval(20 + d * 4, 13.5 + f, 2.7, 2.9, INKLINE);
				b.oval(20 + d * 3.8, 14 + f, 1.2, 1.3, "#ff5a4a");
				b.box(20 + d * 3.8 - .6, 13.3 + f, .6, .6, "#ffd36b");
			}
			b.poly([
				[20, 15.5 + f],
				[21.6, 18.5 + f],
				[18.4, 18.5 + f]
			], INKLINE);
			b.line([23, 4.5 + f], [21.5, 7.5 + f], .4, "#77708c");
			b.line([21.5, 7.5 + f], [23, 9.5 + f], .4, "#77708c");
		},
		(b, f) => {
			const rock = (points, mid) => {
				points.forEach((p, i) => b.line(p, points[(i + 1) % points.length], 1, INKLINE));
				b.poly(points, mid);
				const [p, q, r] = points;
				b.line([p[0] + .6, p[1] + .6], [q[0] - .6, q[1] + .6], .6, "#c6bfd6");
				b.line(q, r, .5, "#6a647c");
			};
			for (const a of [9.5, 22]) rock([
				[a + 1, 32.5],
				[a + 7.5, 32.5],
				[a + 8.5, 40],
				[a, 40]
			], "#69637c");
			rock([
				[8, 17 + f],
				[32, 16 + f],
				[30, 33],
				[22, 35.5],
				[11, 34]
			], "#8a8298");
			for (const [a, d] of [[.5, -1], [31, 1]]) {
				const y = 18 + d * f;
				rock([
					[a + 1, y],
					[a + 8, y - 1],
					[a + 9, y + 8],
					[a, y + 9]
				], "#7d768f");
				rock([
					[a, y + 9.5],
					[a + 9, y + 8.5],
					[a + 9, y + 17],
					[a + 1, y + 18]
				], "#8e879f");
				for (const k of [3, 5.5]) b.line([a + k, y + 13.5], [a + k, y + 17.3], .4, INKLINE);
			}
			rock([
				[13, 5 + f],
				[27, 5 + f],
				[29, 16 + f],
				[11, 16 + f]
			], "#a59db4");
			b.box(13, 10 + f, 14, 3.6, "#3a3550");
			for (const a of [15, 21.5]) {
				b.box(a, 10.8 + f, 3.5, 2, "#7ff0d0");
				b.box(a + .6, 10.8 + f, 1, 1, "#e4fff6");
			}
			b.line([17, 14.8 + f], [23, 14.8 + f], .7, INKLINE);
			b.poly([
				[20, 19 + f],
				[23, 23 + f],
				[20, 28 + f],
				[17, 23 + f]
			], "#3fbfa0");
			b.poly([
				[20, 20 + f],
				[22, 23 + f],
				[20, 26 + f],
				[18, 23 + f]
			], "#7ff0d0");
			b.box(19, 21.5 + f, 1, 2, "#e4fff6");
			for (const [p, q] of [
				[[20, 28], [18, 33]],
				[[23, 23], [27, 21]],
				[[17, 23], [13, 26]],
				[[27, 21], [28, 24]]
			]) b.line([p[0], p[1] + f], [q[0], q[1] + f], .45, "#5fd6b8");
			b.grain(0, 4, 40, 36, 150, "#6a647c");
			b.grain(1, 5, 38, 30, 60, "#bcb5cc");
			for (const [cx, cy, rx] of [
				[
					11.5,
					17,
					4.2
				],
				[
					28,
					17,
					2.6
				],
				[
					17,
					5.4,
					3
				]
			]) {
				b.oval(cx, cy + f, rx, 1.5, "#4f8f4a");
				b.oval(cx - .5, cy + f - .4, rx * .7, .9, "#74c066");
				b.line([cx + 1, cy + f], [cx + 1, cy + f + 3], .4, "#4f8f4a");
			}
		},
		(b, f) => {
			const up = f ? 0 : -3;
			b.poly([
				[20, 22],
				[25, 4 + up],
				[30, 9 + up],
				[29, 20]
			], "#6e1c26");
			const tail = [
				[30, 31],
				[35, 34],
				[39, 33],
				[41, 29]
			];
			tail.slice(1).forEach((p, i) => {
				b.line(tail[i], p, 4.4 - i * 1.1, INKLINE);
				b.line(tail[i], p, 3.6 - i * 1.1, "#c2363a");
			});
			b.poly([
				[39.5, 30],
				[42, 24.5],
				[43, 30.5]
			], "#ffb02e");
			b.ball(23, 28, 13, 10, "#a82c33", "#d8433f", "#ff7a6a");
			b.poly([
				[20, 21],
				[29, 2 + up],
				[31, 9 + up],
				[36, 5 + up],
				[36.5, 13 + up],
				[41, 13 + up],
				[38, 23],
				[34, 20],
				[31, 25],
				[27, 21]
			], "#a82c33");
			for (const tip of [
				[29, 2 + up],
				[36, 5 + up],
				[41, 13 + up]
			]) b.line([23, 22], tip, .8, "#ff7a6a");
			b.oval(18.5, 31, 7, 6.5, "#ffcf7a");
			for (let y = 27; y < 37; y += 2.2) b.line([13, y], [24, y], .4, "#d99a48");
			for (const a of [12, 28]) {
				b.ball(a + 2, 36, 4.2, 3.4, "#8f2430", "#c2363a", "#e85a52");
				for (const k of [
					0,
					2,
					4
				]) b.poly([
					[a + k - 1, 38.4],
					[a + k + .4, 38.4],
					[a + k - .8, 40.6]
				], "#f3e4c4");
			}
			b.ball(12, 21 + f, 6, 7, "#a82c33", "#d8433f", "#ff7a6a");
			for (const [a, c] of [[12.5, 8], [16.5, 10]]) {
				b.poly([
					[a - 1.5, c + 2 + f],
					[a + 4, c - 5 + f],
					[a + 1.6, c + 3 + f]
				], INKLINE);
				b.poly([
					[a - .8, c + 1.8 + f],
					[a + 3.2, c - 3.8 + f],
					[a + 1, c + 2.4 + f]
				], "#f3e4c4");
			}
			b.ball(11, 14 + f, 8.5, 7.5, "#a82c33", "#d8433f", "#ff7a6a");
			b.ball(5.5, 18 + f, 6, 4.2, "#a82c33", "#d8433f", "#ff7a6a");
			b.box(.5, 20.4 + f, 11, 1.7, "#3a0f18");
			for (let a = 1.2; a < 10; a += 2.1) b.poly([
				[a, 20.4 + f],
				[a + 1.2, 20.4 + f],
				[a + .6, 22 + f]
			], "#fff");
			b.box(2, 16 + f, 1.2, .9, INKLINE);
			b.box(5, 15.8 + f, 1.2, .9, INKLINE);
			b.oval(11, 12 + f, 2.6, 2.2, INKLINE);
			b.oval(11, 12 + f, 2, 1.6, "#ffe680");
			b.box(10.6, 10.6 + f, .8, 2.8, INKLINE);
			b.box(9.8, 11 + f, .6, .6, "#fff");
			b.line([8, 8.6 + f], [14.5, 10.4 + f], 1, "#8f2430");
			for (const [a, c] of [
				[17.5, 15],
				[19, 19.5],
				[24, 18],
				[29, 19.5],
				[33.5, 23]
			]) b.poly([
				[a - 1.4, c + 1],
				[a + .6, c - 2.2],
				[a + 1.6, c + 1]
			], "#ffb02e");
			b.grain(16, 20, 20, 18, 46, "#a82c33");
		},
		...[
			(b, f) => {
				for (const d of [-1, 1]) for (const [k, a] of [
					[0, 9],
					[1, 13],
					[2, 16.5]
				]) thick(b, [
					[20 + d * (6 + k), 31],
					[20 + d * (a + 2), 29 + k * 1.5 - (f ? k % 2 : 0)],
					[20 + d * (a + 3), 39]
				], (t) => 1.8 - t, "#a8502f", "#e07a45");
				for (const [a, c, w, h, l] of [
					[
						12,
						21,
						5,
						13,
						-3
					],
					[
						28,
						21,
						5,
						12,
						3
					],
					[
						20,
						19,
						7,
						18,
						0
					],
					[
						16,
						22,
						4,
						10,
						-1.4
					],
					[
						24.5,
						22,
						4,
						11,
						1.4
					]
				]) {
					b.shape([
						[a - w / 2, c + 4],
						[a - w / 2 + l * .6, c - h * .55],
						[a + l, c - h],
						[a + w / 2 + l * .6, c - h * .5],
						[a + w / 2, c + 4]
					], "#57c4e8");
					b.poly([
						[a - w / 2, c + 4],
						[a - w / 2 + l * .6, c - h * .55],
						[a + l, c - h],
						[a, c + 4]
					], "#a9ecff");
					b.line([a - w / 4 + l * .5, c - h * .5], [a - w / 4, c], .5, "#fff");
				}
				b.ball(20, 29, 14, 7.5, "#a8502f", "#e07a45", "#ffb07a");
				b.grain(8, 24, 24, 10, 34, "#a8502f");
				for (const d of [-1, 1]) {
					const x = 20 + d * 16, y = 23 - (d < 0 ? f * 2 : (1 - f) * 2);
					thick(b, [[20 + d * 12, 30], [x, y + 4]], () => 3, "#a8502f", "#e07a45");
					b.ball(x, y, 5, 4.6, "#a8502f", "#e07a45", "#ffb07a");
					b.poly([
						[x - 1.4, y - 5.6],
						[x + 1.4, y - 5.6],
						[x, y + .6]
					], INKLINE);
					b.line([20 + d * 3.6, 26], [20 + d * 4.4, 21.5], 1.4, INKLINE);
					b.line([20 + d * 3.6, 26], [20 + d * 4.4, 22], .8, "#e07a45");
					b.eye(20 + d * 4.4, 21, 1.8, "#fff");
				}
				b.poly([
					[16, 31],
					[24, 31],
					[22.6, 33.6],
					[17.4, 33.6]
				], "#4a1c12");
				for (const a of [
					17,
					19.4,
					21.8
				]) b.box(a, 31, 1, 1, "#fff");
			},
			(b, f) => {
				const y = 17 + f;
				for (const [a, l, s] of [
					[
						9,
						36,
						-1
					],
					[
						14,
						40,
						1
					],
					[
						20,
						38,
						-1
					],
					[
						26,
						41,
						1
					],
					[
						31,
						36,
						-1
					]
				]) {
					const pts = [];
					for (let k = 0; k <= 8; k++) pts.push([a + Math.sin(k * .9 + f * 1.4) * 1.8 * s, y + 8 + (l - y - 8) * k / 8]);
					thick(b, pts, (t) => 3 - t * 2.2, "#5c2a6e", "#8e4aa6");
				}
				for (const [a, l] of [
					[-2.5, 9],
					[-2, 8],
					[-1.57, 10],
					[-1.1, 8],
					[-.6, 9]
				]) {
					const x = 20 + Math.cos(a) * 14, c = y + Math.sin(a) * 13, e = [20 + Math.cos(a) * (13 + l * .55), y + 2 + Math.sin(a) * (12 + l * .5)];
					thick(b, [[x, c], e], () => 1.4, "#5c2a6e", "#8e4aa6");
					b.eye(e[0], e[1], 1.7, "#ffe680");
				}
				b.ball(20, y, 15, 13.5, "#5c2a6e", "#8e4aa6", "#c58ad8");
				b.grain(6, 5, 28, 25, 60, "#6f3684");
				b.oval(18, y - 1, 10, 8.6, INKLINE);
				b.oval(18, y - 1, 9.4, 8, "#fff6ee");
				for (const [p, q] of [
					[[9, 14], [13, 15.6]],
					[[10, 21], [13.4, 19]],
					[[26, 13], [22.6, 15]],
					[[26.4, 19], [23, 18]]
				]) b.line([p[0], p[1] + f], [q[0], q[1] + f], .4, "#e0675f");
				b.oval(16, y - .6, 5.2, 5.4, "#a82c33");
				b.oval(16, y - .6, 4.4, 4.6, "#ff8a3c");
				b.oval(16, y - .6, 2.8, 3.2, "#ffd36b");
				b.oval(16, y - .6, 1.3, 3.2, INKLINE);
				b.box(13.4, y - 3.4, 1.6, 1.4, "#fff");
				b.poly([
					[7.6, y - 5],
					[12, y - 9.6],
					[20, y - 10.6],
					[27, y - 7],
					[28.4, y - 3],
					[22, y - 6.6],
					[14, y - 6.4]
				], "#5c2a6e");
				b.line([8, y - 5], [22, y - 6.8], .7, INKLINE);
				b.line([22, y - 6.8], [28.2, y - 3], .7, INKLINE);
			},
			(b, f) => {
				b.oval(21, 39, 14, 2.4, "#4a3420");
				b.oval(21, 38.4, 12, 1.8, "#6b4c30");
				for (const [d, x, y] of [
					[
						-1,
						4,
						31
					],
					[
						1,
						38,
						30
					],
					[
						-1,
						8,
						36.6
					],
					[
						1,
						34,
						36.6
					]
				]) {
					b.shape([
						[21, 38.6],
						[21 + (x - 21) * .5, y - 3 - f],
						[x, y],
						[21 + (x - 21) * .6, y + 2.4]
					], "#3c9a4a");
					b.line([21 + d * 2, 38], [x + d * -2, y], .5, "#8ce08a");
				}
				thick(b, [
					[21, 38],
					[25, 33],
					[26, 27],
					[23, 22]
				], () => 3.4, "#2a6e38", "#4cb45c");
				for (const [a, c] of [
					[26.6, 33],
					[28, 28],
					[22, 31]
				]) b.poly([
					[a, c - 1],
					[a + (a > 24 ? 3 : -3), c - 1.8],
					[a, c + 1]
				], "#f3e4c4");
				const open = f ? 2.4 : 0;
				b.shape([
					[27, 20],
					[20, 26 + open],
					[10, 27 + open],
					[3, 22 + open],
					[2, 18.4 + open],
					[14, 20 + open * .5]
				], "#a82c55");
				b.poly([
					[25, 19.6],
					[18, 23 + open],
					[9, 23.6 + open],
					[4, 19.4 + open]
				], "#ff8fb0");
				b.shape([
					[28, 19],
					[27, 10 - open],
					[20, 4 - open],
					[11, 4 - open],
					[3, 9 - open],
					[1.4, 15 - open],
					[13, 17 - open * .4]
				], "#d83c6a");
				b.poly([
					[26, 11 - open],
					[20, 5 - open],
					[11, 5 - open],
					[5, 9 - open],
					[16, 9 - open]
				], "#ff7a9c");
				for (const [x, y, r] of [
					[
						21,
						8.6,
						1.5
					],
					[
						14,
						6.8,
						1.1
					],
					[
						24,
						13.4,
						1.2
					],
					[
						8.6,
						10.4,
						1
					]
				]) b.oval(x, y - open, r, r * .85, "#ffd3e0");
				b.poly([
					[26, 18.6],
					[3, 15.6 - open],
					[3.4, 19 + open]
				], "#4a0f24");
				b.oval(11, 18.8 + open * .5, 5, .9, "#ff5a7a");
				for (let k = 0; k < 6; k++) {
					const a = 3.4 + k * 3.4;
					b.poly([
						[a, 15 - open + k * .35],
						[a + 2.2, 15.3 - open + k * .35],
						[a + 1, 18.4 - open + k * .35]
					], "#fff");
					b.poly([
						[a + .6, 20 + open - k * .1],
						[a + 2.8, 20 + open - k * .1],
						[a + 1.8, 16.9 + open]
					], "#fff");
				}
				b.eye(16.4, 11.4 - open, 1.7, "#ffe680");
				b.line([13.6, 9.6 - open], [18.4, 8.6 - open], .8, INKLINE);
			},
			(b, f) => {
				b.line([34, 39], [32.4, 5], 2.2, INKLINE);
				b.line([34, 39], [32.4, 5], 1.4, "#75502c");
				b.shape([
					[29.4, 4],
					[35.6, 3.6],
					[36, 9],
					[32.6, 12.6],
					[29.6, 9.4]
				], "#9aa6bd");
				b.line([30.6, 5], [31, 9], .6, "#e8eefc");
				b.shape([
					[20, 6 + f],
					[28, 12 + f],
					[31, 24],
					[34, 39],
					[29, 37],
					[26, 40.4],
					[21, 37.4],
					[17, 40.4],
					[13, 37.4],
					[8, 39.6],
					[10, 25],
					[12, 13 + f]
				], "#3d4660");
				b.poly([
					[13.6, 14 + f],
					[20, 8 + f],
					[16, 22],
					[13, 36],
					[9.6, 37.6],
					[11.6, 25]
				], "#5a6686");
				for (const [p, q] of [
					[[21, 25], [20, 36]],
					[[26, 24], [28, 36]],
					[[16, 25], [14.6, 36]]
				]) b.line(p, q, .6, "#2a3048");
				b.shape([
					[19.4, 3 + f],
					[27, 8 + f],
					[28.6, 17 + f],
					[24, 23 + f],
					[14, 23 + f],
					[10.6, 16 + f],
					[13, 7 + f]
				], "#4c5675");
				b.poly([
					[19, 4 + f],
					[13.8, 7.6 + f],
					[11.6, 15.6 + f],
					[14, 12 + f],
					[19, 8 + f]
				], "#7482a6");
				b.oval(18.4, 15 + f, 6, 6.4, INKLINE);
				b.oval(18.4, 15.4 + f, 5, 5.4, "#141024");
				for (const a of [15.8, 20.6]) {
					b.oval(a, 15 + f, 1.4, 1.1, "#2f9a8a");
					b.oval(a, 15 + f, .9, .7, "#a8ffe8");
				}
				b.box(17, 23.4 + f, 5, 2.4, "#b8860f");
				b.box(18.4, 23.9 + f, 2, 1.4, "#ffe680");
				thick(b, [[27, 24], [33, 24]], () => 2.6, "#3d4660", "#5a6686");
				b.ball(33.4, 23.6, 1.7, 1.6, "#b9b2cc", "#ece8f4", "#fff");
				thick(b, [[12.6, 24], [6, 21]], () => 2.6, "#3d4660", "#5a6686");
				b.ball(5.4, 20.8, 1.7, 1.6, "#b9b2cc", "#ece8f4", "#fff");
				const s = f ? .8 : -.4;
				b.line([5.4, 22], [5.4 + s, 25], .5, "#c9a040");
				b.shape([
					[2.6 + s, 25],
					[8.4 + s, 25],
					[9 + s, 33],
					[2 + s, 33]
				], "#8f6212");
				b.box(3.4 + s, 26.4, 4.4, 5.2, "#a8ffe8");
				b.oval(5.6 + s, 29.4, 1.2, 1.8, "#fff");
				b.line([5.6 + s, 26.4], [5.6 + s, 31.6], .34, "#8f6212");
			},
			(b, f) => {
				const block = (x, y, w, h, c, l, d) => {
					b.shape([
						[x, y + 1],
						[x + 1, y],
						[x + w - 1, y],
						[x + w, y + 1],
						[x + w, y + h],
						[x, y + h]
					], c);
					b.box(x + .6, y + .4, w - 1.2, .8, l);
					b.box(x + w - 2.4, y + 1, 2.4, h - 1, d);
				};
				const j = f ? .6 : 0;
				block(9, 29, 23, 11, "#8a6238", "#c99a5e", "#6b4825");
				block(11, 17 - j * .5, 19, 11.4, "#3f8f86", "#7ad0c4", "#2a6a64");
				block(9.6, 5 - j, 22, 11.4, "#c2553a", "#f0906a", "#94392a");
				b.shape([
					[9.6, 10 - j],
					[1, 4 - j - f],
					[2, 9 - j],
					[.6, 11 - j],
					[3.4, 13 - j],
					[9.6, 14.6 - j]
				], "#f2bb35");
				b.shape([
					[31.6, 10 - j],
					[41, 4 - j - f],
					[40, 9 - j],
					[41.4, 11 - j],
					[38, 13 - j],
					[31.6, 14.6 - j]
				], "#d99a28");
				for (const [p, q] of [
					[[9, 12], [2.6, 6.4]],
					[[9, 13.4], [3.4, 11.4]],
					[[32, 12], [39.4, 6.4]],
					[[32, 13.4], [38, 11.4]]
				]) b.line([p[0], p[1] - j], [q[0], q[1] - j], .5, "#8f6212");
				b.shape([
					[14, 5 - j],
					[16, .6 - j],
					[19, 3.4 - j],
					[20.6, -.4 - j],
					[22.4, 3.4 - j],
					[25.4, .6 - j],
					[27, 5 - j]
				], "#3f8f86");
				for (const a of [15, 25]) {
					b.box(a - 2.2, 7.4 - j, 4.4, 3.4, INKLINE);
					b.box(a - 1.6, 8 - j, 3.2, 2.2, "#fff3a0");
					b.box(a - 1.2, 8.4 - j, 1.2, 1.6, "#c2553a");
				}
				b.shape([
					[18.4, 9 - j],
					[21.6, 9 - j],
					[20, 13 - j]
				], "#f2bb35");
				b.box(14, 13.4 - j, 12, 1.6, INKLINE);
				for (const a of [
					15,
					18,
					21,
					24
				]) b.box(a, 13.4 - j, 1.2, 1, "#fff");
				for (const a of [16, 25]) {
					b.oval(a, 21 - j * .5, 2.2, 1.9, INKLINE);
					b.oval(a, 21 - j * .5, 1.5, 1.2, "#7ff0d0");
				}
				b.oval(20.4, 25 - j * .5, 3, 1.8, INKLINE);
				b.oval(20.4, 25.4 - j * .5, 1.8, .8, "#e0675f");
				for (const a of [14.4, 25.4]) {
					b.line([a - 2, 32], [a + 2, 33.2], 1, INKLINE);
					b.box(a - 1.4, 33.2, 2.8, 1.8, "#ffd36b");
					b.box(a - .8, 33.4, 1, 1.4, INKLINE);
				}
				b.box(14, 36.4, 13, 2, INKLINE);
				for (let a = 14.6; a < 26; a += 2.2) b.box(a, 36.4, 1.3, .9, "#fff");
				b.grain(9, 5, 23, 35, 90, "rgba(0,0,0,.25)");
				for (const [x, y] of [
					[12.6, 26],
					[28, 18.6],
					[30, 38],
					[11, 30.6]
				]) {
					b.box(x, y, 1.6, .5, "#a8ffe8");
					b.box(x + .6, y - 1, .5, 2.4, "#a8ffe8");
				}
			},
			(b, f) => {
				const seg = (cx, cy, rx, ry) => {
					b.ball(cx, cy, rx, ry, "#2a6aa0", "#4fa6da", "#a9e4ff");
					b.oval(cx, cy + ry * .55, rx * .8, ry * .3, "#d9f5ff");
				};
				b.shape([
					[36, 34],
					[40, 26 + f],
					[43, 28 + f],
					[41, 36],
					[36, 39]
				], "#4fa6da");
				b.poly([
					[39.6, 27 + f],
					[42, 21 + f],
					[44, 28 + f]
				], "#e6fbff");
				seg(23, 35, 17.5, 5);
				seg(25, 28.6, 13, 4.6);
				seg(27, 22.6, 9.4, 4.4);
				for (const [a, c] of [
					[14, 30],
					[21, 24.6],
					[36, 30.4],
					[37, 23]
				]) b.shape([
					[a - 1.6, c + 1],
					[a + .4, c - 4],
					[a + 2, c + 1]
				], "#e6fbff");
				thick(b, [
					[29, 22],
					[30, 15 + f],
					[24, 10 + f],
					[17, 11 + f]
				], (t) => 7.4 - t * 1, "#2a6aa0", "#4fa6da");
				for (const [a, c, h] of [
					[
						33,
						14,
						-1
					],
					[
						30,
						8.6,
						0
					],
					[
						25,
						5.4,
						0
					]
				]) b.shape([
					[a - 1.8, c + 1.4 + f],
					[a + 2.4 + h, c - 4 + f],
					[a + 2, c + 2 + f]
				], "#e6fbff");
				b.shape([
					[20, 5.4 + f],
					[26, -.4 + f],
					[23.4, 7 + f]
				], "#e6fbff");
				b.shape([
					[17, 5 + f],
					[20.4, -.6 + f],
					[20.6, 6 + f]
				], "#c0ecff");
				b.shape([
					[21, 5.6 + f],
					[12, 6 + f],
					[3, 11 + f],
					[2.4, 14 + f],
					[12, 15 + f],
					[22, 15.6 + f]
				], "#4fa6da");
				b.poly([
					[20, 6.6 + f],
					[12.4, 7 + f],
					[4.4, 11 + f],
					[12, 10 + f]
				], "#a9e4ff");
				b.shape([
					[21, 16 + f],
					[12, 15.6 + f],
					[5, 17.4 + f * 2],
					[6.4, 20 + f * 2],
					[16, 20.4 + f]
				], "#2a6aa0");
				for (const a of [
					4,
					7,
					10,
					13
				]) b.poly([
					[a, 13.8 + f],
					[a + 1.8, 14 + f],
					[a + .8, 17.4 + f]
				], "#fff");
				for (const a of [7, 10.4]) b.poly([
					[a, 17.6 + f * 1.6],
					[a + 1.6, 17.4 + f * 1.6],
					[a + .8, 15.4 + f * 1.6]
				], "#fff");
				b.eye(14.4, 10 + f, 1.8, "#ffe680");
				b.line([11, 8.4 + f], [17.6, 7.4 + f], .9, "#1c4a78");
				b.box(4.4, 11.6 + f, 1.1, .8, INKLINE);
				for (const [x, y] of [
					[-1, 20],
					[1.4, 24],
					[-1.6, 27]
				]) {
					b.line([x - 1, y + f], [x + 1, y + f], .4, "#d9f5ff");
					b.line([x, y - 1 + f], [x, y + 1 + f], .4, "#d9f5ff");
				}
				b.grain(8, 18, 28, 22, 60, "#3a88bd");
			},
			(b, f) => {
				const y = 14 + f * 1.5;
				for (const [a, l, s] of [
					[
						8,
						34,
						1
					],
					[
						13,
						39,
						-1
					],
					[
						18.4,
						41,
						1
					],
					[
						23.6,
						38,
						-1
					],
					[
						28.4,
						41,
						1
					],
					[
						33,
						34,
						-1
					]
				]) {
					const pts = [];
					for (let k = 0; k <= 9; k++) pts.push([a + Math.sin(k * .8 + f * 1.6) * 1.7 * s, y + 7 + (l - y - 7) * k / 9]);
					thick(b, pts, (t) => 1.9 - t * 1.2, "#4a3fb0", "#9a8cff");
					b.oval(pts[9][0], pts[9][1], .9, .9, "#7ff0ff");
				}
				b.ball(20.5, y, 17, 12.5, "#2c2468", "#4a3fb0", "#8a7cf0");
				b.oval(20.5, y + 1.6, 11.6, 7.6, "#6a5ce0");
				b.oval(20.5, y + 2, 7.4, 5, "#a89cff");
				for (let k = 0; k < 7; k++) b.oval(5.6 + k * 5, y + 9.4, 2.9, 2.2, INKLINE);
				for (let k = 0; k < 7; k++) b.oval(5.6 + k * 5, y + 9, 2.4, 1.8, k % 2 ? "#7ff0ff" : "#8a7cf0");
				for (const [x, c, r] of [
					[
						9,
						-5,
						.6
					],
					[
						14,
						-8.4,
						.9
					],
					[
						27,
						-7.6,
						.6
					],
					[
						32,
						-3,
						.8
					],
					[
						23,
						-9.6,
						.5
					],
					[
						11,
						2,
						.5
					],
					[
						30,
						3,
						.5
					]
				]) b.oval(x, y + c, r, r, "#fff");
				for (const a of [16, 25]) {
					b.oval(a, y + 2, 2, 2.6, INKLINE);
					b.box(a - 1, y + .4, 1, 1.2, "#fff");
				}
				b.oval(20.4, y + 5.4, 1.4, 1, INKLINE);
				b.line([7.4, y - 4], [11, y - 8.4], .9, "#c8c0ff");
			},
			(b, f) => {
				const dark = "#231f3c", mid = "#3d3766", light = "#6b62a4";
				thick(b, [
					[33, 24],
					[39, 21 - f],
					[41, 14 - f],
					[37.4, 9 - f]
				], (t) => 2.6 - t, dark, mid);
				for (const [a, c, o] of [[
					29.6,
					33,
					1
				], [
					14.6,
					33,
					-1
				]]) thick(b, [
					[a, 26],
					[a + o + (f ? 1.4 : -1), c],
					[a + o * .5, 39]
				], (t) => 4 - t * 1.6, "#1a172e", "#2c274a");
				b.ball(24, 24, 12.6, 7.4, dark, mid, light);
				for (const [a, o] of [[33, 1], [19, -1]]) {
					thick(b, [
						[a, 26],
						[a + (f ? -1.6 : 1) + o, 33],
						[a - .6, 39]
					], (t) => 4.6 - t * 1.8, dark, mid);
					b.ball(a - 1.6, 39, 2.8, 1.4, dark, mid, light);
					for (const k of [
						-3.4,
						-2,
						-.6
					]) b.poly([
						[a + k - .5, 39.4],
						[a + k + .6, 39.4],
						[a + k - .6, 41]
					], "#f3e4c4");
				}
				for (const [a, c] of [
					[17, 18],
					[21, 16.4],
					[25.4, 16],
					[30, 17.4]
				]) b.shape([
					[a - 1.6, c + 2],
					[a + 2.4, c - 3.4],
					[a + 2, c + 2]
				], light);
				const y = 17 + f;
				for (const [a, c] of [[9.4, y - 6], [15, y - 6]]) {
					b.shape([
						[a - 2.4, c + 2],
						[a + .6, c - 6],
						[a + 2.6, c + 2]
					], mid);
					b.poly([
						[a - 1, c + 1.4],
						[a + .6, c - 3.6],
						[a + 1.4, c + 1.4]
					], "#c0567a");
				}
				b.ball(12, y, 8, 7, dark, mid, light);
				b.ball(6.2, y + 3.4, 5, 3.4, dark, mid, light);
				b.oval(2.4, y + 1.6, 1.4, 1, INKLINE);
				b.shape([
					[1.6, y + 5],
					[11, y + 4.6],
					[9.6, y + 7.8],
					[3.4, y + 7.4]
				], "#5a1430");
				for (const a of [
					2.4,
					5,
					7.6
				]) b.poly([
					[a, y + 4.8],
					[a + 1.6, y + 4.8],
					[a + .7, y + 7]
				], "#fff");
				for (const a of [7.6, 13.6]) {
					b.poly([
						[a - 2, y - 2.4],
						[a + 1.8, y - .6],
						[a + 1, y + .8],
						[a - 1.6, y - .2]
					], "#b8ff5a");
					b.box(a - .5, y - 1.6, .7, 1.8, INKLINE);
				}
				b.grain(12, 17, 24, 14, 40, light);
			},
			(b, f) => {
				for (const d of [-1, 1]) {
					b.ball(20 + d * 13, 34, 6, 5, "#4a6a1c", "#7a9c2e", "#b4d25a");
					b.ball(20 + d * 14, 38.6, 5.4, 1.7, "#4a6a1c", "#7a9c2e", "#b4d25a");
				}
				b.ball(20, 28 + f * .6, 16, 11.4, "#4a6a1c", "#7a9c2e", "#b4d25a");
				b.oval(19, 33 + f * .4, 11, 5.6 + f * .6, "#d9dc8a");
				for (const c of [
					31,
					33.4,
					35.8
				]) b.line([11, c], [27, c], .4, "#b0b45c");
				for (const d of [-1, 1]) {
					b.ball(20 + d * 9, 16 + f, 5, 5, "#4a6a1c", "#7a9c2e", "#b4d25a");
					b.oval(20 + d * 9, 15.6 + f, 3.6, 3.4, INKLINE);
					b.oval(20 + d * 9, 15.6 + f, 3, 2.8, "#ffb02e");
					b.oval(20 + d * 9 - .4, 15.6 + f, 2, .8, INKLINE);
					b.box(20 + d * 9 - 2, 13.8 + f, .9, .9, "#fff");
				}
				b.poly([
					[6, 23 + f],
					[20, 25.4 + f],
					[34, 23 + f],
					[31, 27.6 + f],
					[20, 29.6 + f],
					[9, 27.6 + f]
				], "#3a1a2c");
				b.line([5, 22.6 + f], [20, 25 + f], .8, INKLINE);
				b.line([20, 25 + f], [35, 22.6 + f], .8, INKLINE);
				b.shape([
					[14, 26.4 + f],
					[19, 26.6 + f],
					[17, 34 + f * 2],
					[13.4, 37 + f * 2],
					[11.6, 34.6 + f * 2]
				], "#ff7a9c");
				for (const [x, y, r] of [
					[
						29,
						26,
						1.7
					],
					[
						32.6,
						30,
						1.3
					],
					[
						8.4,
						29.4,
						1.4
					],
					[
						26,
						21.4,
						1.1
					],
					[
						13,
						21,
						1.2
					]
				]) {
					b.oval(x, y + f * .6, r + .4, r + .4, "#4a6a1c");
					b.oval(x - .2, y - .2 + f * .6, r, r, "#c46ad0");
					b.box(x - .8, y - .9 + f * .6, .6, .6, "#ffd9ff");
				}
				b.shape([
					[14.4, 14 + f],
					[13, 4 + f],
					[16.8, 8.4 + f],
					[20, 2 + f],
					[23.2, 8.4 + f],
					[27, 4 + f],
					[25.6, 14 + f]
				], "#f2bb35");
				b.box(14.4, 11.8 + f, 11.2, .6, "#8f6212");
				b.line([15, 7.6 + f], [15.6, 11 + f], .6, "#ffe680");
				b.ball(20, 9.6 + f, 1.4, 1.6, "#7a2f8a", "#c46ad0", "#ffd9ff");
				for (const [a, c] of [
					[13, 3.8],
					[20, 1.8],
					[27, 3.8]
				]) b.oval(a, c + f, 1, 1, "#fff3c4");
				for (const [x, y] of [
					[2, 14],
					[38.6, 17],
					[36.4, 9]
				]) {
					b.oval(x, y - f * 2, 1, 1, "#c8e86a");
					b.box(x - .4, y - .5 - f * 2, .4, .4, "#fff");
				}
			},
			(b, f) => {
				const bone = "#ece8f4", shade = "#b9b2cc", y = f;
				b.shape([
					[14, 18 + y],
					[27, 18 + y],
					[32, 28],
					[35, 40],
					[30, 38],
					[27, 40.6],
					[22, 38.4],
					[17, 40.6],
					[13, 38.4],
					[7, 40],
					[9, 28]
				], "#5a2338");
				b.poly([
					[16, 19 + y],
					[20, 19 + y],
					[18, 38],
					[12.4, 37.6],
					[10, 38.4],
					[11, 28]
				], "#84354f");
				b.poly([
					[19, 20 + y],
					[22.6, 20 + y],
					[24, 38.6],
					[20.4, 38.6]
				], "#2a1428");
				for (const c of [
					24,
					27,
					30
				]) b.line([18.4, c], [23.6, c], .7, bone);
				b.box(20.4, 22, 1, 10, shade);
				for (const a of [12, 29]) b.line([a, 38], [a + (a > 20 ? -1.4 : 1.4), 26], .5, "#3d1626");
				b.line([35.4, 40], [34, 7], 2.2, INKLINE);
				b.line([35.4, 40], [34, 7], 1.3, "#4a3f52");
				for (const c of [
					15,
					27,
					34
				]) b.line([33.6, c], [35.6, c + .6], .5, "#ffb02e");
				b.shape([
					[34, 9],
					[30.4, 5],
					[31.4, .6],
					[32.6, 4],
					[34, 0],
					[35.4, 4],
					[36.8, .6],
					[38, 5]
				], "#8693ad");
				b.oval(34.1, 4.6 - f, 2.6, 3.2, "#ff7a2a");
				b.oval(34.1, 5.2 - f, 1.6, 2, "#ffd36b");
				b.oval(34.1, 5.8 - f, .8, 1, "#fff");
				thick(b, [
					[27, 21 + y],
					[31, 25],
					[34.4, 21]
				], (t) => 4 - t * 1.8, "#5a2338", "#84354f");
				b.ball(34.6, 20.4, 1.6, 1.5, shade, bone, "#fff");
				thick(b, [
					[14, 21 + y],
					[8.6, 24],
					[4, 20 + y]
				], (t) => 4 - t * 1.8, "#5a2338", "#84354f");
				for (const [a, c] of [
					[1.4, 16.4],
					[3.6, 15.4],
					[5.8, 16.4]
				]) b.line([3.8, 19.6 + y], [a, c + y], .7, bone);
				b.oval(3.4, 11 + y, 2.4, 2.8, "#ff7a2a");
				b.oval(3.4, 11.6 + y, 1.5, 1.8, "#ffd36b");
				b.poly([
					[2.2, 9 + y],
					[3.8, 5.4 + y],
					[4.6, 9.4 + y]
				], "#ff7a2a");
				b.shape([
					[10.6, 17 + y],
					[9.6, 8 + y],
					[14, 3 + y],
					[21, 1.6 + y],
					[28, 4 + y],
					[31, 10 + y],
					[30, 18 + y],
					[26, 21 + y],
					[15, 21 + y]
				], "#6e2b44");
				b.poly([
					[11.6, 15 + y],
					[10.8, 8.4 + y],
					[14.6, 4 + y],
					[20, 2.8 + y],
					[14, 9 + y]
				], "#a04a66");
				b.ball(20, 12.4 + y, 7.4, 7, shade, bone, "#fff");
				b.box(16, 17 + y, 8, 4, bone);
				b.box(16, 18.6 + y, 8, .5, INKLINE);
				for (let a = 17.2; a < 23.6; a += 1.6) b.box(a, 17.8 + y, .4, 2.4, INKLINE);
				for (const a of [16.8, 22.8]) {
					b.oval(a, 12.4 + y, 2.2, 2.4, INKLINE);
					b.oval(a, 12.8 + y, 1.1, 1.2, "#ff7a2a");
					b.box(a - .4, 12.2 + y, .7, .7, "#ffe680");
				}
				b.poly([
					[19.8, 14.6 + y],
					[21, 17 + y],
					[18.6, 17 + y]
				], INKLINE);
				b.box(14, 6.4 + y, 12, 1.6, "#b8860f");
				b.poly([
					[18.4, 7 + y],
					[20, 3.6 + y],
					[21.6, 7 + y]
				], "#ffd36b");
				for (const [x, c] of [
					[8, 5],
					[27, 1],
					[39.6, 12],
					[1, 27]
				]) b.box(x, c + f * 1.4, .8, .8, "#ffb02e");
			},
			(b, f) => {
				const dark = "#1d1a2c", mid = "#35304c", light = "#5e5880", hot = "#ff7a2a", lit = "#ffd36b";
				const slab = (p, c = mid) => {
					b.shape(p, c);
					b.line([p[0][0] + .5, p[0][1] + .6], [p[1][0] - .5, p[1][1] + .6], .7, light);
				};
				const crack = (...p) => {
					for (let i = 0; i + 1 < p.length; i++) {
						b.line(p[i], p[i + 1], 1, hot);
						b.line(p[i], p[i + 1], .45, lit);
					}
				};
				for (const a of [10, 23]) {
					slab([
						[a, 30],
						[a + 8, 30],
						[a + 9, 39],
						[a - 1.4, 39]
					], dark);
					crack([a + 4, 31], [a + 3, 34], [a + 5, 37.6]);
				}
				slab([
					[8, 15 + f],
					[32, 15 + f],
					[30, 26],
					[26, 32.4],
					[14, 32.4],
					[10, 26]
				]);
				crack([20, 17 + f], [18.4, 21 + f], [21.6, 24 + f], [19.6, 28], [20.6, 31.6]);
				crack([18.4, 21 + f], [13, 23 + f], [11.6, 26]);
				crack([21.6, 24 + f], [27, 22 + f], [29, 19 + f]);
				for (const d of [-1, 1]) {
					const X = (n) => 20 + d * n, y = d < 0 ? f * 1.4 : (1 - f) * 1.4;
					slab(d < 0 ? [
						[X(18.6), 15 + y],
						[X(10), 13 + y],
						[X(9.6), 23 + y],
						[X(18), 24 + y]
					] : [
						[X(10), 13 + y],
						[X(18.6), 15 + y],
						[X(18), 24 + y],
						[X(9.6), 23 + y]
					]);
					slab(d < 0 ? [
						[X(19.6), 25 + y],
						[X(11), 24.6 + y],
						[X(11.4), 34 + y],
						[X(20), 34.6 + y]
					] : [
						[X(11), 24.6 + y],
						[X(19.6), 25 + y],
						[X(20), 34.6 + y],
						[X(11.4), 34 + y]
					], dark);
					crack([X(16), 16 + y], [X(14), 20 + y], [X(15.6), 23 + y]);
					crack([X(15.6), 26 + y], [X(17), 29 + y], [X(14.6), 32 + y]);
					b.shape([
						[X(12), 13.6 + y],
						[X(15), 7 + y],
						[X(16.6), 14 + y]
					], light);
					b.shape([
						[X(5.6), 7 + f],
						[X(10.4), 7 + f],
						[X(13), 3 + f],
						[X(12.4), -1 + f],
						[X(15.6), 3.6 + f],
						[X(13.4), 9.4 + f],
						[X(6), 11.4 + f]
					], "#d8c8b0");
					b.line([X(10), 8 + f], [X(10.8), 10.6 + f], .5, "#9a8670");
					b.line([X(12.6), 6 + f], [X(14.4), 7.4 + f], .5, "#9a8670");
				}
				slab([
					[13.4, 5 + f],
					[26.6, 5 + f],
					[28, 12 + f],
					[24.6, 18.6 + f],
					[15.4, 18.6 + f],
					[12, 12 + f]
				]);
				for (const [a, d] of [[16.4, 1], [23.6, -1]]) {
					b.poly([
						[a - 2.4, 9.6 + f + (d < 0 ? 1.4 : 0)],
						[a + 2.4, 9.6 + f + (d > 0 ? 1.4 : 0)],
						[a + 1.4, 12.4 + f],
						[a - 1.4, 12.4 + f]
					], hot);
					b.box(a - .8, 10.6 + f, 1.6, 1.2, "#fff3a0");
				}
				b.poly([
					[15.4, 14.6 + f],
					[24.6, 14.6 + f],
					[23, 17.4 + f],
					[17, 17.4 + f]
				], hot);
				b.box(17, 15.4 + f, 6, 1, lit);
				for (const a of [
					16.4,
					19.2,
					22
				]) b.poly([
					[a, 14.4 + f],
					[a + 1.6, 14.4 + f],
					[a + .8, 16.8 + f]
				], INKLINE);
				b.grain(1, 6, 40, 34, 110, light);
				for (const [x, y] of [
					[4, 8],
					[35, 5],
					[38.6, 10],
					[20, 0]
				]) b.box(x, y - f * 2, .8, .8, lit);
			},
			(b, f) => {
				const dark = "#2a1440", mid = "#4a2470", light = "#8450b8", gold = "#ffcf5a";
				for (let k = 0; k < 16; k++) {
					const a = k / 16 * Math.PI * 2 + f * .1, r = k % 2 ? 18 : 16;
					b.poly([
						[22 + Math.cos(a - .14) * 13, 17.4 + Math.sin(a - .14) * 13],
						[22 + Math.cos(a) * r, 17.4 + Math.sin(a) * r],
						[22 + Math.cos(a + .14) * 13, 17.4 + Math.sin(a + .14) * 13]
					], k % 2 ? gold : "#ff8a3c");
				}
				b.oval(22, 17.4, 13.6, 13.6, gold);
				b.oval(22, 17.4, 12.2, 12.2, "#1a0c2a");
				for (const d of [-1, 1]) {
					const X = (n) => 23 + d * n, u = f * 1.6;
					b.shape([
						[X(6), 25],
						[X(11), 12 - u],
						[X(14), 15 - u],
						[X(18.6), 11 - u],
						[X(18), 19 - u * .5],
						[X(20), 24],
						[X(15), 25],
						[X(12), 30],
						[X(8), 29]
					], dark);
					for (const [a, c] of [
						[11, 13 - u],
						[18, 12.4 - u],
						[18.6, 23.4]
					]) b.line([X(7), 26], [X(a), c], .7, light);
				}
				thick(b, [
					[31, 34],
					[37, 37],
					[41, 34],
					[42, 29]
				], (t) => 4 - t * 3, dark, mid);
				b.ball(23, 32, 11.6, 8.4, dark, mid, light);
				b.oval(21, 34, 6.6, 5.6, gold);
				for (const c of [
					30.6,
					32.8,
					35,
					37.2
				]) b.line([15, c], [27, c], .4, "#c98a2a");
				for (const a of [14, 30]) {
					b.ball(a, 37.6, 4.6, 2.8, dark, mid, light);
					for (const k of [
						-3,
						-1,
						1
					]) b.poly([
						[a + k - .7, 39],
						[a + k + .7, 39],
						[a + k - .5, 41]
					], "#fff");
				}
				const head = (x, y, s) => {
					const at = ([a, c]) => [x + a * s, y + c * s], p = (...l) => l.map(at);
					b.shape(p([3, -3.4], [8, -7.4], [6, -1]), "#fff3dc");
					b.shape(p([.6, -4], [3.6, -8.4], [4, -2.6]), "#d9c7a4");
					b.shape(p([5.4, -2.6], [0, -4], [-5, -1.6], [-9.4, 0], [-9.6, 2], [-3, 3], [4, 4.4]), mid);
					b.poly(p([4.4, -2.2], [0, -3.4], [-5, -1], [-8.4, .4], [-1, -.6]), light);
					b.shape(p([3.6, 4.4], [-3, 3.6], [-7.4, 4.6 + f], [-6.4, 6.4 + f], [1, 7]), dark);
					for (const a of [
						-8,
						-5.4,
						-2.8
					]) b.poly(p([a, 2], [a + 1.6, 2.2], [a + .8, 4.8]), "#fff");
					const [ex, ey] = at([-.4, -.8]);
					b.oval(ex, ey, 1.7 * s, 1.4 * s, INKLINE);
					b.oval(ex, ey, 1.2 * s, 1 * s, "#ff5a4a");
					b.box(ex - .5, ey - .6, .7, .7, "#ffe680");
				};
				thick(b, [
					[27, 27],
					[33, 20],
					[31, 12 + f]
				], () => 4.4, dark, mid);
				head(30, 10 + f, .8);
				thick(b, [
					[18, 28],
					[11, 26],
					[9.6, 23 - f]
				], () => 4.4, dark, mid);
				head(9.4, 21.6 - f, .84);
				thick(b, [
					[22, 27],
					[23, 18],
					[18, 11]
				], () => 5.2, dark, mid);
				for (const [a, c] of [[25.6, 21], [25, 15]]) b.shape([
					[a - 1, c + 1.4],
					[a + 2.8, c - 1.4],
					[a, c - 2]
				], gold);
				head(16.6, 7.6, 1);
				b.grain(12, 24, 22, 14, 40, light);
			}
		]
	];
	const cache = /* @__PURE__ */ new Map();
	/** One frame of a monster at `s` pixels a cell, with a two pixel dark line round it. Draw it at its own size. */
	function monster(kind, f, s) {
		const key = `${kind}-${f}-${s}`, old = cache.get(key);
		if (old) return old;
		const c = document.createElement("canvas"), w = 48 * s, h = 43 * s;
		c.width = w;
		c.height = h;
		const x = c.getContext("2d", { willReadFrequently: true });
		x.translate(3 * s, s);
		DRAW[kind](brush(x, s), f);
		x.resetTransform();
		outline(x, w, h);
		cache.set(key, c);
		return c;
	}
	// src/ghosts/hunt/rules.ts
	const LADDER = [
		["Dust Slime", 8],
		["Gloom Bat", 8],
		["Sporecap", 9],
		["Bone Rattler", 10],
		["Moss Golem", 10],
		["Cinder Drake", 11],
		["Crystal Crab", 11],
		["Dusk Eye", 12],
		["Thorn Snapper", 12],
		["Grave Warden", 13],
		["Rune Totem", 13],
		["Frost Wyrm", 14],
		["Void Jelly", 14],
		["Night Stalker", 15],
		["Plague Crown", 16],
		["Ashen Lich", 16],
		["Obsidian Titan", 17],
		["Eclipse Dragon", 17]
	];
	LADDER.length;
	/** How far the colours turn each time the monsters come again, so that a second Dust Slime is another one. */
	const HUE = 75;
	/**
	* Monster m, counted from 0. After the last they come again, harder. Every sixth is a boss. Health climbs
	* steeply over the first round and gently after it, so that forging and levels can keep up for good.
	*/
	function foeAt(m) {
		const art = m % LADDER.length, [name, ac] = LADDER[art], round = Math.floor(m / LADDER.length), boss = m % 6 === 5;
		const steep = Math.min(m, LADDER.length), hp = Math.round(25 * 1.42 ** steep * 1.15 ** (m - steep) * (boss ? 1.5 : 1));
		return {
			name: name + (round ? ` +${round}` : ""),
			art,
			hue: round * HUE % 360,
			boss,
			ac: Math.min(18, ac + 2 * round),
			hp
		};
	}
	// src/ghosts/hunt/slam.ts
	/**
	* How the monster strikes back, the same way for every one of them for now: it crouches, leaps, and comes down so hard
	* that a wave runs through the ground and lifts every ghost it passes. Also the stone of a ghost that is down.
	*/
	/** Seconds: the leap, the landing, how long the wave runs, and the end. */
	const LEAP = .55;
	const SLAM = .95;
	const WAVE = .7;
	const SLAMMED = 2;
	/** The monster's width, height and lift while it strikes. */
	function slam(t, tall) {
		if (t < .55) {
			const p = t / LEAP;
			return [
				1 + .14 * p,
				1 - .18 * p,
				0
			];
		}
		if (t < .95) {
			const p = (t - LEAP) / .3999999999999999;
			return [
				.94,
				1.08,
				-Math.sin(p * Math.PI) * tall * .45
			];
		}
		const p = Math.min(1, (t - SLAM) / .4);
		return [
			1 + .22 * (1 - p),
			1 - .26 * (1 - p),
			0
		];
	}
	/** When the wave, from the monster at `from`, reaches a ghost at x. */
	const reaches = (x, from) => SLAM + WAVE * Math.max(0, Math.min(1, (from - x) / from));
	/** How high a ghost is thrown that was reached `t` seconds ago. */
	const thrown = (t) => t < 0 || t > .45 ? 0 : Math.sin(t / .45 * Math.PI) * 22;
	/** The wave in the ground: clods that fly up where it runs, from the monster to the left edge. */
	function drawWave(g, t, from, feet, top, low, clod, small) {
		const rect = (x, y, w, h, c) => {
			g.fillStyle = c;
			g.fillRect(Math.round(x), Math.round(y), w, h);
		}, size = small ? 3 : 5;
		if (t < .95) {
			const p = t < .55 ? 1 : 1.6;
			for (let k = 0; k < 10; k++) rect(from - 50 + k * 11, feet + 4 + k % 2 * 3, 5 * p, 2, "rgba(255,90,74,.55)");
			return;
		}
		const p = (t - SLAM) / WAVE, x = from * (1 - p);
		if (p <= 1.25) for (let row = 0; row < 3; row++) for (let k = 0; k < 9; k++) {
			const late = k / 9, h = Math.sin(Math.min(1, late + .12) * Math.PI) * (small ? 16 : 30) * (1 - row * .12), y = top + (low - top) * row / 2 + 6;
			const a = x + k * (small ? 6 : 9) + row * 7;
			if (a > from + 30 || a < -20) continue;
			rect(a - 1, y - h - 1, size + 2, size + h * .5 + 2, INKLINE);
			rect(a, y - h, size, size + h * .5, k % 3 ? clod : "#fff3dc");
		}
		if (t < 1.4) {
			const q = (t - SLAM) / .45;
			g.globalAlpha = 1 - q;
			for (let k = 0; k < 22; k++) {
				const a = k * Math.PI / 11;
				rect(from + Math.cos(a) * (30 + q * 70), feet - 4 + Math.sin(a) * (7 + q * 14), size, size - 1, "#fff3dc");
			}
			g.globalAlpha = 1;
		}
	}
	// docs/mockups/idle-class-src.ts
	/** The art of the class mockup: three outfits, nine weapons, and how each one attacks. Built into idle-class-art.js. */
	const S = 3;
	const OX = 12;
	const OY = 14;
	/** Where the feet and the middle of a ghost are on its picture, in pixels. */
	const FOOT = 41.4 * S;
	const MID = 93;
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
	const hood = (b) => {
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
		], "#3f8a4c");
		b.poly([
			[22, 10.4],
			[24, 11],
			[26.4, 14.6],
			[26.6, 19.4],
			[24.6, 17.2],
			[23, 16]
		], "#2c6638");
		b.line([13.6, 13.4], [17, 11], .7, "#74c47c");
		b.line([13.4, 17], [16, 15.4], .34, "#d6e7a0");
		b.line([16, 15.4], [22, 15.4], .34, "#d6e7a0");
		b.line([22, 15.4], [24.6, 17], .34, "#d6e7a0");
		b.shape([
			[13.4, 12.6],
			[8.6, 7.6],
			[6.4, 3.6],
			[10.4, 5.2],
			[14.6, 11]
		], "#e0473f");
		b.line([8, 5], [13.4, 11.6], .34, "#ffd3cc");
	};
	const tunic = (b) => {
		b.layer("destination-over", () => {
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
				], "#ffd36b");
			}
			b.shape([
				[6.6, 14.6],
				[11, 12.8],
				[15, 23],
				[11, 25]
			], "#8a5a30");
			b.poly([
				[13, 20.4],
				[26, 20.4],
				[28.6, 25],
				[30, 30.4],
				[25, 29],
				[19, 30.6],
				[13, 29],
				[8, 30.4],
				[9.4, 25]
			], "#2c6638");
		});
		cover(b, "#5f9a4e", "#437a3a", () => {
			b.box(10, 25.8, 18, 1, "#6b4425");
			b.box(17.8, 25.4, 2.4, 1.8, "#ffd36b");
			b.line([12.4, 22.6], [22.4, 28], .8, "#8a5a30");
			b.grain(12, 23, 14, 5, 18, "#a5cf7c");
		});
	};
	const robe = (b) => {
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
		], "#43329f"));
		cover(b, "#5b47c8", "#43329f", () => {
			b.box(18.2, 24.6, 1.6, 4, "#ffd36b");
			for (const [a, c] of [
				[13.4, 25.6],
				[16, 27],
				[22, 26.6],
				[24.6, 24.8]
			]) b.box(a, c, .6, .6, "#fff3a0");
		});
		for (const d of [-1, 1]) b.shape([
			[19 + d * 1.2, 24.4],
			[19 + d * 7, 21],
			[19 + d * 8.6, 23.4],
			[19 + d * 5, 25]
		], "#7a68e6");
		b.ball(19, 24.6, 1.1, 1.1, "#2a6f99", "#55b4dd", "#d5f4ff");
	};
	const OUTFITS = {
		fighter: {
			name: "Fighter",
			hat: "Ironhorn Helm",
			armor: "Bastion Plate",
			draw: (b) => ARMOR[3].draw(b),
			cap: (b) => HATS[2].draw(b)
		},
		ranger: {
			name: "Ranger",
			hat: "Greenwood Hood",
			armor: "Trailworn Leather",
			draw: tunic,
			cap: hood
		},
		mage: {
			name: "Mage",
			hat: "Starweaver Hat",
			armor: "Astral Robe",
			draw: robe,
			cap: (b) => HATS[3].draw(b)
		}
	};
	const HAND = [28.6, 24.6];
	const turned = (r) => ([a, c]) => {
		const x = a - HAND[0], y = c - HAND[1];
		return [HAND[0] + x * Math.cos(r) - y * Math.sin(r), HAND[1] + x * Math.sin(r) + y * Math.cos(r)];
	};
	const still = () => ({
		far: 0,
		up: 0,
		turn: 0
	});
	const dot = (g, x, y, s, c) => {
		g.fillStyle = c;
		g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
	};
	const burst = (g, [x, y], t, cs, n = 14, far = 46) => {
		if (t < 0 || t > .4) return;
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
	const shaft = (g, [x, y], a, long, c, feather) => {
		for (let k = 0; k < long; k += 2) dot(g, x - Math.cos(a) * k, y - Math.sin(a) * k, 3, k < 5 ? "#e8eefc" : k > long - 8 ? feather : c);
	};
	/** An arrow from the bow to the monster, for `time` seconds. */
	const fly = (g, t, time, from, to, rise, long, trail) => {
		if (t < 0 || t > time) return;
		const at = (q) => [from[0] + (to[0] - from[0]) * q, from[1] + (to[1] - from[1]) * q - Math.sin(q * Math.PI) * rise], q = t / time, p = at(q), n = at(Math.min(1, q + .03));
		if (trail) for (let k = 1; k < 16; k++) {
			const b = at(Math.max(0, q - k * .025));
			g.globalAlpha = 1 - k / 16;
			dot(g, b[0], b[1], 4, trail);
		}
		g.globalAlpha = 1;
		shaft(g, p, Math.atan2(n[1] - p[1], n[0] - p[0] || 1), long, "#8a5a30", "#e0473f");
	};
	const bow = (b, r, pull, thick, wood, light) => {
		const X = 30, Y = 21.5, pts = [];
		for (let k = 0; k <= 12; k++) {
			const a = -1.25 + k / 12 * 2.5;
			pts.push([X - r * .55 + Math.cos(a) * r * .85 - pull * .12 * Math.abs(a), Y + Math.sin(a) * r]);
		}
		for (const [w, c] of [[thick + 1, INKLINE], [thick, wood]]) pts.slice(1).forEach((p, i) => b.line(pts[i], p, w, c));
		pts.slice(1).forEach((p, i) => b.line([pts[i][0] - .3, pts[i][1]], [p[0] - .3, p[1]], .34, light));
		const hold = [pts[0][0] - pull, Y];
		b.line(pts[0], hold, .4, "#fff3dc");
		b.line(hold, pts.at(-1), .4, "#fff3dc");
		if (pull > .4) {
			b.line(hold, [X + r * .45, Y], .8, "#8a5a30");
			b.poly([
				[X + r * .45, 20.6],
				[X + r * .45 + 2, Y],
				[X + r * .45, 22.4]
			], "#e8eefc");
			b.ball(hold[0], 21.9, 1.2, 1.2, "#c9ac7c", "#f3e4c4", "#fff");
		}
	};
	const haft = (b, from, to, c, light) => {
		b.line(from, to, 2.3, INKLINE);
		b.line(from, to, 1.5, c);
		b.line([from[0] - .4, from[1]], [to[0] - .4, to[1]], .34, light);
	};
	const WEAPONS = [
		{
			key: "sword",
			cls: "fighter",
			name: "Moonsteel Edge",
			kind: "Sword and shield",
			feel: "One sure cut: +1 to hit",
			time: 1.3,
			hits: [.5],
			pose: (t) => ({
				far: along(t, [.1, 0], [.42, 1], [.75, 1], [1.2, 0]),
				up: 0,
				turn: along(t, [0, 0], [.3, -1.1], [.42, -1.1], [.54, 1.5], [.8, 1.3], [1.1, 0])
			}),
			behind: (b) => {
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
				b.line([9, 19], [9, 28], .8, "#ffd36b");
				b.line([5.4, 22.6], [12.6, 22.6], .8, "#ffd36b");
				b.ball(9, 22.6, 1.3, 1.3, "#b8860f", "#ffd36b", "#fff");
			},
			draw: (b) => {
				b.shape([
					[27.6, 21.4],
					[27.6, 8.4],
					[29, 5.4],
					[30.4, 8.4],
					[30.4, 21.4]
				], "#cfd8ea");
				b.poly([
					[29, 6],
					[30.4, 8.4],
					[30.4, 21.4],
					[29, 21.4]
				], "#97a3bd");
				b.line([28.2, 9], [28.2, 20.6], .34, "#fff");
				b.line([25.4, 21.8], [32.6, 21.8], 2.2, INKLINE);
				b.line([25.4, 21.8], [32.6, 21.8], 1.4, "#f2bb35");
				b.line([29, 23], [29, 27], 2, INKLINE);
				b.line([29, 23], [29, 27], 1.3, "#6b4425");
				b.oval(29, 28, 1.3, 1.3, INKLINE);
				b.oval(29, 28, .9, .9, "#f2bb35");
			},
			fx: (g, t, _f, to) => {
				cut(g, [to[0] - 26, to[1]], t - .44, 48, -1.5, 1.2, "#bcd4ff");
				burst(g, to, t - .5, ["#fff", "#bcd4ff"], 10, 34);
			}
		},
		{
			key: "axe",
			cls: "fighter",
			name: "Stonesplitter",
			kind: "Great axe",
			feel: "Wild swings: 1 to 12 damage",
			time: 1.6,
			hits: [.72],
			pose: (t) => ({
				far: along(t, [.2, 0], [.7, 1], [1.05, 1], [1.5, 0]),
				up: t < .2 || t > .7 ? 0 : Math.sin((t - .2) / .5 * Math.PI) * 74,
				turn: along(t, [0, 0], [.22, -1.2], [.6, -1.5], [.72, 1.7], [1.1, 1.6], [1.45, 0])
			}),
			draw: (b) => {
				haft(b, [29, 30], [29, 5], "#75502c", "#b98f55");
				for (const c of [
					20,
					22,
					27
				]) b.line([28.2, c], [29.8, c + .5], .4, "#3a2616");
				for (const d of [-1, 1]) {
					const X = (n) => 29 + d * n;
					b.shape([
						[X(1), 7],
						[X(5), 4.4],
						[X(7.6), 7],
						[X(8.2), 10.6],
						[X(7), 14.4],
						[X(4.6), 16],
						[X(1), 12.8]
					], "#aebad0");
					b.poly([
						[X(5), 4.8],
						[X(7.6), 7],
						[X(8.2), 10.6],
						[X(7), 14.4],
						[X(4.8), 15.6],
						[X(6), 10.4]
					], "#eef3ff");
				}
				b.ball(29, 10, 1.6, 2, "#7d1f28", "#e0473f", "#ffb0a8");
			},
			fx: (g, t, _f, to) => {
				cut(g, [to[0] - 34, to[1] - 10], t - .62, 62, -2.2, .9, "#ffb07a");
				burst(g, to, t - .72, [
					"#fff",
					"#ffb07a",
					"#ff6a4a"
				], 18, 60);
				if (t > .72 && t < 1.1) for (let k = 0; k < 14; k++) dot(g, to[0] - 40 + k * 6, to[1] + 62 + k * 7 % 5 - k % 3 * 40 * Math.sin((t - .72) / .38 * Math.PI) * .4, 5, k % 2 ? "#a9825c" : "#6a4f38");
			}
		},
		{
			key: "hammer",
			cls: "fighter",
			name: "Stackbreaker",
			kind: "War hammer",
			feel: "Even blows: 2 to 12, mostly 7",
			time: 1.7,
			hits: [.95],
			pose: (t) => ({
				far: along(t, [.1, 0], [.8, 1], [1.2, 1], [1.6, 0]),
				up: t > .75 && t < .95 ? Math.sin((t - .75) / .2 * Math.PI) * 26 : 0,
				turn: t < .8 ? ease(t / .8) * Math.PI * 4 : along(t, [.8, -.6], [.95, 1.6], [1.25, 1.5], [1.6, 0])
			}),
			draw: (b) => {
				haft(b, [29, 30], [29, 9], "#75502c", "#b98f55");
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
			},
			fx: (g, t, _f, to) => {
				const q = (t - .95) / .5;
				if (q > 0 && q < 1) {
					g.globalAlpha = 1 - q;
					for (let k = 0; k < 28; k++) {
						const a = k * Math.PI / 14;
						dot(g, to[0] + Math.cos(a) * (16 + q * 70), to[1] + 64 + Math.sin(a) * (4 + q * 15), 5, k % 2 ? "#ffe9b8" : "#ffd36b");
					}
					g.globalAlpha = 1;
				}
				burst(g, to, t - .95, ["#ffd36b", "#fff"], 14, 50);
			}
		},
		{
			key: "short",
			cls: "ranger",
			name: "Quickthorn",
			kind: "Short bow",
			feel: "Two light arrows a turn",
			time: 1.3,
			hits: [.5, .82],
			pose: still,
			draw: (b, t) => bow(b, 6.4, t < .28 ? 3.4 * ease(t / .24) : t < .36 ? 0 : t < .6 ? 3.4 * ease((t - .36) / .2) : 0, 1.1, "#a9743a", "#e0b070"),
			fx: (g, t, from, to) => {
				fly(g, t - .28, .22, from, to, 14, 22, null);
				fly(g, t - .6, .22, [from[0], from[1] + 4], [to[0] + 8, to[1] + 16], 14, 22, null);
				burst(g, to, t - .5, ["#fff", "#d6e7a0"], 8, 26);
				burst(g, [to[0] + 8, to[1] + 16], t - .82, ["#fff", "#d6e7a0"], 8, 26);
			}
		},
		{
			key: "long",
			cls: "ranger",
			name: "Farwhisper",
			kind: "Long bow",
			feel: "One far shot: critical from 19",
			time: 1.6,
			hits: [.95],
			pose: (t) => ({
				far: 0,
				up: 0,
				turn: along(t, [0, 0], [.5, -.1], [.8, -.1], [.86, .12], [1.1, 0])
			}),
			draw: (b, t) => bow(b, 11.4, t < .8 ? 5.4 * ease(t / .6) : 0, 1.3, "#6f8a4a", "#c9e08a"),
			fx: (g, t, from, to) => {
				if (t > .35 && t < .8) for (let k = 0; k < 6; k++) {
					const a = clock(t) * 3 + k;
					dot(g, from[0] + 14 + Math.cos(a) * 16 * (.8 - t) * 2, from[1] + Math.sin(a) * 16 * (.8 - t) * 2, 3, "#e6ff9a");
				}
				fly(g, t - .8, .15, from, to, 4, 34, "#c9f07a");
				burst(g, to, t - .95, [
					"#fff",
					"#c9f07a",
					"#6cc256"
				], 18, 58);
			}
		},
		{
			key: "cross",
			cls: "ranger",
			name: "Ironlatch",
			kind: "Crossbow",
			feel: "Slow and exact: +2 to hit",
			time: 1.6,
			hits: [.52],
			pose: (t) => ({
				far: along(t, [.4, 0], [.46, -.07], [.9, 0]),
				up: 0,
				turn: along(t, [0, 0], [.4, 0], [.45, -.35], [.7, 0], [.9, .35], [1.3, .35], [1.5, 0])
			}),
			draw: (b, t) => {
				const loaded = t < .42 || t > 1.3, back = loaded ? 3.4 : 0;
				b.shape([
					[22.6, 22.6],
					[38, 21],
					[38, 23.2],
					[30, 24.4],
					[25, 27.4],
					[22.6, 26.6]
				], "#8a5a30");
				b.line([24, 23.2], [37.4, 21.6], .4, "#d6a870");
				for (const d of [-1, 1]) {
					b.line([36.4, 22], [34.4, 22 + d * 5], 1.9, INKLINE);
					b.line([34.4, 22 + d * 5], [31.8, 22 + d * 7.4], 1.7, INKLINE);
					b.line([36.4, 22], [34.4, 22 + d * 5], 1.1, "#aebad0");
					b.line([34.4, 22 + d * 5], [31.8, 22 + d * 7.4], .9, "#e8eefc");
					b.line([31.8, 22 + d * 7.4], [32 - back, 22], .4, "#fff3dc");
				}
				if (loaded) {
					b.line([29, 21.4], [39, 20.6], 1, "#59627a");
					b.poly([
						[39, 19.4],
						[41.4, 20.4],
						[39, 21.8]
					], "#e8eefc");
				}
			},
			fx: (g, t, from, to) => {
				fly(g, t - .42, .1, [from[0] + 24, from[1]], to, 0, 20, "#dfe6f5");
				burst(g, to, t - .52, [
					"#fff",
					"#dfe6f5",
					"#ffd36b"
				], 16, 44);
			}
		},
		{
			key: "wand",
			cls: "mage",
			name: "Sparkwillow",
			kind: "Wand",
			feel: "Three small sparks a turn",
			time: 1.4,
			hits: [
				.72,
				.86,
				1
			],
			pose: (t) => ({
				far: 0,
				up: 0,
				turn: along(t, [0, 0], [.18, -.9], [.32, .7], [.5, .5], [.9, 0])
			}),
			draw: (b, t) => {
				b.line([28.6, 27], [31.6, 14.6], 1.9, INKLINE);
				b.line([28.6, 27], [31.6, 14.6], 1.2, "#6b4425");
				b.line([28.4, 26], [31.2, 15], .34, "#c99a66");
				const big = t > .1 && t < .4 ? 1.3 : 1;
				b.shape([
					[32, 14 - 3.4 * big],
					[32.9, 13],
					[32 + 3 * big, 13.2],
					[33, 14.4],
					[33.4, 17],
					[31.8, 15.2],
					[29.4, 16.2],
					[30.6, 14],
					[29, 12],
					[31.2, 12.6]
				], "#ffe680");
				b.box(31.5, 13, 1, 1, "#fff");
			},
			fx: (g, t, from, to) => {
				for (let k = 0; k < 3; k++) {
					const c = [
						"#ff9ae0",
						"#8fe0ff",
						"#ffe680"
					][k], start = .3 + k * .14, end = [to[0] - 8 + k * 10, to[1] - 14 + k * 14], q = (t - start) / .42;
					if (q >= 0 && q <= 1) for (let j = 0; j < 14; j++) {
						const p = clamp(q - j * .022), side = Math.sin(p * Math.PI) * (k - 1 || .35) * 40;
						g.globalAlpha = 1 - j / 14;
						dot(g, from[0] + (end[0] - from[0]) * p, from[1] - 12 + (end[1] - from[1] + 12) * p + side, j ? 4 : 8, j ? c : "#fff");
					}
					g.globalAlpha = 1;
					burst(g, end, t - start - .42, ["#fff", c], 9, 28);
				}
			}
		},
		{
			key: "staff",
			cls: "mage",
			name: "Stormroot",
			kind: "Staff",
			feel: "One lightning bolt from the sky",
			time: 1.7,
			hits: [.85],
			pose: (t) => ({
				far: 0,
				up: along(t, [.1, 0], [.5, 16], [.85, 16], [1, 0]),
				turn: along(t, [0, 0], [.4, -.25], [.8, -.25], [.9, .3], [1.3, 0])
			}),
			draw: (b, t) => {
				haft(b, [29, 31], [29, 10], "#6b4a7a", "#b996d8");
				for (const d of [-1, 1]) b.shape([
					[29 + d * .6, 12],
					[29 + d * 4, 9.4],
					[29 + d * 3.8, 5],
					[29 + d * 2.4, 8.4],
					[29 + d * .6, 9.8]
				], "#6b4a7a");
				const hot = t > .2 && t < 1;
				b.ball(29, 5.6, hot ? 3.2 : 2.6, hot ? 3.4 : 2.8, "#8f6ae0", hot ? "#e6d0ff" : "#b98bff", "#fff");
			},
			fx: (g, t, from, to) => {
				if (t > .25 && t < .85) for (let k = 0; k < 10; k++) {
					const q = (t * 2.2 + k / 10) % 1, a = k * 2.4;
					dot(g, from[0] + 2 + Math.cos(a) * 34 * (1 - q), from[1] - 52 + Math.sin(a) * 30 * (1 - q), 3, k % 2 ? "#e6d0ff" : "#b98bff");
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
					]) ell(g, to[0] + a, to[1] - 128 + c, r * 1.3, r * .7, a % 4 ? "#4a4566" : "#5f5a80");
					g.globalAlpha = 1;
				}
				if (t > .85 && t < 1.12 && Math.floor(t * 22) % 3) {
					let x = to[0], y = to[1] - 116;
					const pts = [[x, y]];
					for (let k = 1; k <= 7; k++) {
						y = to[1] - 116 + k / 7 * 126;
						x = to[0] + (k < 7 ? (k * 37 + Math.floor(t * 22) * 13) % 34 - 17 : 0);
						pts.push([x, y]);
					}
					for (const [w, c] of [
						[11, "#8f6ae0"],
						[7, "#d9c4ff"],
						[3, "#fff"]
					]) pts.slice(1).forEach(([a, c2], i) => {
						const [p, q] = pts[i];
						for (let s = 0; s <= 1; s += .08) dot(g, p + (a - p) * s, q + (c2 - q) * s, w, c);
					});
				}
				burst(g, [to[0], to[1] + 8], t - .87, [
					"#fff",
					"#d9c4ff",
					"#8f6ae0"
				], 18, 60);
			}
		},
		{
			key: "sphere",
			cls: "mage",
			name: "Eye of Tides",
			kind: "Sphere",
			feel: "A steady beam: half damage on a miss",
			time: 1.6,
			hits: [
				.62,
				.82,
				1.02
			],
			pose: (t) => ({
				far: 0,
				up: along(t, [0, 0], [.4, 8], [1.1, 8], [1.4, 0]),
				turn: 0
			}),
			draw: (b, t) => {
				const y = 16 - along(t, [0, 0], [.4, 4], [1.1, 4], [1.5, 0]) + Math.sin(clock(t) * 3) * .5, r = along(t, [0, 3.6], [.5, 4.8], [1.1, 4.8], [1.4, 3.6]);
				for (let k = 0; k < 6; k++) {
					const a = clock(t) * 3 + k * Math.PI / 3;
					if (Math.sin(a) < 0) b.box(32 + Math.cos(a) * (r + 2.6), y + Math.sin(a) * 2, .9, .9, "#bdf3ff");
				}
				b.ball(32, y, r, r, "#1f6f8f", "#3fc0d8", "#e6ffff");
				b.oval(32.8, y + 1, r * .45, r * .3, "#8ff0f0");
				for (let k = 0; k < 6; k++) {
					const a = clock(t) * 3 + k * Math.PI / 3;
					if (Math.sin(a) >= 0) b.box(32 + Math.cos(a) * (r + 2.6), y + Math.sin(a) * 2, .9, .9, "#fff");
				}
			},
			fx: (g, t, from, to) => {
				if (t < .5 || t > 1.15) return;
				const x = from[0] + 12, y = from[1] - 34, n = 60, wide = 1 - Math.abs(t - .82) / .42, reach = clamp((t - .5) / .12);
				for (const [w, c] of [
					[13, "rgba(63,192,216,.55)"],
					[8, "#8ff0f0"],
					[3, "#fff"]
				]) for (let k = 0; k <= n * reach; k++) {
					const q = k / n;
					dot(g, x + (to[0] - x) * q, y + (to[1] - y) * q + Math.sin(q * 20 - t * 40) * 3, Math.max(2, w * (.4 + .6 * wide)), c);
				}
				for (const h of [
					.62,
					.82,
					1.02
				]) burst(g, to, t - h, ["#fff", "#8ff0f0"], 10, 34);
			}
		}
	];
	let beat = 0;
	const clock = (t) => beat + t;
	/** The clock for what never rests, like the stars round the sphere. */
	const tick = (n) => {
		beat = n;
	};
	/** One ghost in the clothes of its class, `t` seconds into its attack; below 0 it only holds the weapon. */
	const made = /* @__PURE__ */ new Map();
	function hero(look, cls, weapon, t = -1, face = "plain") {
		const lively = weapon?.key === "sphere", at = Math.round((t < 0 ? 0 : t) * 24) / 24, key = `${look} ${cls} ${weapon?.key} ${at} ${face}`, old = lively ? void 0 : made.get(key);
		if (old) return old;
		const c = document.createElement("canvas"), w = 204, h = 150;
		c.width = w;
		c.height = h;
		const x = c.getContext("2d", { willReadFrequently: true });
		const put = (f = (p) => p) => brush(x, S, (p) => {
			const [a, d] = f(p);
			return [a + OX, d + OY];
		}), b = put();
		body(b, look, face);
		if (cls) {
			OUTFITS[cls].draw(b);
			OUTFITS[cls].cap(put(([a, d]) => [a, d - .7]));
		}
		if (weapon) {
			weapon.behind?.(b, at);
			weapon.draw(put(turned(weapon.pose(at).turn)), at);
			if (weapon.key !== "sphere") {
				const col = colourOf(look);
				b.ball(HAND[0], HAND[1], 1.8, 1.7, col.a, col.t, "#fff");
			}
		}
		outline(x, w, h);
		if (!lively) {
			if (made.size > 900) made.clear();
			made.set(key, c);
		}
		return c;
	}
	/** A weapon, a hat or an armor alone, cut to its size, as an image address. */
	function sign(what, part = "cap") {
		const c = document.createElement("canvas"), w = 204, h = 150;
		c.width = w;
		c.height = h;
		const x = c.getContext("2d", { willReadFrequently: true }), b = brush(x, S, ([a, d]) => [a + OX, d + OY]);
		if (typeof what !== "string") {
			what.behind?.(b, 0);
			what.draw(b, 0);
			outline(x, w, h);
		} else if (part === "cap") {
			OUTFITS[what].cap(b);
			outline(x, w, h);
		} else {
			body(b, "tinker-b", "plain");
			OUTFITS[what].draw(b);
			outline(x, w, h);
			x.clearRect(0, 0, w, 105);
		}
		const d = x.getImageData(0, 0, w, h).data;
		let l = w, t = h, r = 0, u = 0;
		for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 40) {
			l = Math.min(l, i);
			r = Math.max(r, i);
			t = Math.min(t, j);
			u = Math.max(u, j);
		}
		const o = document.createElement("canvas");
		o.width = r - l + 1;
		o.height = u - t + 1;
		o.getContext("2d").drawImage(c, -l, -t);
		return o.toDataURL();
	}
	exports.FOOT = FOOT;
	exports.INKLINE = INKLINE;
	exports.MID = MID;
	exports.OUTFITS = OUTFITS;
	exports.SLAM = SLAM;
	exports.SLAMMED = SLAMMED;
	exports.WEAPONS = WEAPONS;
	exports.drawWave = drawWave;
	exports.ell = ell;
	exports.foeAt = foeAt;
	exports.hero = hero;
	exports.monster = monster;
	exports.reaches = reaches;
	exports.sign = sign;
	exports.slam = slam;
	exports.thrown = thrown;
	exports.tick = tick;
	return exports;
})({});
