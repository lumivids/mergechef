  // ---------------------------------------------------------------- content (change this block for a new topic)
  // Hagia Sophia, 360 -> today, told on one white site board. 1 world unit = 10 m. x = east, z = south, y = up.
  // BEATS (above) come from the recorded narration: s/e = first word start / last word end, cue = word start times.
  // Word times are estimated from the pauses in the recording (no transcript timestamps yet): replace BEATS with real
  // word timestamps and everything below follows, because every move reads its time from here.
  const ACCENT = '#ff6a00';          // the ONE colour: the thing being explained (construction front, fire, the part named)
  const GOLD = '#e3bd52';            // channel rule: gold only for the cross / crescent finial on the dome
  // 8-minute cut: a breather of GAP seconds is inserted into the voiceover at each chapter pause (GAPS, in the
  // recording's own time, all inside silences). The video's voiceover file (hagia_voice_8min.wav) has these silences
  // inserted, and every BEATS time below is shifted to match it. Re-recording = new BEATS + new GAPS, nothing else.
  const GAP = 9.6;
  const GAPS = [31.78, 88.83, 152.32, 188.52, 241.0, 259.5, 321.9, 353.81, 374.66];
  const SHIFT = (t) => t + GAP * GAPS.filter((g) => g < t).length;
  for (const b of BEATS) { b.s = SHIFT(b.s); b.e = SHIFT(b.e); for (const k in b.cue) b.cue[k] = SHIFT(b.cue[k]); }
  const BREATHS = GAPS.map((g) => ({ t0: SHIFT(g), t1: SHIFT(g) + GAP }));   // where the breathers sit in video time
  // the chapter each breather opens (small caption, top left)
  const CHAPTERS = ['Three churches on one hill', 'Justinian’s gamble', 'The secret of the dome', 'The dome falls', 'Crusaders', 'The mosque', 'Museum', 'A mosque again', 'Fifteen centuries'];
  const B = Object.fromEntries(BEATS.map((b) => [b.id, b]));
  const C = (id, k) => B[id].cue[k];
  const L0 = 0.15;                   // visuals lead the word by this much (never lag)
  const DURATION = Math.ceil((B.close.e + 1.0) * 10) / 10;

  // When each part of the model exists, is built, burns or is named. [t, value] keys, read by K.track.
  const T = {
    hookDome: [0, 2.4],                                                 // v2: the dome rises on frame one
    hookOut: [B.hook.e + 0.8, B.hook.e + 4.6],
    skeleton: [C('first', 'constantinople') - L0, C('first', 'capital') + 1.6],   // v2: the capital's street, hippodrome and palace draw in                       // today's building sinks into the board in the pause
    b1: { build: [C('first', 'great') - 0.4, C('first', 'y360') + 0.3], roofFire: C('burn1', 'burns') - L0, fire: C('burn1', 'y404') - L0, fall: [B.burn1.e - 1.6, B.burn1.e + 0.4] },
    b2: { build: [C('second', 'second') - 0.3, C('second', 'y415') + 0.4], fire: C('second', 'flames') - 3.6, fall: [B.second.e - 1.4, B.second.e + 0.8], clear: [C('justinian', 'weeks') - L0, C('justinian', 'feb532') + 0.6] },   // v2: ruins smoulder through the breather, cleared 'weeks later'
    geom: { square: [C('justinian', 'anthemius') - L0, C('justinian', 'anthemius') + 1.3], diag: [C('justinian', 'isidore') - L0, C('justinian', 'isidore') + 1.1], inner: [C('justinian', 'math') - L0, C('justinian', 'math') + 1.8], outer: [C('justinian', 'geometry') - L0, C('justinian', 'geometry') + 1.9], off: C('justinian', 'plan') - L0 },
    hipp: [C('second', 'hippodrome') - L0, C('second', 'flames') - 4.0],
    riotRun: [C('second', 'flames') - 4.2, C('second', 'flames') - 0.6],
    city1: [C('second', 'flames') - 4.0, B.second.e + 0.6],          // the centre burns in the Nika riot
    plan: { rect: [C('justinian', 'plan') - L0, C('justinian', 'dome') - L0], circle: [C('justinian', 'dome') - L0, C('justinian', 'rect') + 0.6], off: C('build', 'walls') },
    walls: [B.build.s - L0, C('build', 'walls') + 0.4],
    arches: [C('build', 'walls') - 1.4, C('build', 'domeword') + 1.2],
    half: [C('build', 'domeword') - 0.6, C('build', 'speed') - 0.2],
    ring: [C('build', 'domeword') - 0.2, C('build', 'speed') + 0.4],
    dome1: [C('build', 'speed') - 1.6, C('build', 'speed') + 1.3],
    cross: C('build', 'inaug') - L0,
    section: { open: [BREATHS[2].t0 + 3.5, BREATHS[2].t1 + 0.2], close: [C('repairs', 'reinforced') - L0, C('repairs', 'reinforced') + 1.4] },
    hi: { piers: C('structure', 'piers') - L0, arches: C('structure', 'arches') - L0, pend: C('structure', 'pendentives') - L0, circle: C('structure', 'circle') - L0, dome: C('structure', 'dome') - L0, windows: C('structure', 'windows') - L0, half: C('structure', 'halfdomes') - L0, open: C('structure', 'open') - L0, off: B.collapse.s - 0.2 },
    dims: { d31: C('structure', 'm31') - L0, h55: C('structure', 'm50') - L0, off: C('structure', 'windows') - 0.6 },
    shafts: [C('structure', 'windows') - L0, BREATHS[3].t1],             // v2: light through the 40 windows
    shallow: [C('collapse', 'shallow') - L0, C('collapse', 'collapsed') - 0.4],   // v2: a dimension shows how shallow the first dome was
    quakes: [C('collapse', 'y553') - L0, C('collapse', 'y557') - L0],
    dome1Fall: [C('collapse', 'collapsed') - L0, C('collapse', 'collapsed') + 1.1],
    dome2: [C('collapse', 'isidore') - L0, C('collapse', 'taller') + 0.5],
    oldProfile: [C('collapse', 'steeper') - L0, B.repairs.s],
    r989: [C('repairs', 'y989') - L0, C('repairs', 'y994') + 0.6],
    r1346: [C('repairs', 'y1346') - L0, C('repairs', 'reinforced') - 0.2],
    reinforce: [C('repairs', 'reinforced') - L0, C('repairs', 'seville') - 0.4],
    fleet: [BREATHS[4].t0 + 1.2, C('crusade', 'sacked') - L0],          // v2: the crusader fleet comes in from the Golden Horn
    sack: [C('crusade', 'sacked') - L0, C('crusade', 'latin') + 0.5],
    conquest: [C('mosque', 'ottoman') - L0, C('mosque', 'took') + 0.8],   // v2: the Ottoman army comes in from the land walls
    crescent: C('mosque', 'became') - L0,
    woodMinaret: [C('mosque', 'wooden') - L0, C('mosque', 'minarets') + 1.0],
    minarets: [C('mosque', 'minarets') - L0, C('mosque', 'buttresses') + 0.2],
    obut: [C('mosque', 'buttresses') - L0, C('mosque', 'buttresses') + 1.6],
    modelRun: [C('mosque', 'model') - L0, C('blue', 'blue') - 0.2],
    blue: [C('blue', 'blue') - L0, C('blue', 'y1617') + 0.4],
    lid: { open: [C('blue', 'y1847') - L0, C('blue', 'y1847') + 2.2], close: [B.blue.e + 0.1, B.museum.s - 0.1] },   // v2: opens the section again, for an interior view
    mosaics: [C('blue', 'uncovered') - L0, C('blue', 'covering') - L0],
    roundels: [C('blue', 'eight') - L0, C('blue', 'nave') + 0.3],
    visitors: [C('museum', 'opened') - L0, C('museum', 'y1985') - 0.5],
    unesco: [C('museum', 'unesco') - 2.7, C('museum', 'unesco') + 0.6],
    prayers: [C('today', 'prayers') - L0, C('today', 'visitors') + 1.0],
    close: { footprints: C('close', 'three') - L0, dome: C('close', 'dome') - L0, down: [C('close', 'centuries') + 0.6, C('close', 'three') + 0.2], up: [C('close', 'dome') - L0, C('close', 'rose') + 0.9] },
  };

  // The big year in the corner and the marker on the ruler: [time, year shown]
  const YEARS = [[0, 'TODAY'], [B.hook.e + 4.6, '300s'], [C('first', 'y360') - L0, '360'], [C('burn1', 'y404') - L0, '404'], [C('second', 'y415') - L0, '415'], [C('second', 'y532') - L0, '532'],
    [C('build', 'y537') - L0, '537'], [C('collapse', 'y553') - L0, '553'], [C('collapse', 'y557') - L0, '557'], [C('collapse', 'collapsed') - L0, '558'], [C('collapse', 'isidore') - L0, '562'],
    [C('repairs', 'y989') - L0, '989'], [C('repairs', 'y994') - L0, '994'], [C('repairs', 'y1346') - L0, '1346'], [C('crusade', 'y1204') - L0, '1204'], [C('crusade', 'y1261') - L0, '1261'],
    [C('mosque', 'y1453') - L0, '1453'], [C('mosque', 'minarets') - L0, '1500s'], [C('blue', 'y1609') - L0, '1609'], [C('blue', 'y1617') - L0, '1617'], [C('blue', 'y1847') - L0, '1847'],
    [C('museum', 'y1934') - L0, '1934'], [C('museum', 'feb1935') - L0, '1935'], [C('museum', 'y1985') - L0, '1985'], [C('today', 'y2020') - L0, '2020'], [B.close.s - L0, 'TODAY']];
  const RULER = { y0: 300, y1: 2030 };
  const ERAS = [   // the bars on the ruler; `at` = when the bar is named in the hook and in the closing line
    { name: 'CHURCH', a: 360, b: 1453, at: [C('hook', 'cathedral') - L0, C('close', 'cathedral') - L0] },
    { name: 'MOSQUE', a: 1453, b: 1934, at: [C('hook', 'mosque1') - L0, C('close', 'mosque1') - L0] },
    { name: 'MUSEUM', a: 1934, b: 2020, at: [C('hook', 'museum') - L0, C('close', 'museum') - L0] },
    { name: 'MOSQUE', a: 2020, b: 2030, at: [C('hook', 'mosque2') - L0, C('close', 'mosque2') - L0] },
  ];

  // Labels: numbered within each beat, drawn in at `at` (on the word), gone at `out`. `p` names an anchor on the model
  // (set in build), `off` is where the label sits in pixels from it.
  const LABELS = [
    { p: 'domeTop', name: 'LARGEST CHURCH', note: 'for almost 1,000 years', at: C('hook', 'largest') - L0, out: C('hook', 'cathedral') + 3.2, off: [150, -120] },
    { p: 'dome', name: 'THE DOME', note: 'fell in 558, rose again', at: C('hook', 'dome') - L0, out: C('hook', 'name') - 0.6, off: [-520, -150] },
    { p: 'west', name: 'HAGIA SOPHIA', note: '“Holy Wisdom”', at: C('hook', 'name') - L0, out: B.hook.e, off: [-420, 160] },

    { p: 'mese', name: 'CONSTANTINOPLE', note: 'new capital of Rome', at: C('first', 'constantinople') - L0, out: C('first', 'hill') - 0.3, off: [-200, -230] },
    { p: 'palace', name: 'GREAT PALACE', note: 'the emperor’s home', at: C('first', 'hill') + 0.4, out: C('first', 'called') - 0.3, off: [-250, -230] },
    { p: 'b1', name: 'FIRST CHURCH', note: 'dedicated 360', at: C('first', 'y360') - L0, out: B.first.e - 0.4, off: [-480, -200] },
    { p: 'b1roof', name: 'WOODEN ROOF', note: 'a long basilica', at: C('first', 'wooden') - L0, out: C('burn1', 'burned') + 0.3, off: [180, -190] },
    { p: 'b1', name: '404', note: 'burned in riots', at: C('burn1', 'y404') - L0, out: B.burn1.e + 0.6, off: [-460, -150] },

    { p: 'b2', name: 'SECOND CHURCH', note: 'dedicated 415', at: C('second', 'y415') - L0, out: C('second', 'hippodrome') - 0.3, off: [-470, -210] },
    { p: 'hipp', name: 'HIPPODROME', note: 'Blues and Greens', at: C('second', 'hippodrome') - L0, out: C('second', 'flames') - 0.5, off: [-120, -260] },
    { p: 'b2', name: 'NIKA RIOT', note: 'January 532', at: C('second', 'nika') - L0, out: B.second.e + 0.7, off: [200, -230] },

    { p: 'compassA', name: 'ANTHEMIUS', note: 'a mathematician', at: C('justinian', 'anthemius') - L0, out: T.geom.off - 0.3, off: [-520, -140] },
    { p: 'compassB', name: 'ISIDORE', note: 'geometry, mechanics', at: C('justinian', 'isidore') - L0, out: T.geom.off - 0.3, off: [160, -200] },
    { p: 'planCorner', name: 'A RECTANGLE', note: 'the church below', at: C('justinian', 'plan') - L0, out: B.justinian.e + 0.6, off: [-470, 130] },
    { p: 'planDome', name: 'A VAST DOME', note: 'over it', at: C('justinian', 'dome') - L0, out: B.justinian.e + 0.6, off: [150, -230] },

    { p: 'west', name: '10,000 WORKERS', note: 'brick and thick mortar', at: C('build', 'workers') - L0, out: C('build', 'dec537') - 0.4, off: [-480, -150] },
    { p: 'domeTop', name: '27 DEC 537', note: 'inaugurated', at: C('build', 'dec537') - L0, out: C('build', 'y632') - 0.4, off: [170, -110] },
    { p: 'west', name: '5 YEARS 10 MONTHS', note: 'Cologne: 632 years', at: C('build', 'five') - L0, out: B.build.e - 0.3, off: [-560, 150] },

    { p: 'pier', name: 'PIERS', note: 'four, massive', at: T.hi.piers, out: T.hi.dome - 0.1, off: [-430, 120] },
    { p: 'arch', name: 'ARCHES', note: 'four, one per side', at: T.hi.arches, out: T.hi.dome - 0.1, off: [-470, -140] },
    { p: 'pend', name: 'PENDENTIVES', note: 'square → circle', at: T.hi.pend, out: T.hi.dome - 0.1, off: [260, 40] },
    { p: 'domeTop', name: 'DOME', note: '≈31 m across', at: T.hi.dome, out: T.hi.open, off: [190, -110] },
    { p: 'ringN', name: '40 WINDOWS', note: 'the dome floats on light', at: T.hi.windows, out: T.hi.open, off: [-520, -170] },
    { p: 'halfE', name: 'HALF-DOMES', note: 'east and west, take the push', at: T.hi.half, out: T.hi.open, off: [180, 120] },
    { p: 'nave', name: 'NO COLUMNS', note: 'one open space', at: T.hi.open, out: B.structure.e + 0.6, off: [-180, 200] },

    { p: 'domeTop', name: 'TOO SHALLOW', note: 'the dome of 537', at: C('collapse', 'shallow') - L0, out: C('collapse', 'collapsed') - 0.5, off: [170, -130] },
    { p: 'domeTop', name: 'COLLAPSE', note: '7 May 558', at: C('collapse', 'collapsed') - L0, out: C('collapse', 'isidore') - 0.3, off: [170, -130] },
    { p: 'domeTop', name: 'NEW DOME', note: 'steeper, ribbed, taller', at: C('collapse', 'steeper') - L0, out: B.collapse.e + 0.4, off: [170, -130] },

    { p: 'archW', name: 'EARTHQUAKE', note: '989 · Trdat repairs', at: C('repairs', 'y989') - L0, out: C('repairs', 'y1346') - 0.4, off: [-470, -170] },
    { p: 'archE', name: '1346', note: 'part of the dome falls', at: C('repairs', 'y1346') - L0, out: C('repairs', 'seville') - 0.3, off: [170, -170] },
    { p: 'domeTop', name: 'LARGEST CATHEDRAL', note: 'until Seville, 1520', at: C('repairs', 'seville') - L0, out: B.repairs.e + 0.5, off: [170, -120] },

    { p: 'fleet', name: 'FOURTH CRUSADE', note: 'by sea, 1204', at: C('crusade', 'y1204') - L0, out: C('crusade', 'sacked') - 0.3, off: [-200, -210] },
    { p: 'city', name: 'SACKED', note: 'the city is looted', at: C('crusade', 'sacked') - L0, out: C('crusade', 'looted') - 0.3, off: [-200, -230] },
    { p: 'west', name: 'LATIN CATHEDRAL', note: '1204–1261', at: C('crusade', 'latin') - L0, out: C('crusade', 'y1261') - 0.2, off: [-470, -160] },
    { p: 'west', name: '1261', note: 'back to the Byzantines', at: C('crusade', 'y1261') - L0, out: B.crusade.e + 0.6, off: [-470, -160] },

    { p: 'wall', name: 'CONQUEST', note: '29 May 1453 · Mehmed II', at: C('mosque', 'ottoman') - L0, out: C('mosque', 'became') - 0.3, off: [60, -220] },
    { p: 'domeTop', name: 'MOSQUE', note: 'from 1453', at: C('mosque', 'became') - L0, out: C('mosque', 'minarets') - 0.4, off: [170, -120] },
    { p: 'woodMin', name: 'WOODEN MINARET', note: 'the first one', at: C('mosque', 'wooden') - L0, out: C('mosque', 'minarets') - 0.4, off: [-470, -200] },
    { p: 'apse', name: 'MIHRAB', note: 'inside, facing Mecca', at: C('mosque', 'mihrab') - L0, out: C('mosque', 'minarets') - 0.4, off: [150, 150] },
    { p: 'minSE', name: 'MINARETS', note: 'one at each corner', at: C('mosque', 'minarets') - L0, out: B.mosque.e - 0.2, off: [120, 60] },
    { p: 'obut', name: 'BUTTRESSES', note: 'to hold the old walls', at: C('mosque', 'buttresses') - L0, out: B.mosque.e - 0.2, off: [-430, 130] },

    { p: 'blue', name: 'BLUE MOSQUE', note: '1609–1617', at: C('blue', 'blue') - L0, out: C('blue', 'y1847') - 0.4, off: [180, -230] },
    { p: 'naveIn', name: 'FOSSATI', note: 'restoration, 1847–49', at: C('blue', 'fossati') - L0, out: C('blue', 'uncovered') - 0.3, off: [-470, 160] },
    { p: 'mosaic', name: 'MOSAICS', note: 'uncovered, drawn, covered', at: C('blue', 'uncovered') - L0, out: C('blue', 'eight') - 0.3, off: [170, -170] },
    { p: 'roundel', name: '8 ROUNDELS', note: 'calligraphy, still there', at: C('blue', 'eight') - L0, out: B.blue.e + 0.8, off: [190, -200] },

    { p: 'west', name: 'MUSEUM', note: 'opened 1 Feb 1935', at: C('museum', 'opened') - L0, out: C('museum', 'whittemore') - 0.4, off: [-470, -170] },
    { p: 'gallery', name: 'MOSAICS UNCOVERED', note: 'Whittemore, from the 1930s', at: C('museum', 'whittemore') - L0, out: C('museum', 'y1985') - 0.3, off: [-620, -150] },
    { p: 'unesco', name: 'UNESCO', note: 'World Heritage, 1985', at: C('museum', 'unesco') - L0, out: B.museum.e + 0.6, off: [-160, -220] },

    { p: 'west', name: '10 JULY 2020', note: 'court annuls the 1934 decision', at: C('today', 'jul10') - L0, out: C('today', 'prayers') - 0.4, off: [-480, -170] },
    { p: 'west', name: '24 JULY 2020', note: 'Friday prayers again', at: C('today', 'prayers') - L0, out: B.today.e + 0.4, off: [-480, -170] },
    { p: 'gallery', name: 'MOSAICS', note: 'curtained during prayers', at: C('today', 'curtains') - L0, out: B.today.e + 0.6, off: [170, -200] },
    { p: 'fp1', name: '360', note: 'first church', at: C('close', 'three') - L0, out: C('close', 'dome') - 0.3, off: [-430, 150] },
    { p: 'fp2', name: '415', note: 'second church', at: C('close', 'three') + 0.25, out: C('close', 'dome') - 0.3, off: [-470, -190] },
    { p: 'fp3', name: '537', note: 'Justinian’s', at: C('close', 'three') + 0.5, out: C('close', 'dome') - 0.3, off: [200, -170] },
  ];
  // number the labels within each beat
  { let last = null, n = 0; for (const l of LABELS) { const b = BEATS.find((x) => l.at >= x.s - 1.5 && l.at <= x.e + 1.5) || {}; if (b.id !== last) { last = b.id; n = 0; } l.n = ++n; } }
