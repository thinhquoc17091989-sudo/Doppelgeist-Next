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
	/** Pixels a grid cell, so that one pixel of a ghost is one pixel of the field. */
	const S = 3;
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
	/** A hilt: the cross guard, the grip and its knob. The grip runs from the guard to the knob. */
	function hilt(b, guard, from, to, metal, grip) {
		b.line(from, to, 2.2, INKLINE);
		b.line(from, to, 1.4, grip);
		for (let k = .3; k < 1; k += .3) {
			const a = from[0] + (to[0] - from[0]) * k, c = from[1] + (to[1] - from[1]) * k;
			b.line([a - .6, c - .2], [a + .6, c + .3], .34, INKLINE);
		}
		b.line(guard[0], guard[1], 2.1, INKLINE);
		b.line(guard[0], guard[1], 1.3, metal);
		b.oval(to[0], to[1], 1.4, 1.4, INKLINE);
		b.oval(to[0], to[1], 1, 1, metal);
	}
	const haft = (b, from, to, wood, light) => {
		b.line(from, to, 2.3, INKLINE);
		b.line(from, to, 1.5, wood);
		b.line([from[0] - .4, from[1]], [to[0] - .4, to[1]], .34, light);
	};
	const WEAPONS = [
		null,
		{
			name: "Splinterfang",
			draw: (b) => {
				b.shape([
					[27.4, 25],
					[30.2, 18.6],
					[34.4, 13.4],
					[33.4, 17.4],
					[34.6, 17],
					[32.4, 20.6],
					[30, 26]
				], "#9a6a3c");
				b.line([28.8, 23.8], [33.4, 15], .34, "#d6a870");
				b.line([30, 24], [32.4, 19], .34, "#6b4425");
				for (const c of [23.2, 24.4]) b.line([27.6, c], [30.6, c + 1.2], .6, "#f3e4c4");
			}
		},
		{
			name: "Moonsteel Edge",
			draw: (b) => {
				b.shape([
					[28.8, 22.2],
					[33.6, 12.4],
					[36.8, 9.4],
					[36.4, 13.6],
					[31.6, 23.6]
				], "#cfd8ea");
				b.poly([
					[30.4, 23],
					[36.8, 9.4],
					[36.4, 13.6],
					[31.6, 23.6]
				], "#97a3bd");
				b.line([30.2, 22.4], [35.4, 11.6], .34, "#fff");
				hilt(b, [[26.8, 21.2], [33.4, 24.6]], [29.8, 23.6], [28, 27.4], "#f2bb35", "#6b4425");
				b.oval(30.1, 22.9, .8, .8, "#55b4dd");
			}
		},
		{
			name: "Stackbreaker",
			draw: (b) => {
				haft(b, [30.5, 30], [30.5, 9], "#75502c", "#b98f55");
				for (const c of [
					20.5,
					22,
					27.5,
					29
				]) b.line([29.8, c], [31.2, c + .5], .4, "#3a2616");
				b.shape([
					[27.4, 11],
					[25, 13.5],
					[27.4, 16]
				], "#8f9ab0");
				b.shape([
					[27.4, 9.4],
					[36, 8.8],
					[38, 10.4],
					[38, 16.8],
					[36, 18.4],
					[27.4, 17.8]
				], "#aebad0");
				b.poly([
					[34.6, 9],
					[36, 8.8],
					[38, 10.4],
					[38, 16.8],
					[36, 18.4],
					[34.6, 18.2]
				], "#e8eefc");
				b.poly([
					[27.4, 15.4],
					[34.6, 15.8],
					[34.6, 18.2],
					[27.4, 17.8]
				], "#7d89a3");
				b.box(29.2, 9.2, 1, 8.8, "#59627a");
				b.box(33, 9.1, 1, 9.1, "#59627a");
				for (const c of [10.6, 15.8]) {
					b.box(29.4, c, .6, .6, "#fff");
					b.box(33.2, c, .6, .6, "#fff");
				}
				b.line([31, 11.4], [32, 13.2], .34, "#59627a");
				b.line([32, 13.2], [31.2, 14.6], .34, "#59627a");
			}
		},
		{
			name: "Rimewhisper",
			draw: (b) => {
				haft(b, [31, 31], [31, 13], "#6f5a9a", "#a996d8");
				for (const c of [
					21,
					23,
					27
				]) b.line([30.2, c], [31.8, c + .6], .5, "#8fe0ff");
				b.ball(31, 9, 4, 4, "#2f7aa8", "#55b4dd", "#d5f4ff");
				b.box(32.2, 10.4, .6, .6, "#fff");
				b.line([29.6, 9.6], [31, 11], .34, "#d5f4ff");
				for (const d of [-1, 1]) b.shape([
					[31 + d * .6, 14.4],
					[31 + d * 4.6, 12],
					[31 + d * 4.4, 8.6],
					[31 + d * 3, 11.6],
					[31 + d * .6, 12.4]
				], "#6f5a9a");
				for (const [a, c, r] of [
					[
						25.6,
						6.4,
						1.3
					],
					[
						36.6,
						5,
						1.6
					],
					[
						36.4,
						15.6,
						1
					],
					[
						27,
						2.6,
						.9
					]
				]) b.shape([
					[a, c - r * 1.5],
					[a + r * .8, c],
					[a, c + r * 1.5],
					[a - r * .8, c]
				], "#bdeeff");
			}
		},
		{
			name: "Phoenix Brand",
			draw: (b) => {
				b.shape([
					[28.6, 22.4],
					[30.2, 18],
					[29.6, 15.4],
					[32.4, 14.2],
					[31.8, 11.2],
					[35.6, 7],
					[35, 11],
					[36.6, 11.4],
					[34.4, 15],
					[35.4, 17],
					[32.8, 19],
					[32, 23.4]
				], "#ff5a2a");
				b.poly([
					[29.8, 22.6],
					[31.4, 17.6],
					[33, 16],
					[32.8, 13],
					[34.6, 9.6],
					[34, 13],
					[34.6, 13.6],
					[33, 16.4],
					[33.2, 18],
					[31.4, 22.8]
				], "#ffb02e");
				b.line([30.4, 22], [33.6, 12.6], .6, "#fff3a0");
				for (const d of [-1, 1]) {
					const X = (n) => 30.4 + d * n, Y = (n) => 23 + d * n * .45;
					b.shape([
						[X(.6), Y(.6) - .8],
						[X(5), Y(5) - 2.8],
						[X(4.2), Y(4.2) - .6],
						[X(4.8), Y(4.8) + .2],
						[X(.6), Y(.6) + 1]
					], "#8f2430");
				}
				hilt(b, [[28.4, 22], [32.4, 24]], [29.8, 23.8], [28, 27.4], "#f2bb35", "#3a1c1c");
				b.oval(30.4, 23, .9, .9, "#e0473f");
				for (const [a, c] of [
					[28.4, 12.6],
					[36.8, 7.4],
					[30.4, 8.4],
					[37, 17]
				]) b.box(a, c, .7, .7, "#ffd36b");
			}
		},
		{
			name: "Soul Harvester",
			draw: (b) => {
				haft(b, [32.4, 31], [31.6, 7], "#3a2f55", "#7a6aa8");
				for (const c of [
					21,
					26,
					28.5
				]) b.line([31.4, c], [33.2, c + .6], .5, "#c99bff");
				b.shape([
					[31.6, 5.6],
					[27.4, 4.4],
					[23.8, 6],
					[21, 9.6],
					[20, 14.6],
					[22.8, 11],
					[26.4, 9.4],
					[31.6, 10.4]
				], "#c99bff");
				b.poly([
					[31.6, 8.4],
					[26, 7.8],
					[22.6, 10],
					[20, 14.6],
					[22.8, 11],
					[26.4, 9.4],
					[31.6, 10.4]
				], "#8a5fd0");
				b.line([30.6, 5.8], [26, 5.6], .34, "#fff");
				b.line([26, 5.6], [22, 9.4], .34, "#fff");
				b.shape([
					[32.8, 6.4],
					[36.2, 4.6],
					[34.4, 9]
				], "#8a5fd0");
				b.ball(31.8, 8.4, 2.2, 2.2, "#b9b2cc", "#ece8f4", "#fff");
				for (const a of [30.9, 32.7]) {
					b.box(a - .4, 8, .9, 1, INKLINE);
					b.box(a - .1, 8.3, .34, .34, "#c99bff");
				}
				b.box(31.2, 9.8, 1.2, .34, INKLINE);
				for (const [a, c] of [
					[18.8, 16.6],
					[35.6, 13],
					[28.6, 14.4]
				]) b.box(a, c, .7, .7, "#e6d0ff");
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
	const cache$1 = /* @__PURE__ */ new Map();
	/** A plain ghost in its tool's colour, then whatever it wears. Draw it at its own size. */
	function hero(look, gear, face = "plain", swung = false) {
		const key = `${look}${gear.h}${gear.a}${gear.w}${face}${swung}`, old = cache$1.get(key);
		if (old) return old;
		const c = document.createElement("canvas"), w = 132, h = 102;
		c.width = w;
		c.height = h;
		const x = c.getContext("2d", { willReadFrequently: true }), b = brush(x, S);
		body(b, look, face);
		ARMOR[gear.a]?.draw(b);
		HATS[gear.h]?.draw(gear.h < 5 ? brush(x, S, ([a, d]) => [a, d - .7]) : b);
		if (gear.w) {
			const cos = Math.cos(.5), sin = Math.sin(.5), turn = ([a, d]) => [29 + (a - 29) * cos - (d - 25) * sin, 25 + (a - 29) * sin + (d - 25) * cos];
			WEAPONS[gear.w]?.draw(swung ? brush(x, S, turn) : b);
			const col = colourOf(look);
			b.ball(28.6, 24.6, 1.8, 1.7, col.a, col.t, "#fff");
		}
		outline(x, w, h);
		cache$1.set(key, c);
		return c;
	}
	/** One piece of gear alone, cut to its size, as an image address. Armor is cut from a ghost that wears it. */
	const pieces = /* @__PURE__ */ new Map();
	function piece(slot, n) {
		const key = slot + n, old = pieces.get(key);
		if (old) return old;
		const c = document.createElement("canvas"), w = 132, h = 102;
		c.width = w;
		c.height = h;
		const x = c.getContext("2d", { willReadFrequently: true });
		if (slot === "a") {
			x.drawImage(hero("tinker-b", {
				w: 0,
				h: 0,
				a: n
			}), 0, 0);
			x.clearRect(0, 0, w, 66);
		} else {
			(slot === "w" ? WEAPONS : HATS)[n]?.draw(brush(x, S));
			outline(x, w, h);
		}
		const d = x.getImageData(0, 0, w, h).data;
		let left = w, top = h, right = 0, low = 0;
		for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 40) {
			left = Math.min(left, i);
			right = Math.max(right, i);
			top = Math.min(top, j);
			low = Math.max(low, j);
		}
		const o = document.createElement("canvas");
		o.width = Math.max(1, right - left + 1);
		o.height = Math.max(1, low - top + 1);
		o.getContext("2d").drawImage(c, -left, -top);
		const url = o.toDataURL();
		pieces.set(key, url);
		return url;
	}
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
		}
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
		[
			"Dust Slime",
			0,
			8,
			0
		],
		[
			"Gloom Bat",
			1,
			8,
			0
		],
		[
			"Sporecap",
			2,
			9,
			0
		],
		[
			"Bone Rattler",
			3,
			10,
			0
		],
		[
			"Moss Golem",
			4,
			10,
			0
		],
		[
			"Cinder Drake",
			5,
			11,
			0
		],
		[
			"Crystal Ooze",
			0,
			11,
			90
		],
		[
			"Blood Wing",
			1,
			12,
			90
		],
		[
			"Venom Cap",
			2,
			12,
			110
		],
		[
			"Grave Warden",
			3,
			13,
			0
		],
		[
			"Rune Colossus",
			4,
			13,
			200
		],
		[
			"Frost Wyrm",
			5,
			14,
			190
		],
		[
			"Void Jelly",
			0,
			14,
			190
		],
		[
			"Night Stalker",
			1,
			15,
			200
		],
		[
			"Plague Crown",
			2,
			16,
			250
		],
		[
			"Ashen Lich",
			3,
			16,
			0
		],
		[
			"Obsidian Titan",
			4,
			17,
			120
		],
		[
			"Eclipse Dragon",
			5,
			17,
			260
		]
	];
	/**
	* Monster m, counted from 0. After the last they come again, harder. Every sixth is a boss. Health climbs
	* steeply over the first round and gently after it, so that forging and levels can keep up for good.
	*/
	function foeAt(m) {
		const [name, art, ac, hue] = LADDER[m % LADDER.length], round = Math.floor(m / LADDER.length), boss = m % 6 === 5;
		const steep = Math.min(m, LADDER.length), hp = Math.round(25 * 1.42 ** steep * 1.15 ** (m - steep) * (boss ? 1.5 : 1));
		return {
			name: name + (round ? ` +${round}` : ""),
			art,
			hue,
			boss,
			ac: Math.min(18, ac + 2 * round),
			hp
		};
	}
	exports.INKLINE = INKLINE;
	exports.brush = brush;
	exports.ell = ell;
	exports.foeAt = foeAt;
	exports.hero = hero;
	exports.monster = monster;
	exports.piece = piece;
	return exports;
})({});
