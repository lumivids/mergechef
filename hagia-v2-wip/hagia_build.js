  registerStyle({
    id: 'white-model-hagia-sophia',
    name: 'White Model — Hagia Sophia',
    family: 'Diagrams with depth',
    topic: 'Hagia Sophia, 360 to today: three churches on one hill, the dome that fell, church, mosque, museum, mosque',
    duration: DURATION,
    fonts: ['700 50px "Inter"', '700 44px "Inter"', '500 38px "Inter"', '800 96px "Inter"', '600 30px "IBM Plex Mono"', '500 24px "IBM Plex Mono"'],
    render: { samples: 64, shutter: 0.5, tone: 'neutral', exposure: 1.0, bloom: 0.32, bloomThreshold: 1.1, vignette: 0.3, grain: 0.012, contrast: 1.05, fov: 24, background: '#b4b8bd', far: 400 },

    build(S) {
      const { THREE, K, scene, camera, renderer } = S;
      renderer.localClippingEnabled = true;
      const accent = new THREE.Color(ACCENT), V = (p) => new THREE.Vector3(p[0], p[1], p[2]);
      const seg = K.seg, E = K.ease;

      // ================================================================ 1. THE KIT: whites, daylight, set (as the reference)
      const grain = K.canvasTex(256, 256, (ctx, w, h) => {
        const r = K.rng(3), im = ctx.createImageData(w, h);
        for (let i = 0; i < w * h; i++) { const v = 128 + r.gauss() * 26; im.data.set([v, v, v, 255], i * 4); }
        ctx.putImageData(im, 0, 0);
      }, { data: true, repeat: [3, 3] });
      const WHITES = { card: ['#f8f6f0', 0.92], foam: ['#eef3f8', 0.8], paper: ['#fcfbf8', 0.92], plaster: ['#eeebe6', 1] };
      const white = (name) => new THREE.MeshStandardMaterial({ color: WHITES[name][0], roughness: WHITES[name][1], bumpMap: grain, bumpScale: 0.4 });
      const M = { card: white('card'), foam: white('foam'), paper: white('paper'), plaster: white('plaster') };
      const put = (geo, mat, pos = [0, 0, 0], rot, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); if (rot) m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
      const cut = (outline, holes = [], depth = 0.08) => {
        const s = new THREE.Shape(outline.map((p) => new THREE.Vector2(p[0], p[1])));
        for (const h of holes) s.holes.push(new THREE.Path((h.length === 4 && typeof h[0] === 'number' ? [[h[0], h[2]], [h[0], h[3]], [h[1], h[3]], [h[1], h[2]]] : h).map((p) => new THREE.Vector2(p[0], p[1]))));
        return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 24 });
      };
      const arcPts = (cx, cy, r, a0, a1, n = 32) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
      const rectPts = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

      // Daylight scaled to the bigger board: soft sun from the left, sky light for the creases, a pale environment.
      K.env(S, { top: '#ffffff', horizon: '#e6eaef', bottom: '#b8b4ad', intensity: 0.36 });
      K.sun(S, { pos: [-30, 40, 34], target: [0, 1, 2], color: '#fff7ec', power: 2.4, size: 21, soft: 3.0, mapSize: 4096, far: 140 });
      K.skyLight(S, { color: '#e6eeff', power: 1.35, size: 20, center: [0, 1, 2], mapSize: 2048, dist: 45 });

      // ================================================================ 2. THE ACCENT RULE
      // Every part of the building is a "part": white card that can (a) be cut off at a height (it rises layer by layer,
      // with a thin accent band on the working front), (b) be named (turns accent), (c) burn (accent that flickers).
      // A section plane (south half away) and a lid plane (everything above a height away) open the model like a page.
      const secS = new THREE.Plane(new THREE.Vector3(0, 0, -1), 99), secTop = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);
      const parts = [];
      const part = (name, o = {}) => {
        const P = { meshes: [], name, plane: new THREE.Plane(new THREE.Vector3(0, -1, 0), 99), mats: {}, sectioned: o.sectioned !== false, u: { uCut: { value: 99 }, uFront: { value: 0 }, uFire: { value: 0 }, uHi: { value: 0 }, uSide: { value: 0 }, uTime: { value: 0 }, uAccent: { value: accent } } };
        P.mat = (w = 'card') => {
          if (P.mats[w]) return P.mats[w];
          const m = white(w); m.side = THREE.DoubleSide; m.shadowSide = THREE.BackSide;
          m.clippingPlanes = P.sectioned ? [P.plane, secS, secTop] : [P.plane]; m.clipShadows = true;
          m.onBeforeCompile = (sh) => {
            Object.assign(sh.uniforms, P.u);
            sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wp4 = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwp4 = instanceMatrix * wp4;\n#endif\nvWP = (modelMatrix * wp4).xyz;');
            sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCut, uFront, uFire, uHi, uSide, uTime; uniform vec3 uAccent; varying vec3 vWP;')
              .replace('#include <color_fragment>', `#include <color_fragment>
                float band = uFront * (1.0 - smoothstep(0.0, 0.1, uCut - vWP.y));
                float side = uSide == 0.0 ? 1.0 : smoothstep(-0.25, 0.25, uSide * vWP.x);
                float flick = uFire * (0.72 + 0.28 * sin(uTime * 9.0 + vWP.x * 7.0 + vWP.z * 5.0) * sin(uTime * 5.3 + vWP.y * 9.0));
                float acc = clamp(max(max(band, uHi * side), uFire), 0.0, 1.0);
                diffuseColor.rgb = mix(diffuseColor.rgb, uAccent, acc);`)
              .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uAccent * (band * 1.4 + uHi * side * 0.28 + flick * 1.1);');
          };
          m.customProgramCacheKey = () => 'part';
          P.mats[w] = m; return m;
        };
        // cut = height of the working front (99 = whole), front = band strength, fire, hi = named, side = -1 west / +1 east only
        P.set = (cutY, front = 0, fire = 0, hi = 0, side = 0, t = 0) => { P.plane.constant = cutY; for (const m of P.meshes) m.visible = cutY > -0.5; Object.assign(P, { cutY }); P.u.uCut.value = cutY; P.u.uFront.value = front; P.u.uFire.value = fire; P.u.uHi.value = hi; P.u.uSide.value = side; P.u.uTime.value = t; };
        P.box = (w, h, d, pos, mat = 'card', rot) => { const m = put(K.roundedBox(w, h, d, 0.012, 2), P.mat(mat), pos, rot); P.meshes.push(m); return m; };
        P.geo = (geo, pos, mat = 'card', rot) => { const m = put(geo, P.mat(mat), pos, rot); P.meshes.push(m); return m; };
        parts.push(P); return P;
      };

      // conduits for the accent (as the reference): fill from one end, then pulse in the flow direction
      const runs = []; let laid = 0;
      const run = (curve, t0, t1, radius = 0.05, tOff = 1e9) => {
        const len = curve.getLength(), u = { uHead: { value: 0 }, uTime: { value: 0 }, uLen: { value: len }, uOff: { value: laid }, uAccent: { value: accent } };
        const mat = new THREE.MeshStandardMaterial({ color: '#f1efea', roughness: 0.75 });
        mat.onBeforeCompile = (sh) => {
          Object.assign(sh.uniforms, u);
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlong;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = uv.x;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHead, uTime, uLen, uOff; uniform vec3 uAccent; varying float vAlong;')
            .replace('#include <color_fragment>', '#include <color_fragment>\nfloat on = step(vAlong, uHead - 0.0001);\ndiffuseColor.rgb = mix(diffuseColor.rgb, uAccent, on);')
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
              float d = fract((uOff + vAlong * uLen - uTime * 3.2) / 0.9);
              totalEmissiveRadiance += uAccent * on * (0.4 + 0.9 * smoothstep(0.0, 0.1, d) * smoothstep(0.42, 0.3, d));`);
        };
        mat.customProgramCacheKey = () => 'run';
        const mesh = put(new THREE.TubeGeometry(curve, Math.ceil(len * 30), radius, 10, !!curve.closed), mat); mesh.castShadow = false;
        runs.push({ curve, t0, t1, tOff, u, mesh }); laid += len;
        return curve;
      };
      const lines = (pts) => { const c = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) c.add(new THREE.LineCurve3(V(pts[i - 1]), V(pts[i]))); return c; };
      const poly = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map(V), closed, 'centripetal');
      const bead = put(new THREE.SphereGeometry(0.11, 20, 12), new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(2.0) })); bead.castShadow = bead.receiveShadow = false;
      const beadLight = new THREE.PointLight(accent, 0, 6, 2); scene.add(beadLight);
      const fireLight = new THREE.PointLight(accent, 0, 14, 2); fireLight.position.set(0, 2.2, 1.5); scene.add(fireLight);

      // ================================================================ 3. THE SET: grey table, white site board of the first hill
      const BOARD = { x0: -16, x1: 15, z0: -11, z1: 16, th: 0.3, ppu: 80 };
      put(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ color: '#a9adb3', roughness: 1 }), [0, -BOARD.th, 0], [-Math.PI / 2, 0, 0]).castShadow = false;
      const bw = BOARD.x1 - BOARD.x0, bd = BOARD.z1 - BOARD.z0, bcx = (BOARD.x0 + BOARD.x1) / 2, bcz = (BOARD.z0 + BOARD.z1) / 2;
      put(K.roundedBox(bw, BOARD.th, bd, 0.012, 2), M.foam, [bcx, -BOARD.th / 2 - 0.002, bcz]);
      const HIPP = { cx: -9.0, cz: 9.2, L: 4.8, W: 1.3 };              // compressed: the real Hippodrome is ~450 m long
      const BLUE = { cx: 1.6, cz: 12.0 };                             // compressed: the real Blue Mosque is ~400 m away
      const contour = (k, a) => (6.2 + k * 2.6) * (1 + 0.07 * Math.sin(a * 2 + 0.6 + k * 0.4) + 0.05 * Math.sin(a * 3 + 2 + k) + 0.03 * Math.sin(a * 5 + k * 2));
      const scored = K.canvasTex(Math.round(bw * BOARD.ppu), Math.round(bd * BOARD.ppu), (ctx, w, h) => {
        const X = (x) => (x - BOARD.x0) * BOARD.ppu, Z = (z) => (z - BOARD.z0) * BOARD.ppu;
        const line = (pts, a = 0.4, lw = 1.7, dash) => { ctx.strokeStyle = `rgba(52,58,66,${a})`; ctx.lineWidth = lw; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(X(p[0]), Z(p[1])) : ctx.moveTo(X(p[0]), Z(p[1])))); ctx.stroke(); };
        const rect = (x0, z0, x1, z1, a, lw, dash) => line([[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], a, lw, dash);
        ctx.fillStyle = '#fbfaf6'; ctx.fillRect(0, 0, w, h);
        for (let x = Math.ceil(BOARD.x0); x < BOARD.x1; x++) line([[x, BOARD.z0], [x, BOARD.z1]], 0.08, 1.1);
        for (let z = Math.ceil(BOARD.z0); z < BOARD.z1; z++) line([[BOARD.x0, z], [BOARD.x1, z]], 0.08, 1.1);
        for (let k = 0; k < 4; k++) line(Array.from({ length: 161 }, (_, i) => { const a = i / 160 * Math.PI * 2, r = contour(k, a); return [0.4 + r * Math.cos(a), 1.2 + r * Math.sin(a) * 0.8]; }), 0.24, 1.5);   // the first hill
        rect(-4.9, -4.2, 4.3, 4.2, 0.32, 2.0); rect(-4.8, -4.1, 4.2, 4.1, 0.15, 1.1);                                      // the precinct
        rect(3.2, 6.6, 10.5, 14.8, 0.28, 1.6, [12, 9]);                                                                      // Great Palace (dashed)
        line([[-6.2, -9], [-6.2, 3.5], [-5.3, 6.2]], 0.3, 2.0); line([[-7.0, -9], [-7.0, 3.6], [-6.1, 6.4]], 0.3, 2.0);      // Mese, the main street
        line([[BOARD.x0, -9.6], [-3, -10.2], [6, -9.4], [BOARD.x1, -8.4]], 0.34, 2.2, [26, 14]);                            // Golden Horn shore (schematic)
      });
      put(new THREE.PlaneGeometry(bw, bd), new THREE.MeshStandardMaterial({ map: scored, roughness: 0.94 }), [bcx, 0, bcz], [-Math.PI / 2, 0, 0]).castShadow = false;

      // the city: small white blocks around the hill (schematic, the same through the centuries)
      const rc = K.rng('city'), HOUSES = [];
      const freeAt = (x, z) => !(Math.abs(x - 0) < 6.0 && Math.abs(z) < 5.4) && !(x > -1.2 && x < 4.6 && z > 7.0 && z < 14.6) && !(Math.abs(x - HIPP.cx) < HIPP.L / 2 + 0.8 && Math.abs(z - HIPP.cz) < HIPP.W / 2 + 0.7) && !(x < -5.6 && x > -7.6 && z < 6.5);
      // v2: houses sit in blocks along a street grid (streets 0.6 wide, blocks 2.2), so the city reads as a city, not noise
      for (let bx = BOARD.x0 + 0.9; bx < BOARD.x1 - 1.0; bx += 2.2) for (let bz = BOARD.z0 + 1.8; bz < BOARD.z1 - 1.0; bz += 2.2) {
        for (const [lx, lz] of [[0.42, 0.42], [1.18, 0.42], [0.42, 1.18], [1.18, 1.18]]) {
          if (rc() > 0.62) continue;
          const x = bx + lx + rc.range(-0.05, 0.05), z = bz + lz + rc.range(-0.05, 0.05);
          if (!freeAt(x, z) || Math.hypot(x, z) < 7.4) continue;
          HOUSES.push({ x, z, w: rc.range(0.42, 0.66), d: rc.range(0.42, 0.66), h: rc.range(0.16, 0.42), r: rc.range(-0.03, 0.03), k: rc(), dist: Math.hypot(x, z) });
        }
      }
      const houses = new THREE.InstancedMesh(K.roundedBox(1, 1, 1, 0.04, 1), white('plaster'), HOUSES.length);
      houses.castShadow = houses.receiveShadow = true; scene.add(houses);
      HOUSES.forEach((h, i) => { K.place(houses, i, [h.x, h.h / 2, h.z], [0, h.r, 0], [h.w, h.h, h.d]); houses.setColorAt(i, new THREE.Color('#ffffff')); });
      houses.instanceMatrix.needsUpdate = true;

      // ================================================================ 4. THE MODEL
      // ---- the Hippodrome (compressed and moved closer): stands around a track, the spina with two obelisks
      const hipp = part('hipp', { sectioned: false });
      {
        const { cx, cz, L, W } = HIPP, r = W / 2, sh = (rr) => [...arcPts(cx - L / 2 + r, cz, rr, Math.PI / 2, Math.PI * 1.5, 24).map(([x, y]) => [x, y]), [cx + L / 2, cz - rr], [cx + L / 2, cz + rr]];
        const outer = sh(r + 0.2), inner = sh(r);
        const s = new THREE.Shape(outer.map((p) => new THREE.Vector2(p[0], -p[1]))); s.holes.push(new THREE.Path(inner.map((p) => new THREE.Vector2(p[0], -p[1]))));
        hipp.geo(new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false, curveSegments: 24 }), [0, 0, 0], 'card', [-Math.PI / 2, 0, 0]);
        hipp.box(L - 1.2, 0.06, 0.12, [cx + 0.25, 0.03, cz], 'paper');
        for (const [dx, hh] of [[-0.7, 0.62], [0.8, 0.7]]) hipp.geo(new THREE.CylinderGeometry(0.01, 0.07, hh, 4), [cx + dx, hh / 2 + 0.06, cz], 'paper');
      }

      // ---- the first church (360): a long timber-roofed basilica, nave and aisles. Positions schematic (no plan survives).
      const b1 = part('b1'), b1roof = part('b1roof');
      {
        const x0 = -3.6, x1 = 2.8, cx = (x0 + x1) / 2, Lb = x1 - x0;
        b1.box(Lb, 1.0, 0.75, [cx, 0.5, -1.05], 'card'); b1.box(Lb, 1.0, 0.75, [cx, 0.5, 1.05], 'card');      // aisles
        b1.box(Lb, 1.75, 1.3, [cx, 0.875, 0], 'plaster');                                                       // nave
        b1.geo(new THREE.CylinderGeometry(0.65, 0.65, 1.4, 24, 1, false, 0, Math.PI), [x1, 0.7, 0], 'plaster');  // apse
        for (const sgn of [1, -1]) b1roof.box(Lb + 0.1, 0.06, 0.82, [cx, 1.93, sgn * 0.36], 'foam', [sgn * 0.45, 0, 0]);   // the wooden roof
        for (const sgn of [1, -1]) b1roof.box(Lb + 0.05, 0.05, 0.85, [cx, 1.08, sgn * 1.05], 'foam', [sgn * 0.2, 0, 0]);
      }
      // ---- the second church (415): larger, five aisles, with a columned porch to the west (its remains are still there)
      const b2 = part('b2');
      {
        const x0 = -4.0, x1 = 3.0, cx = (x0 + x1) / 2, Lb = x1 - x0;
        for (const z of [-1.55, 1.55]) b2.box(Lb, 0.95, 0.6, [cx, 0.475, z], 'card');
        for (const z of [-0.95, 0.95]) b2.box(Lb, 1.25, 0.6, [cx, 0.625, z], 'card');
        b2.box(Lb, 2.0, 1.3, [cx, 1.0, 0], 'plaster');
        for (const sgn of [1, -1]) b2.box(Lb + 0.1, 0.06, 0.82, [cx, 2.17, sgn * 0.36], 'foam', [sgn * 0.45, 0, 0]);
        b2.geo(new THREE.CylinderGeometry(0.7, 0.7, 1.6, 24, 1, false, 0, Math.PI), [x1, 0.8, 0], 'plaster');
        for (let i = 0; i < 8; i++) b2.geo(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 14), [x0 - 0.55, 0.55, -1.4 + i * 0.4], 'paper');   // the propylaeum
        b2.box(0.5, 0.12, 3.3, [x0 - 0.55, 1.16, 0], 'paper');
      }

      // ---- Justinian's church (537): piers, arches, pendentives, dome on a ring of 40 windows, two half-domes, aisles
      const A = 1.56, YS = 2.45, RING = A + YS, DOMEB = 4.33;          // half side of the central square, springing, ring top, dome base
      const walls = part('walls'), piers = part('piers'), arches = part('arches'), archW = part('archW'), archE = part('archE'), pend = part('pend'), ring = part('ring'), half = part('half'), dome1 = part('dome1'), dome2 = part('dome2'), nave = part('nave'), obut = part('obut');
      {
        // floors and aisles (hollow, so the section shows the galleries)
        walls.box(6.7, 0.03, 7.1, [0, 0.015, 0], 'paper');
        for (const sgn of [1, -1]) {
          const win = []; for (let i = 0; i < 9; i++) { const x = -2.85 + i * 0.7; win.push([x - 0.13, x + 0.13, 0.35, 0.95], [x - 0.11, x + 0.11, 1.4, 1.95]); }
          walls.geo(cut(rectPts(-3.3, 3.3, 0, 2.3), win, 0.16), [0, 0, sgn > 0 ? 3.35 : -3.51], 'card');                 // outer side walls with windows
          walls.box(6.6, 0.08, 1.9, [0, 2.3, sgn * 2.48], 'foam');                                                       // aisle roofs (lead, flat)
          walls.box(6.6, 0.05, 1.8, [0, 1.2, sgn * 2.5], 'paper');                                                       // gallery floors
          const arc = []; for (let i = 0; i < 5; i++) { const x = -0.96 + i * 0.48; arc.push([x - 0.17, x + 0.17, 0.05, 1.0]); }
          for (let i = 0; i < 7; i++) { const x = -0.96 + i * 0.32; arc.push([x - 0.1, x + 0.1, 1.35, 1.95]); }
          walls.geo(cut(rectPts(-1.2, 1.2, 0, YS), arc, 0.1), [0, 0, sgn * A - 0.05], 'paper');                         // colonnades under the side arches
          const tw = []; for (let i = 0; i < 5; i++) { const x = -0.8 + i * 0.4; tw.push([x - 0.11, x + 0.11, YS + 0.25, YS + 0.75]); }
          for (let i = 0; i < 3; i++) { const x = -0.4 + i * 0.4; tw.push([x - 0.1, x + 0.1, YS + 0.95, YS + 1.3]); }
          walls.geo(cut(arcPts(0, YS, A, 0, Math.PI, 40), tw, 0.1), [0, 0, sgn * A - 0.05], 'plaster');                // tympana with windows
        }
        // east and west: solid fills around the half-dome exedra, carved as a half cylinder
        for (const sgn of [1, -1]) {
          const o = [[0, -1.78], [1.74, -1.78], [1.74, 1.78], [0, 1.78], ...arcPts(0, 0, A, Math.PI / 2, -Math.PI / 2, 40).slice(0)];
          const g = new THREE.ExtrudeGeometry(new THREE.Shape(o.map((p) => new THREE.Vector2(p[0], p[1]))), { depth: YS, bevelEnabled: false, curveSegments: 40 });
          g.rotateX(-Math.PI / 2); if (sgn < 0) g.rotateY(Math.PI);
          walls.geo(g, [sgn * A, 0, 0], 'card');
          walls.box(1.74, 0.08, 3.56, [sgn * (A + 0.87), YS, 0], 'foam');
        }
        walls.box(0.7, 2.2, 7.1, [-3.66, 1.1, 0], 'card'); walls.box(0.45, 1.35, 7.1, [-4.23, 0.675, 0], 'plaster');       // narthex, exonarthex
        walls.box(0.7, 0.06, 7.2, [-3.66, 2.23, 0], 'foam');
        walls.geo(new THREE.CylinderGeometry(0.7, 0.7, 2.0, 28, 1, false, 0, Math.PI), [3.3, 1.0, 0], 'card');            // the apse
        walls.geo(new THREE.SphereGeometry(0.7, 28, 12, 0, Math.PI, 0, Math.PI / 2).rotateY(Math.PI / 2), [3.3, 2.0, 0], 'foam');
        // the four piers, running out through the aisles to the buttress towers outside
        for (const sx of [1, -1]) for (const sz of [1, -1]) {
          piers.box(0.72, YS, 3.25, [sx * A, YS / 2, sz * (1.3 + 1.62)], 'card');
          piers.box(0.78, 0.9, 1.05, [sx * A, 2.3 + 0.45, sz * 4.05], 'card');
          piers.box(0.84, 0.06, 1.1, [sx * A, 3.23, sz * 4.05], 'paper');
        }
        // the four great arches (half rings), one per side of the square
        const archGeo = () => { const s = new THREE.Shape(arcPts(0, 0, A + 0.24, 0, Math.PI, 40).map((p) => new THREE.Vector2(p[0], p[1]))); arcPts(0, 0, A, Math.PI, 0, 40).forEach((p) => s.lineTo(p[0], p[1])); return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false, curveSegments: 40 }); };
        for (const sz of [1, -1]) arches.geo(archGeo(), [0, YS, sz * A - 0.15], 'paper');
        archW.geo(archGeo(), [-A - 0.15, YS, 0], 'paper', [0, Math.PI / 2, 0]); archE.geo(archGeo(), [A - 0.15, YS, 0], 'paper', [0, Math.PI / 2, 0]);
        // pendentives: one sphere (radius = half diagonal) cut by the four arch planes and by the ring
        {
          const Rp = A * Math.SQRT2, NT = 160, NS = 12, pos = [], idx = [];
          for (let i = 0; i <= NT; i++) {
            const th = i / NT * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), rmax = A / Math.max(Math.abs(c), Math.abs(s));
            for (let j = 0; j <= NS; j++) { const r = A + (rmax - A) * j / NS; pos.push(r * c, YS + Math.sqrt(Math.max(0, Rp * Rp - r * r)), r * s); }
          }
          for (let i = 0; i < NT; i++) for (let j = 0; j < NS; j++) { const a = i * (NS + 1) + j, b = a + NS + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
          const uv = new Float32Array(pos.length / 3 * 2); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
          pend.geo(g, [0, 0, 0], 'plaster');
          // the outside of the pendentive zone: a square drum up to the ring
          for (const sz of [1, -1]) pend.box(2 * A + 0.5, 0.3, 0.26, [0, RING - 0.15, sz * (A + 0.02)], 'card');
          for (const sx of [1, -1]) pend.box(0.26, 0.3, 2 * A + 0.5, [sx * (A + 0.02), RING - 0.15, 0], 'card');
        }
        // the ring of 40 windows: 40 small buttresses with the windows between them
        ring.geo(new THREE.TorusGeometry(A + 0.03, 0.05, 8, 96), [0, RING, 0], 'paper', [Math.PI / 2, 0, 0]);
        for (let i = 0; i < 40; i++) { const a = (i + 0.5) / 40 * Math.PI * 2; ring.box(0.12, DOMEB - RING, 0.2, [Math.cos(a) * (A + 0.06), (RING + DOMEB) / 2, Math.sin(a) * (A + 0.06)], 'card', [0, -a, 0]); }
        // the domes: 537 (shallow) and 562 (about 6 m taller, with 40 ribs)
        const domeGeo = (k) => { const g = new THREE.SphereGeometry(A + 0.06, 72, 24, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, k, 1); return g; };
        const K1 = 0.4, K2 = 0.78;
        dome1.geo(domeGeo(K1), [0, DOMEB, 0], 'foam'); dome2.geo(domeGeo(K2), [0, DOMEB, 0], 'foam');
        for (let i = 0; i < 40; i++) {
          const a = i / 40 * Math.PI * 2, pts = Array.from({ length: 13 }, (_, j) => { const e = j / 12 * Math.PI / 2 * 0.93; return [Math.cos(a) * Math.cos(e) * (A + 0.075), DOMEB + Math.sin(e) * (A + 0.075) * K2, Math.sin(a) * Math.cos(e) * (A + 0.075)]; });
          dome2.geo(K.tube(pts, 0.016, { segments: 24, radial: 6 }), [0, 0, 0], 'paper');
        }
        S.userData = { K1, K2 };
        // half-domes east and west (quarter spheres on the springing line of the E/W arches)
        for (const sgn of [1, -1]) {
          const g = new THREE.SphereGeometry(A, 48, 18, 0, Math.PI, 0, Math.PI / 2); g.rotateY(sgn * Math.PI / 2);
          half.geo(g, [sgn * A, YS, 0], 'foam');
        }
        // the open space of the nave, for the "no columns" beat
        const ns = new THREE.Shape([...arcPts(-A, 0, A, Math.PI / 2, Math.PI * 1.5, 30), ...arcPts(A, 0, A, -Math.PI / 2, Math.PI / 2, 30)].map((p) => new THREE.Vector2(p[0], p[1])));
        nave.geo(new THREE.ShapeGeometry(ns, 30), [0, 0.035, 0], 'paper', [-Math.PI / 2, 0, 0]);
        // Ottoman buttresses (16th c., schematic positions on the north and south walls)
        for (const sz of [1, -1]) for (const x of [-2.75, 2.75]) {
          const g = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [1.0, 0], [0.18, 2.25], [0, 2.25]].map((p) => new THREE.Vector2(p[0], p[1]))), { depth: 0.45, bevelEnabled: false });
          g.translate(0, 0, -0.225); g.rotateY(sz > 0 ? -Math.PI / 2 : Math.PI / 2);
          obut.geo(g, [x, 0, sz * 3.5], 'card');
        }
      }
      // finials: a cross until 1453, a crescent after (gold, the one exception to the white)
      const goldM = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.65, roughness: 0.32, emissive: GOLD, emissiveIntensity: 0.12 });
      const cross = new THREE.Group(), cres = new THREE.Group(); scene.add(cross, cres);
      put(K.roundedBox(0.05, 0.44, 0.05, 0.01, 1), goldM, [0, 0.22, 0], null, cross); put(K.roundedBox(0.26, 0.05, 0.05, 0.01, 1), goldM, [0, 0.3, 0], null, cross);
      put(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 10), goldM, [0, 0.12, 0], null, cres); put(new THREE.SphereGeometry(0.045, 16, 10), goldM, [0, 0.2, 0], null, cres);
      put(new THREE.TorusGeometry(0.12, 0.024, 10, 40, Math.PI * 1.45), goldM, [0, 0.36, 0], [0, Math.PI / 2, -Math.PI * 0.22], cres);

      // ---- minarets: SE and NE (late 15th c.), SW and NW (16th c., Sinan). A wooden one first (position assumed).
      const minaret = (P, x, z, h, balc) => {
        P.box(0.55, 0.9, 0.55, [x, 0.45, z], 'card');
        P.geo(new THREE.CylinderGeometry(0.15, 0.18, h - 1.6, 16), [x, 0.9 + (h - 1.6) / 2, z], 'paper');
        for (const b of balc) { P.geo(new THREE.CylinderGeometry(0.25, 0.2, 0.08, 20), [x, b, z], 'card'); }
        P.geo(new THREE.ConeGeometry(0.17, 0.75, 16), [x, h - 0.33, z], 'foam');
      };
      const MIN = [[3.95, 3.9, 6.0, [4.3]], [3.95, -3.9, 6.0, [4.3, 4.9]], [-4.75, 3.9, 6.0, [4.0, 4.7]], [-4.75, -3.9, 6.0, [4.0, 4.7]]].map(([x, z, h, bal], i) => { const P = part('min' + i); minaret(P, x, z, h, bal); return P; });
      const woodMin = part('woodMin');
      woodMin.box(0.3, 1.5, 0.3, [-3.66, 2.95, 3.0], 'foam'); woodMin.geo(new THREE.ConeGeometry(0.22, 0.5, 4), [-3.66, 3.95, 3.0], 'foam', [0, Math.PI / 4, 0]);

      // ---- the Blue Mosque (1609–1617): prayer hall, central dome on four half-domes, courtyard, six minarets
      const blue = part('blue', { sectioned: false });
      {
        const { cx, cz } = BLUE;
        blue.box(3.3, 1.5, 3.3, [cx, 0.75, cz], 'card');
        blue.box(2.5, 0.9, 2.5, [cx, 1.95, cz], 'plaster');
        blue.geo(new THREE.CylinderGeometry(1.1, 1.15, 0.5, 40), [cx, 2.65, cz], 'card');
        blue.geo(new THREE.SphereGeometry(1.1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), [cx, 2.9, cz], 'foam');
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, g = new THREE.SphereGeometry(0.62, 28, 10, 0, Math.PI, 0, Math.PI / 2); g.rotateY(a); blue.geo(g, [cx + Math.sin(a) * 1.25, 2.4, cz + Math.cos(a) * 1.25], 'foam'); }
        for (const sx of [1, -1]) for (const sz of [1, -1]) blue.geo(new THREE.SphereGeometry(0.34, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), [cx + sx * 1.15, 2.4, cz + sz * 1.15], 'foam');
        for (const sx of [1, -1]) blue.box(0.12, 0.55, 2.9, [cx + sx * 1.6, 0.275, cz - 3.1], 'card');
        blue.box(3.3, 0.55, 0.12, [cx, 0.275, cz - 4.55], 'card');
        for (const [x, z, h, b] of [[1.75, 1.75, 6.4, [4.2, 4.9, 5.5]], [-1.75, 1.75, 6.4, [4.2, 4.9, 5.5]], [1.75, -1.75, 6.4, [4.2, 4.9, 5.5]], [-1.75, -1.75, 6.4, [4.2, 4.9, 5.5]], [1.75, -4.6, 5.4, [3.8, 4.5]], [-1.75, -4.6, 5.4, [3.8, 4.5]]]) minaret(blue, cx + x, cz + z, h, b);
      }
      // ---- the eight calligraphic roundels (1847–49), hung on the piers and beside the half-domes (positions schematic)
      const roundels = part('roundels');
      const RD = [[1.25, 1.25], [-1.25, 1.25], [1.25, -1.25], [-1.25, -1.25], [2.25, 1.05], [-2.25, 1.05], [2.25, -1.05], [-2.25, -1.05]].map(([x, z], i) => {
        const g = new THREE.CylinderGeometry(0.36, 0.36, 0.04, 40); g.rotateX(Math.PI / 2);
        const m = roundels.geo(g, [x, 2.75, z], 'paper'); m.lookAt(0, 2.75, 0); return m;
      });
      // the roundels each get their own accent switch: give each its own part-like uniform
      const rdParts = RD.map((m, i) => { const P = part('rd' + i); m.material = P.mat('paper'); P.meshes.push(m); roundels.meshes.splice(roundels.meshes.indexOf(m), 1); return P; });

      // ---- visitors / worshippers: accent dots walking in through the west doors
      const PATH = poly([[-10.6, 0.08, 5.2], [-8.4, 0.08, 3.4], [-6.6, 0.08, 1.5], [-5.4, 0.08, 0.3], [-4.5, 0.08, 0]]);
      const PLEN = PATH.getLength(), NDOT = 70;
      const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(1.6) }), NDOT);
      dots.frustumCulled = false; scene.add(dots);
      // ---- quake rings on the board
      const quake = [0, 1].map(() => { const m = put(new THREE.TorusGeometry(1, 0.035, 6, 120), new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(1.4), transparent: true }), [0, 0.03, 0], [Math.PI / 2, 0, 0]); m.castShadow = m.receiveShadow = false; return m; });

      // ---- v2: Justinian's geometry — a drawing compass that stands on the board and draws the circles
      const compass = new THREE.Group(); scene.add(compass);
      const legGeo = K.roundedBox(0.07, 1, 0.07, 0.02, 1), legA = put(legGeo, white('paper'), [0, 0, 0], null, compass), legB = put(legGeo, white('paper'), [0, 0, 0], null, compass);
      const hingeM = put(new THREE.SphereGeometry(0.1, 16, 10), white('foam'), [0, 0, 0], null, compass);
      const LEG = 2.9, yUp = new THREE.Vector3(0, 1, 0), tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();
      const between = (m, a, b) => { tA.copy(b).sub(a); const L = tA.length(); m.position.copy(a).addScaledVector(tA, 0.5); m.quaternion.setFromUnitVectors(yUp, tA.normalize()); m.scale.set(1, L, 1); };
      // ---- v2: light through the 40 windows, seen inside the section (additive, no shadows)
      const shaftM = new THREE.MeshBasicMaterial({ color: '#fff1d6', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, clippingPlanes: [secS] });
      const shafts = [];
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i + 0.5) / 9 * Math.PI, top = V([Math.cos(a) * (A + 0.02), RING + 0.16, Math.sin(a) * (A + 0.02)]), bot = V([-Math.cos(a) * 0.6, 0.05, -0.15 + Math.sin(a) * 0.25]);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.34, 1, 14, 1, true), shaftM); between(m, bot, top); scene.add(m); shafts.push(m);
      }
      // ---- v2: mosaics (white until uncovered): on the north piers and in the east half-dome
      const mos = part('mosaics');
      for (const x of [-A, A]) mos.geo(K.roundedRect(0.5, 0.62, 0.03), [x, 1.75, -1.26], 'paper');
      { const g = K.roundedRect(0.62, 0.5, 0.03); g.rotateY(-Math.PI / 2); mos.geo(g, [2.86, 3.05, -0.32], 'paper'); }
      for (const m of mos.meshes) m.castShadow = false;

      // ================================================================ 5. THE PATHS of the accent
      run(poly([[HIPP.cx + HIPP.L / 2, 0.05, HIPP.cz - 0.2], [-5.5, 0.05, 7.0], [-4.2, 0.05, 4.2], [-2.0, 0.05, 1.9]]), ...T.riotRun, 0.06, B.second.e + 1.5);
      run(lines([[-3.3, 0.05, 3.5], [-3.3, 0.05, -3.5], [3.3, 0.05, -3.5], [3.3, 0.05, 3.5], [-3.3, 0.05, 3.5]]), ...T.plan.rect, 0.05, T.plan.off);
      run(poly(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2; return [Math.cos(a) * A, 0.06, Math.sin(a) * A]; }), true), ...T.plan.circle, 0.05, T.plan.off);
      run(poly([[0, 5.7, 0.4], [0.5, 3.0, 4.5], [1.2, 2.2, 8.0], [BLUE.cx, 4.1, BLUE.cz - 0.3]]), ...T.modelRun, 0.05, C('blue', 'y1847'));
      run(poly([[-14.2, 0.06, -6.5], [-3, 0.06, -8.4], [8, 0.06, -7.6], [13.6, 0.06, -2], [13.6, 0.06, 9], [11.6, 0.06, 15.2], [-3, 0.06, 15.3], [-14.6, 0.06, 13.8], [-15.2, 0.06, 3]], true), ...T.unesco, 0.06, B.today.s);
      const FPOFF = C('close', 'museum') + 1;
      const fp1 = run(lines([[-3.6, 0.06, -1.45], [2.8, 0.06, -1.45], [2.8, 0.06, 1.45], [-3.6, 0.06, 1.45], [-3.6, 0.06, -1.45]]), T.close.footprints, T.close.footprints + 0.9, 0.05, FPOFF);
      const fp2 = run(lines([[-4.6, 0.07, -1.9], [3.0, 0.07, -1.9], [3.0, 0.07, 1.9], [-4.6, 0.07, 1.9], [-4.6, 0.07, -1.9]]), T.close.footprints + 0.25, T.close.footprints + 1.15, 0.05, FPOFF);
      run(lines([[-4.45, 0.08, -3.55], [3.95, 0.08, -3.55], [3.95, 0.08, 3.55], [-4.45, 0.08, 3.55], [-4.45, 0.08, -3.55]]), T.close.footprints + 0.5, T.close.footprints + 1.4, 0.05, FPOFF);
      // v2: the capital's skeleton (main street, hippodrome, palace) in the first chapter
      const sk = T.skeleton, skw = (i) => [K.lerp(sk[0], sk[1], i / 3.4), K.lerp(sk[0], sk[1], (i + 1.4) / 3.4)];
      run(poly([[-6.6, 0.06, -9.2], [-6.6, 0.06, 0], [-6.6, 0.06, 3.5], [-5.7, 0.06, 6.3]]), ...skw(0), 0.06, C('first', 'called'));
      run(poly([...arcPts(HIPP.cx - HIPP.L / 2 + HIPP.W / 2 + 0.2, HIPP.cz, HIPP.W / 2 + 0.25, Math.PI / 2, Math.PI * 1.5, 16).map(([x, z]) => [x, 0.4, z]), [HIPP.cx + HIPP.L / 2 + 0.1, 0.4, HIPP.cz - HIPP.W / 2 - 0.25], [HIPP.cx + HIPP.L / 2 + 0.1, 0.4, HIPP.cz + HIPP.W / 2 + 0.25]], true), ...skw(1), 0.05, C('first', 'called'));
      run(lines([[3.2, 0.06, 6.6], [10.5, 0.06, 6.6], [10.5, 0.06, 14.8], [3.2, 0.06, 14.8], [3.2, 0.06, 6.6]]), ...skw(2), 0.06, C('first', 'called'));
      // v2: Anthemius and Isidore's construction: square, diagonals, then the compass draws the inner and outer circles
      const gOff = T.geom.off + 0.4;
      run(lines([[-A, 0.05, -A], [A, 0.05, -A], [A, 0.05, A], [-A, 0.05, A], [-A, 0.05, -A]]), ...T.geom.square, 0.04, gOff);
      run(lines([[-A, 0.05, -A], [A, 0.05, A]]), T.geom.diag[0], K.lerp(...T.geom.diag, 0.5), 0.035, gOff);
      run(lines([[A, 0.05, -A], [-A, 0.05, A]]), K.lerp(...T.geom.diag, 0.5), T.geom.diag[1], 0.035, gOff);
      const circ = (r, y) => poly(Array.from({ length: 64 }, (_, i) => { const a = i / 64 * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), true);
      run(circ(A, 0.055), ...T.geom.inner, 0.04, gOff); run(circ(A * Math.SQRT2, 0.055), ...T.geom.outer, 0.04, gOff);
      // v2: the crusader fleet sails in from the Golden Horn; the Ottoman army comes in from the land walls
      [-6, -3, 0, 3, 6].forEach((x, i) => run(poly([[x * 1.2, 0.06, -10.7], [x * 0.9, 0.06, -8.0], [x * 0.55, 0.06, -5.0]]), T.fleet[0] + i * 0.35, T.fleet[1] - 0.6 + i * 0.12, 0.07, B.crusade.e));
      [-7, -3.5, 0, 3.5, 7, 10].forEach((z, i) => run(poly([[-15.6, 0.06, z], [-11, 0.06, z * 0.75], [-6.8, 0.06, z * 0.4]]), T.conquest[0] + i * 0.18, T.conquest[1] - 0.4 + i * 0.1, 0.07, C('mosque', 'minarets')));

      // ================================================================ 6. LABELS (overlay, as the reference) and anchors
      const anchors = {
        domeTop: () => [0, DOMEB + (A + 0.06) * (dome2.cutY > DOMEB + 0.2 ? S.userData.K2 : S.userData.K1) + 0.1, 0], dome: [-0.9, DOMEB + 0.6, 0.9], west: [-4.3, 1.35, 1.8],
        palace: [6.8, 0.05, 10.5], b1: [-3.4, 1.4, 0.6], b1roof: [0, 1.95, 0.3], b2: [-3.8, 1.6, 0.9], hipp: [HIPP.cx, 0.34, HIPP.cz - 0.6],
        planCorner: [-3.3, 0.05, 3.5], planDome: [A * 0.7, 0.06, A * 0.7], pier: [-A, 1.3, -1.35], arch: [0, YS + A + 0.1, -A], pend: [A * 0.86, YS + 1.15, -A * 0.86],
        ringN: [-0.6, RING + 0.2, -A - 0.05], halfE: [A + 0.9, YS + 1.2, -0.6], nave: [0, 0.05, -0.5], archW: [-A, YS + A + 0.1, 0], archE: [A, YS + A + 0.1, 0],
        city: [-9.5, 0.4, -4.5], woodMin: [-3.66, 3.9, 3.0], apse: [3.9, 1.0, 0.3], minSE: [3.95, 5.6, 3.9], obut: [2.75, 1.3, 3.9], blue: [BLUE.cx, 4.1, BLUE.cz],
        roundel: [-1.25, 2.95, -1.25], gallery: [1.2, 1.8, -3.3], unesco: [-15.2, 0.06, 3],
        mese: [-6.6, 0.06, -3.0], compassA: [-A, 0.05, A], compassB: () => [hingeM.position.x, hingeM.position.y, hingeM.position.z], fleet: [0, 0.06, -8.6], wall: [-12.5, 0.06, 1.0],
        fp1: [-3.6, 0.06, 1.45], fp2: [-4.6, 0.07, -1.9], fp3: [3.95, 0.08, 3.55], naveIn: [0, 0.6, -0.9], mosaic: [2.86, 3.05, -0.32],
      };
      const INK = '#1b1e22', pv = new THREE.Vector3();
      const px = (p, W, H) => { if (typeof p === 'function') p = p(); pv.set(p[0], p[1], p[2]).project(camera); return [(pv.x * 0.5 + 0.5) * W, (-pv.y * 0.5 + 0.5) * H]; };
      const halo = (ctx, text, x, y, lw = 6) => { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); ctx.fillStyle = INK; ctx.fillText(text, x, y); };
      function label(ctx, l, t, W, H) {
        const p = K.seg(t, l.at, l.at + 0.6), q = 1 - K.seg(t, l.out - 0.35, l.out); if (p <= 0 || q <= 0) return;
        ctx.globalAlpha = q;
        ctx.font = '700 50px "Inter"'; ctx.letterSpacing = '3px'; const wName = ctx.measureText(l.name).width;
        ctx.font = '500 38px "Inter"'; ctx.letterSpacing = '0px'; const wText = Math.max(wName, ctx.measureText(l.note).width), R = 25;
        const a = px(anchors[l.p], W, H), c = [K.clamp(a[0] + l.off[0], 60 + R, W - 60 - R - 18 - wText), K.clamp(a[1] + l.off[1], 60 + R, H - 190)];
        if (c[0] + R + 18 + wText > W - 560 && c[1] < 245) c[1] = 245;   // keep clear of the year block, top right
        const d = Math.max(1, Math.hypot(a[0] - c[0], a[1] - c[1])), ux = (a[0] - c[0]) / d, uy = (a[1] - c[1]) / d;
        const grow = K.ease.out(K.clamp(p / 0.45)), ex = a[0] - ux * (d - R) * grow, ey = a[1] - uy * (d - R) * grow;
        ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(a[0], a[1], 6, 0, 7); ctx.fill();
        const pop = K.ease.outBack(K.clamp((p - 0.35) / 0.4)); if (pop <= 0) { ctx.globalAlpha = 1; return; }
        ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.arc(c[0], c[1], R * pop, 0, 7); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
        ctx.globalAlpha = q * K.clamp((p - 0.45) / 0.3); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '600 30px "IBM Plex Mono"'; ctx.fillStyle = INK; ctx.fillText(String(l.n), c[0], c[1] + 2);
        const tx = c[0] + R + 18 - (1 - K.ease.out(K.clamp((p - 0.4) / 0.5))) * 14;
        ctx.textAlign = 'left'; ctx.font = '700 50px "Inter"'; ctx.letterSpacing = '3px'; halo(ctx, l.name, tx, c[1] + 2);
        ctx.font = '500 38px "Inter"'; ctx.letterSpacing = '0px'; halo(ctx, l.note, tx, c[1] + 50);
        ctx.globalAlpha = 1;
      }
      // dimension lines (31 m across, 55 m to the top) and the dashed profile of the old dome
      const dimLine = (ctx, a, b, text, p, W, H, side = 1) => {
        if (p <= 0) return;
        const A2 = px(a, W, H), B2 = px(b, W, H), e = [K.lerp(A2[0], B2[0], E.out(p)), K.lerp(A2[1], B2[1], E.out(p))];
        const dx = B2[0] - A2[0], dy = B2[1] - A2[1], dl = Math.hypot(dx, dy) || 1, nx = -dy / dl * 12, ny = dx / dl * 12;
        ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(A2[0], A2[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
        for (const q of [A2, p >= 1 ? B2 : null]) if (q) { ctx.beginPath(); ctx.moveTo(q[0] - nx, q[1] - ny); ctx.lineTo(q[0] + nx, q[1] + ny); ctx.stroke(); }
        if (text && p > 0.6) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * K.clamp((p - 0.6) / 0.3); ctx.font = '700 46px "Inter"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; halo(ctx, text, (A2[0] + B2[0]) / 2 + side * nx * 5.2, (A2[1] + B2[1]) / 2 + side * ny * 5.2, 10); ctx.globalAlpha = ga; }
      };
      const ruler = (ctx, t, W, H, yr) => {
        const x0 = 170, x1 = W - 170, y = H - 92, X = (v) => K.lerp(x0, x1, (v - RULER.y0) / (RULER.y1 - RULER.y0));
        ctx.globalAlpha = 0.9; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
        ctx.font = '600 34px "IBM Plex Mono"'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = INK;
        for (let v = 400; v <= 2000; v += 100) { const big = v % 400 === 0; ctx.beginPath(); ctx.moveTo(X(v), y - (big ? 10 : 5)); ctx.lineTo(X(v), y + (big ? 10 : 5)); ctx.stroke(); if (big) ctx.fillText(String(v), X(v), y + 18); }
        for (const er of ERAS) {
          const on = Math.max(...er.at.map((a) => K.seg(t, a, a + 0.4) * (1 - K.seg(t, a + (a > 300 ? 99 : 3.0), a + (a > 300 ? 99 : 3.6))))), xa = X(er.a), xb = X(Math.min(er.b, RULER.y1));
          ctx.globalAlpha = 0.9; ctx.fillStyle = on > 0 ? ACCENT : 'rgba(27,30,34,0.25)'; ctx.globalAlpha = 0.25 + 0.75 * on; ctx.fillRect(xa + 2, y - 22, xb - xa - 4, 8);
          if (on > 0) { ctx.globalAlpha = on; ctx.font = '600 34px "IBM Plex Mono"'; ctx.textBaseline = 'bottom'; ctx.fillStyle = INK; const last = er.b >= RULER.y1, small = xb - xa < 150 && !last; ctx.textAlign = last ? 'right' : 'center'; ctx.fillText(er.name, last ? x1 + 14 : Math.max(x0 + 60, (xa + xb) / 2), y - (small ? 72 : 30)); if (small) { ctx.fillRect((xa + xb) / 2 - 1, y - 68, 2, 42); } ctx.textAlign = 'center'; }
        }
        ctx.globalAlpha = 1;
        const mx = X(yr); ctx.fillStyle = ACCENT; ctx.beginPath(); ctx.arc(mx, y, 11, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
      };
      const yearNum = (s) => (s === 'TODAY' ? 2026 : parseInt(s, 10));
      // v2: in a breather the year counts up to the next date, arriving as the voice returns
      const rollAt = (t) => {
        for (const br of BREATHS) {
          if (t < br.t0 || t > br.t1 + 3) continue;
          let i = 0; for (let k = 0; k < YEARS.length; k++) if (YEARS[k][0] <= br.t0) i = k;
          const nx = YEARS[i + 1]; if (!nx || nx[0] < br.t1 || nx[0] > br.t1 + 12) return null;
          const a = yearNum(YEARS[i][1]), b = yearNum(nx[1]); if (!(b > a + 3) || /s$/.test(YEARS[i][1]) || t >= nx[0]) return null;
          return Math.round(K.lerp(a, b, seg(t, br.t0 + 1.5, br.t1, E.inOut)));
        }
        return null;
      };
      const yearAt = (t) => { const r = rollAt(t); if (r != null) return String(r); let v = YEARS[0][1]; for (const [a, y] of YEARS) if (t >= a) v = y; return v; };
      const yrTrack = K.track(YEARS.flatMap(([a, y], i) => (i === 0 ? [[a, yearNum(y)]] : [[a, yearNum(YEARS[i - 1][1])], [a + 0.8, yearNum(y), 'inOut']])).sort((p, q) => p[0] - q[0]));

      // ================================================================ 7. CAMERA: one slow continuous crane around the hill
      // keys: [azimuth deg (0 = from the south), elevation deg, distance, aim x, y, z, aperture]
      const CAM = [[0, [-28, 9, 25, 0, 3.8, 0, 0.16]], [B.hook.e, [-16, 22, 34, -0.3, 2.4, 0.4, 0.16]], [C('first', 'capital') + 1.0, [-6, 36, 46, -1.5, 0.4, 3.0, 0.15]], [C('first', 'great'), [-10, 27, 30, -0.5, 1.0, 0.2, 0.16]],
        [B.burn1.e, [0, 25, 27, -0.5, 1.1, 0.2, 0.15]], [C('second', 'hippodrome') - 1, [12, 32, 44, -4.0, 0.6, 4.6, 0.14]], [B.second.e, [18, 28, 36, -1.6, 1.0, 1.6, 0.15]],
        [C('justinian', 'anthemius'), [22, 44, 25, 0, 0.6, 0.2, 0.14]], [C('justinian', 'plan') - 1, [24, 52, 28, 0, 0.2, 0.2, 0.15]], [B.justinian.e, [22, 46, 29, 0, 0.6, 0.2, 0.15]], [C('build', 'inaug'), [10, 21, 33, 0, 2.6, 0, 0.16]],
        [B.build.e, [2, 15, 30, 0, 2.9, 0, 0.16]], [C('structure', 'piers'), [0, 9, 25, 0, 2.9, 0, 0.12]], [C('structure', 'dome'), [-10, 12, 23, 0, 3.4, 0, 0.12]],
        [B.structure.e, [7, 14, 25, 0, 3.0, 0, 0.12]], [C('collapse', 'collapsed'), [2, 8, 20, 0, 4.0, 0, 0.11]], [B.collapse.e, [-8, 12, 23, 0, 3.8, 0, 0.12]],
        [C('repairs', 'reinforced'), [14, 19, 30, 0, 2.9, 0, 0.14]], [BREATHS[4].t0 + 4, [24, 36, 48, 0, 0.6, -2.4, 0.15]], [C('crusade', 'sacked'), [30, 36, 48, -1.0, 0.8, -1.0, 0.15]], [B.crusade.e, [40, 26, 38, 0, 2.2, 0, 0.15]],
        [C('mosque', 'ottoman'), [8, 32, 50, -5.0, 0.6, 1.0, 0.15]], [C('mosque', 'minarets'), [32, 18, 34, 0, 2.6, 0.4, 0.15]], [C('blue', 'blue'), [14, 30, 54, 0.8, 1.6, 6.2, 0.14]], [C('blue', 'y1617') + 0.8, [10, 32, 54, 0.8, 1.6, 6.0, 0.14]],
        [C('blue', 'y1847') + 2.6, [-28, 9, 18.5, 0, 2.85, -0.7, 0.07]], [B.blue.e, [-32, 11, 19.5, 0, 2.9, -0.7, 0.07]], [C('museum', 'opened'), [-34, 26, 38, -3.6, 1.0, 1.6, 0.15]], [C('museum', 'unesco'), [-22, 48, 64, -0.5, 0.3, 2.5, 0.15]],
        [B.today.s + 3, [-34, 26, 42, -2.6, 1.4, 1.4, 0.15]], [B.close.s, [-26, 20, 36, 0, 2.4, 0.5, 0.16]], [C('close', 'three'), [-18, 52, 30, -0.4, 0.3, 0.1, 0.14]], [C('close', 'museum'), [-16, 30, 40, 0, 2.0, 1.2, 0.16]], [DURATION + 3, [-12, 27, 47, 0, 2.0, 2.4, 0.16]]];
      const cam = K.path(CAM);

      // ================================================================ 8. UPDATE: the whole scene at time t
      const H = { walls: 4.1, piers: 3.3, arches: RING + 0.25, pend: RING, ring: DOMEB, half: RING + 0.05, dome1: DOMEB + (A + 0.06) * 0.4, dome2: DOMEB + (A + 0.06) * 0.78, b1: 2.2, b2: 2.4, min: 6.1, obut: 2.3, blue: 6.5 };
      const hookShow = (t) => 1 - seg(t, T.hookOut[0], T.hookOut[1], E.inOut);           // today's building, shown in the hook
      const rise = (t, w, h, base = 0) => base + (h - base) * seg(t, w[0], w[1], E.inOut);   // cut height while building
      const frontK = (t, w) => (t > w[0] - 0.05 && t < w[1] + 0.35 ? 1 : 0) * (1 - seg(t, w[1], w[1] + 0.35));
      const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), col = new THREE.Color();
      const exists = (h) => (h <= 0.001 ? -1 : h);
      let api;
      api = {
        update(t) {
          const hk = hookShow(t), inHook = t < T.hookOut[1];
          const hookCut = (h) => (h + 0.3) * hk - 0.3 * (1 - hk);       // sinks fully below the board
          const hookFront = inHook && t > T.hookOut[0] ? 1 : 0;
          // the first two churches
          const b1h = t < T.b1.fall[0] ? rise(t, T.b1.build, H.b1) : H.b1 * (1 - seg(t, T.b1.fall[0], T.b1.fall[1], E.in));
          const b1live = t >= T.b1.build[0] && t < T.b1.fall[1];
          b1.set(b1live ? b1h : -1, frontK(t, T.b1.build), seg(t, T.b1.fire, T.b1.fire + 0.6), 0, 0, t);
          b1roof.set(b1live ? b1h : -1, frontK(t, T.b1.build), seg(t, T.b1.roofFire, T.b1.roofFire + 0.5), 0, 0, t);
          const b2live = t >= T.b2.build[0] && t < T.b2.clear[1], b2h = t < T.b2.fall[0] ? rise(t, T.b2.build, H.b2) : t < T.b2.clear[0] ? K.lerp(H.b2, 0.35, seg(t, T.b2.fall[0], T.b2.fall[1], E.in)) : K.lerp(0.35, -0.05, seg(t, T.b2.clear[0], T.b2.clear[1], E.in));
          const ember = 0.55 * seg(t, T.b2.fall[1] - 0.3, T.b2.fall[1]) * (1 - seg(t, T.b2.fall[1], T.b2.clear[0] + 0.3));   // the ruins smoulder
          b2.set(b2live ? b2h : -1, frontK(t, T.b2.build), Math.max(seg(t, T.b2.fire, T.b2.fire + 1.0) * (1 - seg(t, T.b2.fall[1] - 0.3, T.b2.fall[1])), ember), 0, 0, t);
          hipp.set(99, 0, 0, seg(t, T.hipp[0], T.hipp[0] + 0.4) * (1 - seg(t, T.hipp[1], T.hipp[1] + 0.8)), 0, t);
          const fireK = Math.max(seg(t, T.b1.fire, T.b1.fire + 0.6) * (1 - seg(t, T.b1.fall[1] - 0.4, T.b1.fall[1] + 0.3)), 0.6 * seg(t, T.b1.roofFire, T.b1.roofFire + 0.5) * (t < T.b1.fall[1] ? 1 : 0), seg(t, T.b2.fire, T.b2.fire + 1) * (1 - seg(t, T.b2.fall[1] - 0.5, T.b2.fall[1] + 0.3)), 0.45 * ember);
          fireLight.intensity = 9 * fireK * (0.85 + 0.15 * Math.sin(t * 11.0));
          // Justinian's church: either today's building (hook) or the build from 532, then the story of each part
          const J = t >= T.walls[0], built = (w, h) => (inHook ? hookCut(h) : J ? exists(rise(t, w, h)) : -1);
          const fr = (w) => (inHook ? hookFront : frontK(t, w));
          walls.set(built(T.walls, H.walls), fr(T.walls), 0, 0, 0, t);
          const hiK = (a) => seg(t, a, a + 0.35) * (1 - seg(t, T.hi.open + 0.2, T.hi.open + 0.8));
          const hiK1 = (a) => hiK(a) * (1 - seg(t, T.hi.dome, T.hi.dome + 0.6));   // piers, arches, pendentives hand over to the dome
          piers.set(built(T.walls, H.piers), fr(T.walls), 0, Math.max(hiK1(T.hi.piers), 0.9 * seg(t, T.reinforce[0], T.reinforce[0] + 0.3) * (1 - seg(t, T.reinforce[1] - 0.5, T.reinforce[1]))), 0, t);
          const archHi = hiK1(T.hi.arches);
          arches.set(built(T.arches, H.arches), fr(T.arches), 0, archHi, 0, t);
          const r989 = seg(t, T.r989[0], T.r989[0] + 0.3) * (1 - seg(t, T.r989[1] - 0.4, T.r989[1])), r1346 = seg(t, T.r1346[0], T.r1346[0] + 0.3) * (1 - seg(t, T.r1346[1] - 0.4, T.r1346[1]));
          archW.set(built(T.arches, H.arches), fr(T.arches), 0, Math.max(archHi, r989), 0, t);
          archE.set(built(T.arches, H.arches), fr(T.arches), 0, Math.max(archHi, r1346), 0, t);
          pend.set(built(T.arches, H.pend), fr(T.arches), 0, hiK1(T.hi.pend), 0, t);
          ring.set(built(T.ring, H.ring + 0.05), fr(T.ring), 0, Math.max(hiK(T.hi.circle) * (1 - seg(t, T.hi.dome, T.hi.dome + 0.5)), hiK(T.hi.windows)), 0, t);
          half.set(built(T.half, H.half), fr(T.half), 0, hiK(T.hi.half), 0, t);
          nave.set(inHook || J ? 99 : -1, 0, 0, seg(t, T.hi.open, T.hi.open + 0.4) * (1 - seg(t, B.structure.e + 0.2, B.structure.e + 0.8)), 0, t);
          // the domes: 537 rises shallow, falls in 558; 562 rises steeper and stays
          let d1 = -1, d1fire = 0;
          if (!inHook && J && t < T.dome1Fall[1]) {
            d1 = t < T.dome1Fall[0] ? rise(t, T.dome1, H.dome1, DOMEB - 0.02) : K.lerp(H.dome1, DOMEB - 0.02, seg(t, T.dome1Fall[0], T.dome1Fall[1], E.in));
            d1fire = seg(t, T.dome1Fall[0] - 0.2, T.dome1Fall[0] + 0.1);
            if (t < T.dome1[0]) d1 = -1;
          }
          dome1.set(d1, frontK(t, T.dome1), d1fire, hiK(T.hi.dome), 0, t);
          const d2h = inHook ? Math.min(hookCut(H.dome2 + 0.05), rise(t, T.hookDome, H.dome2 + 0.05, DOMEB - 0.02)) : t >= T.dome2[0] ? rise(t, T.dome2, H.dome2 + 0.05, DOMEB - 0.02) : -1;
          const d2hi = Math.max(r989 * 1, r1346 * 1, seg(t, T.close.dome, T.close.dome + 0.3) * (1 - seg(t, T.close.dome + 1.6, T.close.dome + 2.2)), 0.85 * seg(t, C('hook', 'dome') - L0, C('hook', 'dome') + 0.2) * (1 - seg(t, C('hook', 'survived'), C('hook', 'survived') + 0.6)));
          dome2.set(d2h, inHook ? Math.max(hookFront, frontK(t, T.hookDome)) : frontK(t, T.dome2), 0, d2hi, r989 > 0.01 ? -1 : r1346 > 0.01 ? 1 : 0, t);
          // Ottoman additions
          const mosqueEra = (t >= T.minarets[0] && t < T.hookOut[1] + 1e9) && !(t < B.mosque.s);
          MIN.forEach((P, i) => { const w = [T.minarets[0] + i * 0.55, T.minarets[0] + i * 0.55 + 1.3]; P.set(inHook ? hookCut(H.min) : t >= w[0] ? exists(rise(t, w, H.min)) : -1, inHook ? hookFront : frontK(t, w), 0, 0, 0, t); });
          woodMin.set(t >= T.woodMinaret[0] && t < T.woodMinaret[1] ? rise(t, [T.woodMinaret[0], T.woodMinaret[0] + 0.6], 4.3) * (1 - seg(t, T.woodMinaret[1] - 0.8, T.woodMinaret[1])) + 0.001 : -1, frontK(t, [T.woodMinaret[0], T.woodMinaret[0] + 0.6]), 0, seg(t, T.woodMinaret[0], T.woodMinaret[0] + 0.3) * (1 - seg(t, T.minarets[0], T.minarets[0] + 0.5)), 0, t);
          obut.set(inHook ? hookCut(H.obut) : t >= T.obut[0] ? exists(rise(t, T.obut, H.obut)) : -1, inHook ? hookFront : frontK(t, T.obut), 0, 0, 0, t);
          blue.set(t < T.blue[0] ? -1 : rise(t, T.blue, H.blue), frontK(t, T.blue), 0, 0, 0, t);
          roundels.set(-1);
          rdParts.forEach((P, i) => { const a = T.roundels[0] + i * 0.22; P.set(inHook || t >= a ? 99 : -1, 0, 0, inHook ? 0 : seg(t, a, a + 0.25) * (1 - seg(t, T.lid.close[0], T.lid.close[1])), 0, t); });
          // the section (south half away) and the lid (everything above the galleries away)
          const lid = seg(t, T.lid.open[0], T.lid.open[1], E.inOut) * (1 - seg(t, T.lid.close[0], T.lid.close[1], E.inOut));
          const secU = Math.max(lid, seg(t, T.section.open[0], T.section.open[1], E.inOut) * (1 - seg(t, T.section.close[0], T.section.close[1], E.inOut)));
          secS.constant = secU > 0 ? K.lerp(5.4, 0.0, secU) : 99;
          // v2 closing: the building is lifted off down to its floor plan ('three churches'), then grows back with the dome
          const closeU = seg(t, T.close.down[0], T.close.down[1], E.inOut) * (1 - seg(t, T.close.up[0], T.close.up[1], E.inOut));
          secTop.constant = closeU > 0 ? K.lerp(7, 0.3, closeU) : 99;
          // light through the windows (structure beat and the interior view), the mosaics uncovered and covered again
          const shK = (secS.constant < 1 ? 1 : 0) * Math.max(seg(t, T.shafts[0], T.shafts[0] + 0.8) * (1 - seg(t, T.shafts[1] - 1, T.shafts[1])), seg(t, T.lid.open[1] - 0.6, T.lid.open[1] + 0.6) * (1 - seg(t, T.lid.close[0] - 0.4, T.lid.close[0])));
          shaftM.opacity = 0.17 * shK; for (const m of shafts) m.visible = shK > 0.01;
          mos.set(inHook || J ? 99 : -1, 0, 0, seg(t, T.mosaics[0], T.mosaics[0] + 0.4) * (1 - seg(t, T.mosaics[1], T.mosaics[1] + 0.6)), 0, t);
          // the compass: stands up, draws the inner circle, opens wider, draws the outer one, then lies away
          const cOn = seg(t, T.geom.inner[0] - 1.2, T.geom.inner[0] - 0.4, E.out) * (1 - seg(t, T.geom.off - 0.2, T.geom.off + 0.4, E.in));
          compass.visible = cOn > 0.01;
          if (compass.visible) {
            const r = K.lerp(A, A * Math.SQRT2, seg(t, T.geom.inner[1], T.geom.outer[0], E.inOut)), th = 2 * Math.PI * (t < T.geom.outer[0] ? seg(t, ...T.geom.inner) : seg(t, ...T.geom.outer));
            const p0 = tB.set(0, 0.06, 0), p1 = tC.set(r * Math.cos(th), 0.06, r * Math.sin(th)), hh = Math.sqrt(Math.max(0.1, LEG * LEG - r * r / 4)) * cOn;
            const hinge = new THREE.Vector3((p0.x + p1.x) / 2, hh + 0.06, (p0.z + p1.z) / 2);
            hingeM.position.copy(hinge); between(legA, p0, hinge); between(legB, p1, hinge);
          }
          // finial: cross from 537 (in the hook: today's crescent), crescent after 1453
          const domeTopY = DOMEB + (A + 0.06) * (d2h > DOMEB + 0.1 ? 0.78 : 0.4);
          const topY = d2h > DOMEB + 0.1 ? Math.min(d2h, H.dome2) : d1 > DOMEB ? Math.min(d1, H.dome1) : -9;
          const domeComplete = d2h >= H.dome2 - 0.02 || (d1 >= H.dome1 - 0.01 && d1fire === 0);
          const showCross = !inHook && t >= T.cross && t < T.crescent && domeComplete && t < T.dome1Fall[0] - 0.05 || (!inHook && t >= T.dome2[1] && t < T.crescent);
          const showCres = (inHook && hk > 0.6 && t >= T.hookDome[1]) || (t >= T.crescent);
          const pop = (a) => K.clamp(E.outBack(K.clamp((t - a) / 0.35)), 0, 1.3);
          cross.visible = showCross; cres.visible = showCres;
          cross.position.set(0, domeTopY - 0.02, 0); cres.position.set(0, domeTopY - 0.02, 0);
          cross.scale.setScalar(t < T.dome2[1] ? pop(T.cross) : pop(T.dome2[1])); cres.scale.setScalar(inHook ? pop(T.hookDome[1]) : pop(T.crescent));
          if (secS.constant < 1 || secTop.constant < DOMEB) { cross.visible = cres.visible = cross.visible && secTop.constant > DOMEB; }
          // the city: burns in the Nika riot (centre), sacked in 1204
          HOUSES.forEach((h, i) => {
            const n1 = h.dist < 9.5 && h.k < 0.55 ? seg(t, T.city1[0] + h.k * 3.0, T.city1[0] + h.k * 3.0 + 0.4) * (1 - seg(t, T.city1[1] + h.k, T.city1[1] + h.k + 1.2)) : 0;
            const n2 = h.k > 0.45 ? seg(t, T.sack[0] + (h.k - 0.45) * 5, T.sack[0] + (h.k - 0.45) * 5 + 0.4) * (1 - seg(t, T.sack[1] - 1.5 + h.k, T.sack[1] + h.k)) : 0;
            const f = Math.max(n1, n2) * (0.8 + 0.2 * Math.sin(t * 9 + i));
            houses.setColorAt(i, col.set('#ffffff').lerp(accent, K.clamp(f)).multiplyScalar(1 + 0.9 * f));
          });
          houses.instanceColor.needsUpdate = true;
          // quake rings
          quake.forEach((m, i) => { const u = seg(t, T.quakes[i], T.quakes[i] + 1.6); m.visible = u > 0 && u < 1; m.scale.setScalar(3 + u * 9); m.material.opacity = 1 - u; });
          // visitors (1935) and worshippers (2020)
          const flows = [T.visitors, T.prayers]; let k = 0;
          for (const [f0, f1] of flows) {
            for (let j = 0; j < NDOT / 2; j++, k++) {
              const s = ((t - f0) * 0.9 + j * PLEN / (NDOT / 2)) % PLEN, on = t >= f0 && t < f1 + 1.5 && s <= (t - f0) * 0.9 && s < PLEN - 0.05 && !(t > f1 && s < (t - f1) * 0.9);
              const pnt = PATH.getPointAt(K.clamp(s / PLEN)); dots.setMatrixAt(k, m4.compose(ps.copy(pnt), q4, sc.setScalar(on ? 1 : 0)));
            }
          }
          dots.instanceMatrix.needsUpdate = true;
          // conduits
          let live = null;
          for (const r of runs) { const u = K.seg(t, r.t0, r.t1); r.u.uHead.value = u * 1.001; r.u.uTime.value = t; r.mesh.visible = t >= r.t0 && t < r.tOff; if (t >= r.t0 && t < r.t1 && !r.curve.closed) live = [r, u]; }
          if (live) { bead.position.copy(live[0].curve.getPointAt(live[1])); beadLight.position.copy(bead.position); beadLight.position.y += 0.4; }
          bead.visible = !!live; beadLight.intensity = live ? 1.2 : 0;
          // camera
          const c = cam(t), a = c[0] * Math.PI / 180, e = c[1] * Math.PI / 180, aim = [c[3], c[4], c[5]];
          K.look(camera, [aim[0] + c[2] * Math.sin(a) * Math.cos(e), aim[1] + c[2] * Math.sin(e), aim[2] + c[2] * Math.cos(a) * Math.cos(e)], aim);
          K.focus(camera, aim, c[6]);
        },
        overlay(ctx, t, W, H2) {
          camera.updateMatrixWorld();
          for (const l of LABELS) label(ctx, l, t, W, H2);
          // dimensions of the dome
          const dOn = 1 - seg(t, T.dims.off, T.dims.off + 0.4);
          if (t > T.dims.d31 && dOn > 0) { ctx.globalAlpha = dOn; dimLine(ctx, [-A - 0.06, RING - 0.2, 0.02], [A + 0.06, RING - 0.2, 0.02], '31 m', seg(t, T.dims.d31, T.dims.d31 + 0.7), W, H2, 1); ctx.globalAlpha = dOn; }
          if (t > T.dims.h55 && dOn > 0) { ctx.globalAlpha = dOn; dimLine(ctx, [3.75, 0.03, 0.02], [3.75, H.dome2, 0.02], '55 m', seg(t, T.dims.h55, T.dims.h55 + 0.8), W, H2, 1); ctx.globalAlpha = 1; }
          const sh = seg(t, T.shallow[0], T.shallow[0] + 0.6) * (1 - seg(t, T.shallow[1] - 0.4, T.shallow[1]));
          if (sh > 0) { ctx.globalAlpha = sh; dimLine(ctx, [A + 0.3, DOMEB, 0.02], [A + 0.3, H.dome1, 0.02], '', seg(t, T.shallow[0], T.shallow[0] + 0.6), W, H2, 1); ctx.globalAlpha = 1; }
          // the old dome's profile while the new one rises
          const op = seg(t, T.oldProfile[0], T.oldProfile[0] + 0.5) * (1 - seg(t, T.oldProfile[1] - 0.6, T.oldProfile[1]));
          if (op > 0) {
            ctx.globalAlpha = op; ctx.setLineDash([14, 10]); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath();
            for (let i = 0; i <= 48; i++) { const u = Math.PI * i / 48, p2 = px([-(A + 0.06) * Math.cos(u), DOMEB + (A + 0.06) * 0.4 * Math.sin(u), 0.02], W, H2); i ? ctx.lineTo(p2[0], p2[1]) : ctx.moveTo(p2[0], p2[1]); }
            ctx.stroke(); ctx.setLineDash([]); ctx.font = '500 34px "Inter"'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            const q = px([-(A + 0.1), DOMEB + 0.25, 0.02], W, H2); ctx.textAlign = 'right'; halo(ctx, 'dome of 537', q[0] - 24, q[1] - 6); ctx.globalAlpha = 1;
          }
          // title block, top right: what this is and the year
          const yr = yearAt(t), ta = 1;
          ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = INK; ctx.letterSpacing = '5px';
          ctx.font = '600 34px "IBM Plex Mono"'; ctx.globalAlpha = 0.75 * ta; ctx.fillText('HAGIA SOPHIA · ISTANBUL', W - 64, 86);
          ctx.letterSpacing = '0px'; ctx.font = '800 96px "Inter"'; ctx.globalAlpha = ta; ctx.fillText(yr, W - 60, 182);
          ctx.globalAlpha = 1;
          ruler(ctx, t, W, H2, rollAt(t) ?? yrTrack(t));
          // chapter caption, top left: drawn in during each breather, gone a little after the voice returns
          BREATHS.forEach((br, i) => {
            const p = seg(t, br.t0 + 0.8, br.t0 + 1.6), q = 1 - seg(t, br.t1 + 1.5, br.t1 + 2.2); if (p <= 0 || q <= 0) return;
            ctx.globalAlpha = q; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
            ctx.font = '600 30px "IBM Plex Mono"'; ctx.letterSpacing = '5px'; ctx.globalAlpha = 0.7 * q * p; ctx.fillStyle = INK; ctx.fillText('CHAPTER ' + (i + 1), 64, 86);
            ctx.letterSpacing = '0px'; ctx.font = '700 56px "Inter"'; ctx.globalAlpha = q * p;
            ctx.save(); ctx.beginPath(); ctx.rect(56, 96, 40 + 1100 * E.out(p), 90); ctx.clip(); halo(ctx, CHAPTERS[i], 62, 154, 8); ctx.restore();
            ctx.fillStyle = ACCENT; ctx.fillRect(64, 172, 90 * E.out(p), 5); ctx.globalAlpha = 1;
          });
        },
      };
      return api;
    },

    sound(k) {
      const R = K.rng('hagia-sound'), lab = (l) => l.at + 0.35;
      // v2 music: a quiet pad under the whole piece (a chord per chapter, ducked under the voice in the mix), swelling in
      // each breather; every breather also gets its own sound so no two feel the same
      const CH = [['D3', 'A3', 'F4', 'C5'], ['Bb2', 'F3', 'D4', 'A4'], ['C3', 'G3', 'E4', 'D5'], ['A2', 'E3', 'C4', 'G4'], ['G2', 'D3', 'Bb3', 'F4'], ['F2', 'C3', 'A3', 'E4'], ['Bb2', 'F3', 'D4', 'C5'], ['C3', 'G3', 'Eb4', 'Bb4'], ['D3', 'A3', 'F4', 'A4'], ['D3', 'A3', 'D4', 'F4']];
      const edges = [0, ...BREATHS.map((b) => b.t0), DURATION];
      for (let i = 0; i + 1 < edges.length; i++) {
        const t0 = edges[i], d = edges[i + 1] - t0 + 1.5, ch = CH[i % CH.length];
        ch.forEach((n, j) => k.tone(t0, { f: n, type: 'triangle', dur: d, gain: 0.022, a: 2.5, hold: d - 5, bus: 'music', filter: 'lowpass', f2: 1100, pan: (j - 1.5) * 0.35, verb: 0.35 }));
        k.tone(t0, { f: SOUND.hz(ch[0]) / 2, dur: d, gain: 0.035, a: 3, hold: d - 6, bus: 'music' });
      }
      BREATHS.forEach((br, i) => {
        const ch = CH[(i + 1) % CH.length], d = br.t1 - br.t0;
        ch.forEach((n, j) => k.tone(br.t0 + 0.2, { f: SOUND.hz(n) * 2, type: 'sine', dur: d, gain: 0.03, a: 2.4, hold: d - 4.6, bus: 'music', pan: (j - 1.5) * 0.4, verb: 0.5 }));
        [0, 1, 2, 3].forEach((j) => k.tone(br.t0 + 1.0 + j * 0.45, { f: SOUND.hz(ch[j]) * 2, type: 'triangle', dur: 1.6, gain: 0.05, a: 0.01, verb: 0.45, pan: -0.3 + j * 0.2 }));   // an arpeggio opens each chapter
      });
      // breather sounds, one per chapter
      const BR = BREATHS;
      k.play('whoosh', BR[0].t0 + 0.4, { dur: 3.2, top: 1200, gain: 0.5 });                                  // 1: today's building sinks
      k.noise(BR[1].t0, { dur: 9, color: 'pink', filter: 'lowpass', f: 700, gain: 0.05, a: 1, hold: 6 });      // 2: embers
      k.play('paper', BR[2].t0 + 3.5, { dur: 0.6, gain: 0.8 }); k.play('whoosh', BR[2].t0 + 3.6, { dur: 2.2, top: 2400, gain: 0.45 });   // 3: the page opens
      k.play('sparkle', BR[3].t0 + 1.2, { gain: 0.6, n: 7 });                                                // 4: light in the dome
      k.noise(BR[4].t0 + 1, { dur: 8.5, color: 'pink', filter: 'bandpass', f: [[0, 400], [4, 900], [8.5, 500]], q: 0.5, gain: 0.08, a: 2, hold: 4 });   // 5: the sea
      k.withMinor(() => { for (let x = BR[5].t0 + 1.5; x < BR[5].t1 - 0.3; x += 0.12) k.play('count', x, { gain: 0.35 }); });   // 6: the years count up
      k.withMinor(() => { for (let x = BR[6].t0 + 1.5; x < BR[6].t1 - 0.3; x += 0.12) k.play('count', x, { gain: 0.35 }); });   // 7: the years count up
      k.withMinor(() => { for (let x = BR[7].t0 + 1.5; x < BR[7].t1 - 0.3; x += 0.12) k.play('count', x, { gain: 0.35 }); });   // 8: the years count up
      k.play('bell', BR[8].t0 + 1.0, { f: 'D4', gain: 0.5 });                                                 // 9: the last chapter
      // hook: soft air on frame one; the eras tick in; the dome lands; the building sinks into the board
      k.noise(0, { dur: 2.4, color: 'pink', filter: 'bandpass', f: [[0, 1800], [2.4, 3800]], q: 1.2, gain: 0.05, a: 0.4, hold: 1.2, verb: 0.3 });
      k.play('riser', T.hookDome[0], { dur: T.hookDome[1] - T.hookDome[0], gain: 0.5 }); k.play('ding', T.hookDome[1], { f: 'D6', gain: 0.45 });
      ['cathedral', 'mosque1', 'museum', 'mosque2'].forEach((c, i) => k.play('ding', C('hook', c) - L0, { f: ['D5', 'F5', 'A5', 'D6'][i], gain: 0.4 }));
      k.play('thud', C('hook', 'dome') - L0, { gain: 0.7 });
      k.play('whoosh', T.hookOut[0], { dur: T.hookOut[1] - T.hookOut[0], top: 1400, gain: 0.55 });
      k.play('press', T.hookOut[1] - 0.2, { gain: 0.5 });
      // building in layers: a card tick per layer, a note when it is complete
      const layers = (w, n, f = 2200) => k.withMinor(() => { for (let i = 0; i < n; i++) k.play('tick', w[0] + (w[1] - w[0]) * i / n, { f: f + i * 60, gain: 0.5 }); });
      layers(T.b1.build, 10); k.play('ding', T.b1.build[1], { f: 'A5', gain: 0.45 });
      layers(T.b2.build, 10); k.play('ding', T.b2.build[1], { f: 'C6', gain: 0.45 });
      // fire: a crackle bed and random snaps; the fall is a low impact
      const fire = (t0, t1, g = 1) => {
        k.noise(t0, { dur: t1 - t0, color: 'pink', filter: 'lowpass', f: 900, gain: 0.07 * g, a: 0.6, hold: t1 - t0 - 1.4 });
        k.withMinor(() => { for (let x = t0; x < t1; x += 0.05 + R() * 0.16) k.noise(x, { dur: 0.012, filter: 'highpass', f: 2500 + R() * 2500, gain: 0.08 * g * (0.4 + R()), pan: R() - 0.5 }); });
      };
      fire(T.b1.roofFire, T.b1.fall[1] + 0.8, 0.7); k.play('impact', T.b1.fall[1] - 0.3, { gain: 0.8 });
      k.noise(T.hipp[0], { dur: 5.5, color: 'brown', filter: 'bandpass', f: 380, q: 0.7, gain: 0.12, a: 1.2, hold: 2.5 });   // the crowd
      k.play('whoosh', T.riotRun[0], { dur: T.riotRun[1] - T.riotRun[0], top: 2000, gain: 0.5 });
      fire(T.b2.fire, T.b2.fall[1] + 1.0); k.play('impact', T.b2.fall[1] - 0.3, { gain: 0.9 });
      // v2: the capital's skeleton, the geometry and the compass, the fleet, the conquest
      k.play('stroke', T.skeleton[0], { dur: T.skeleton[1] - T.skeleton[0], material: 'marker', gain: 0.6 });
      k.play('stroke', T.geom.square[0], { dur: T.geom.square[1] - T.geom.square[0], material: 'pencil', gain: 0.8 });
      k.play('stroke', T.geom.diag[0], { dur: T.geom.diag[1] - T.geom.diag[0], material: 'pencil', gain: 0.8 });
      k.play('tock', T.geom.inner[0] - 0.8, { f: 520, gain: 0.5 });
      k.play('stroke', T.geom.inner[0], { dur: T.geom.inner[1] - T.geom.inner[0], material: 'chalk', gain: 0.8 });
      k.play('stroke', T.geom.outer[0], { dur: T.geom.outer[1] - T.geom.outer[0], material: 'chalk', gain: 0.8 });
      k.play('whoosh', T.fleet[0], { dur: T.fleet[1] - T.fleet[0], top: 1500, gain: 0.45 });
      k.tone(T.fleet[0] + 1.0, { f: 'D3', type: 'sawtooth', dur: 2.2, gain: 0.05, a: 0.4, hold: 1.2, filter: 'lowpass', f2: 700, verb: 0.4 });   // a horn
      for (let i = 0; i < 6; i++) k.play('thud', T.conquest[0] + i * 0.42, { f: 90, gain: 0.55 });             // drums
      k.play('whoosh', T.conquest[0], { dur: T.conquest[1] - T.conquest[0], top: 1800, gain: 0.45 });
      k.play('sparkle', T.shafts[0] + 0.2, { gain: 0.5, n: 6 }); k.play('sparkle', T.lid.open[1], { gain: 0.5, n: 6 });
      [0, 1].forEach((i) => k.play('ding', T.mosaics[0] + i * 0.2, { f: ['E6', 'B6'][i], gain: 0.35 }));
      k.play('whoosh', T.close.down[0], { dur: T.close.down[1] - T.close.down[0], top: 1400, gain: 0.4 });
      k.play('riser', T.close.up[0], { dur: T.close.up[1] - T.close.up[0], gain: 0.45 });
      // the plan: a pencil draws the rectangle, then the circle
      k.play('stroke', T.plan.rect[0], { dur: T.plan.rect[1] - T.plan.rect[0], material: 'pencil', gain: 0.9 });
      k.play('stroke', T.plan.circle[0], { dur: T.plan.circle[1] - T.plan.circle[0], material: 'pencil', gain: 0.9 });
      // Justinian's build: a quick rhythm of brick knocks, a riser as the dome closes, the cross arrives
      k.withMinor(() => { for (let x = T.walls[0]; x < T.ring[1]; x += 0.32) k.play('tock', x, { f: 420 + 80 * Math.floor(R() * 4), gain: 0.45, pan: R() * 0.6 - 0.3 }); });
      k.play('riser', T.dome1[0], { dur: T.dome1[1] - T.dome1[0], gain: 0.6 });
      k.play('success', T.cross, { f: 'D6', gain: 0.45 });
      // the section opens like a page; every part that is named gets a knock; the windows sparkle
      k.play('paper', T.section.open[0], { dur: 0.5, gain: 0.8 }); k.play('whoosh', T.section.open[0], { dur: 1.4, top: 2400, gain: 0.45 });
      [T.hi.piers, T.hi.arches, T.hi.pend, T.hi.dome].forEach((t, i) => k.play('tock', t, { f: [300, 420, 560, 700][i], gain: 0.7 }));
      k.play('stroke', T.dims.d31, { dur: 0.7, material: 'pen' }); k.play('stroke', T.dims.h55, { dur: 0.8, material: 'pen' });
      k.play('sparkle', T.hi.windows, { gain: 0.8, n: 8 });
      k.tone(T.hi.half, { f: 'D3', dur: 1.6, gain: 0.08, a: 0.05, verb: 0.4 });
      k.play('success', T.hi.open, { f: 'A5', gain: 0.35 });
      // earthquakes, the fall of 558, the new dome of 562
      T.quakes.forEach((t) => { k.noise(t, { dur: 1.8, color: 'brown', filter: 'lowpass', f: 140, gain: 0.35, a: 0.08, hold: 0.6 }); k.play('thud', t, { f: 70, gain: 0.7 }); });
      k.play('impact', T.dome1Fall[0] + 0.5, { gain: 1.0 }); k.noise(T.dome1Fall[0] + 0.5, { dur: 1.6, color: 'pink', filter: 'bandpass', f: 1200, q: 0.6, gain: 0.12, verb: 0.3 });
      k.play('riser', T.dome2[0], { dur: T.dome2[1] - T.dome2[0], gain: 0.4 }); k.play('success', T.dome2[1], { f: 'D6', gain: 0.45 });
      // repairs: a short rumble at each date, knocks as it is reinforced, the section closes
      [T.r989[0], T.r1346[0]].forEach((t) => { k.noise(t, { dur: 1.0, color: 'brown', filter: 'lowpass', f: 160, gain: 0.22, a: 0.05, hold: 0.3 }); k.play('tock', t + 0.5, { f: 380, gain: 0.5 }); });
      [0, 0.3, 0.6].forEach((d) => k.play('press', T.reinforce[0] + d, { gain: 0.45 }));
      k.play('whoosh', T.section.close[0], { dur: 1.4, top: 1800, gain: 0.45 });
      // 1204: a low rumble and metal; 1261: a bell
      k.noise(T.sack[0], { dur: T.sack[1] - T.sack[0], color: 'brown', filter: 'bandpass', f: 300, q: 0.6, gain: 0.12, a: 1, hold: T.sack[1] - T.sack[0] - 2 });
      k.withMinor(() => { for (let x = T.sack[0] + 0.3; x < T.sack[1] - 1; x += 0.4 + R() * 0.7) k.play('tock', x, { f: 1400 + R() * 900, gain: 0.35, pan: R() - 0.5 }); });
      k.play('bell', C('crusade', 'y1261') - L0, { f: 'D5', gain: 0.5 });
      // 1453: the finial turns (a low bell, on the word), the minarets rise one by one, the buttresses press in
      k.play('bell', T.crescent, { f: 'A4', gain: 0.6 });
      k.play('tock', T.woodMinaret[0], { f: 520, gain: 0.5 });
      [0, 1, 2, 3].forEach((i) => k.play('riser', T.minarets[0] + i * 0.55, { dur: 1.2, gain: 0.35 }));
      k.play('press', T.obut[0] + 0.4, { gain: 0.5 }); k.play('press', T.obut[0] + 0.9, { gain: 0.45 });
      // the model crosses the square; the Blue Mosque rises
      k.play('whoosh', T.modelRun[0], { dur: T.modelRun[1] - T.modelRun[0], top: 2600, gain: 0.5 });
      k.play('riser', T.blue[0], { dur: T.blue[1] - T.blue[0], gain: 0.5 }); k.play('success', T.blue[1], { f: 'C6', gain: 0.45 });
      // the lid lifts; eight roundels pop in; the lid goes back
      k.play('whoosh', T.lid.open[0], { dur: 1.8, top: 2200, gain: 0.45 }); k.play('paper', T.lid.open[0] + 0.2, { gain: 0.6 });
      k.withMinor(() => { for (let i = 0; i < 8; i++) k.play('pop', T.roundels[0] + i * 0.22 + 0.1, { f: 520 + i * 45, gain: 0.6 }); });
      k.play('ding', T.roundels[0] + 8 * 0.22 + 0.2, { f: 'E6', gain: 0.4 });
      k.play('whoosh', T.lid.close[0], { dur: 1.3, top: 1600, gain: 0.4 });
      // visitors in 1935 and worshippers in 2020: light steps
      const steps = (w) => k.withMinor(() => { for (let x = w[0]; x < w[1]; x += 0.28 + R() * 0.12) k.play('tick', x, { f: 900 + R() * 500, gain: 0.25, pan: -0.4 + R() * 0.3 }); });
      steps(T.visitors); steps(T.prayers);
      k.play('stroke', T.unesco[0], { dur: T.unesco[1] - T.unesco[0], material: 'marker', gain: 0.7 }); k.play('success', T.unesco[1], { f: 'D6', gain: 0.4 });
      k.play('bell', C('today', 'prayers') - L0, { f: 'D4', gain: 0.55 });
      // closing: the old footprints are drawn, the dome pulses, the eras ring in
      k.play('stroke', T.close.footprints, { dur: 1.4, material: 'marker', gain: 0.7 });
      k.play('thud', T.close.dome, { f: 90, gain: 0.5 });
      ERAS.forEach((er, i) => k.play('ding', er.at[1], { f: ['D5', 'F5', 'A5', 'D6'][i], gain: 0.45 }));
      k.play('success', B.close.e + 0.3, { f: 'D6', gain: 0.35 });
      // every label lands with a small pop
      k.withMinor(() => LABELS.forEach((l, i) => k.play('pop', lab(l), { gain: 0.35, f: 520 + (l.n - 1) * 40 })));
    },
  });
