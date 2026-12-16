// Echo Gallery paintings.
//
// Each scene is a painter function: paint(g, side, t) draws one panel in
// local coordinates (PANEL_W x PANEL_H). side 0 is the Original, side 1 is
// the Echo. The two calls run the exact same code; only the handful of
// details listed in the scene's `diffs` branch on `side`, so everything
// else is pixel-identical by construction. t is seconds, for gentle
// animation (twinkles, drifting smoke, bubbling brew); seeded pseudo
// randomness keeps star fields and book spines stable between frames.

export const PANEL_W = 588;
export const PANEL_H = 528;

// Deterministic little random source (mulberry32) for scenery scatter.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- small drawing vocabulary -------------------------------------------

function disc(g, x, y, r, fill) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}

function ellipse(g, x, y, rx, ry, fill, rot = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}

function box(g, x, y, w, h, fill) {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
}

function rbox(g, x, y, w, h, r, fill) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
}

function poly(g, pts, fill) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

function stroke(g, pts, color, width, cap = 'round') {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = cap;
  g.lineJoin = 'round';
  g.stroke();
}

function vgrad(g, y0, y1, stops) {
  const grad = g.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  return grad;
}

function glow(g, x, y, r, color) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

// Four-point sparkle star.
function sparkle(g, x, y, r, fill, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  poly(g, [
    [x, y - r], [x + r * 0.22, y - r * 0.22], [x + r, y], [x + r * 0.22, y + r * 0.22],
    [x, y + r], [x - r * 0.22, y + r * 0.22], [x - r, y], [x - r * 0.22, y - r * 0.22],
  ], fill);
  g.restore();
}

function starField(g, seed, count, maxY, t) {
  const rnd = seeded(seed);
  for (let i = 0; i < count; i++) {
    const x = rnd() * PANEL_W;
    const y = rnd() * maxY;
    const r = 0.7 + rnd() * 1.7;
    const tw = 0.55 + 0.45 * Math.sin(t * (1 + rnd() * 2) + i * 1.7);
    g.globalAlpha = 0.35 + 0.6 * tw;
    disc(g, x, y, r, '#f4ecd2');
  }
  g.globalAlpha = 1;
}

function pine(g, x, baseY, h, color) {
  box(g, x - 3, baseY - h * 0.16, 6, h * 0.16, '#3a2a1c');
  for (let i = 0; i < 3; i++) {
    const w = h * (0.42 - i * 0.1);
    const y = baseY - h * (0.12 + i * 0.26);
    poly(g, [[x - w / 2, y], [x + w / 2, y], [x, y - h * 0.42]], color);
  }
}

function cloud(g, x, y, s, fill, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  ellipse(g, x, y, 46 * s, 17 * s, fill);
  ellipse(g, x - 30 * s, y + 5 * s, 30 * s, 13 * s, fill);
  ellipse(g, x + 32 * s, y + 5 * s, 32 * s, 14 * s, fill);
  ellipse(g, x + 2 * s, y - 11 * s, 30 * s, 16 * s, fill);
  g.restore();
}

function bird(g, x, y, s, color) {
  stroke(g, [[x - 11 * s, y], [x - 3 * s, y - 6 * s], [x, y - 1 * s]], color, 2.4 * s);
  stroke(g, [[x, y - 1 * s], [x + 4 * s, y - 7 * s], [x + 12 * s, y - 2 * s]], color, 2.4 * s);
}

function label(g, text, x, y, size, color, align = 'center', font = 'Georgia, serif') {
  g.fillStyle = color;
  g.font = `${size}px ${font}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(text, x, y);
}

// ---- 1. The Observatory --------------------------------------------------

function paintObservatory(g, side, t) {
  box(g, 0, 0, PANEL_W, PANEL_H, vgrad(g, 0, PANEL_H, [
    [0, '#0a1230'], [0.45, '#16264f'], [0.75, '#274b63'], [1, '#1d3a3a'],
  ]));
  // Milky way band.
  g.save();
  g.translate(240, 120);
  g.rotate(-0.5);
  const mw = g.createLinearGradient(0, -70, 0, 70);
  mw.addColorStop(0, 'rgba(190,205,255,0)');
  mw.addColorStop(0.5, 'rgba(190,205,255,0.16)');
  mw.addColorStop(1, 'rgba(190,205,255,0)');
  g.fillStyle = mw;
  g.fillRect(-420, -70, 840, 140);
  g.restore();
  starField(g, 1101, 150, 360, t);

  // Saturn, upper left — its ring changes colour in the Echo. (diff)
  glow(g, 92, 148, 52, 'rgba(240,205,140,0.20)');
  disc(g, 92, 148, 21, '#e8c88f');
  ellipse(g, 92, 142, 15, 6, '#d9b374');
  g.save();
  g.translate(92, 148);
  g.rotate(-0.32);
  g.beginPath();
  g.ellipse(0, 0, 40, 11, 0, 0, Math.PI * 2);
  g.strokeStyle = side === 0 ? '#f2d492' : '#e58bb1';
  g.lineWidth = 6;
  g.stroke();
  g.beginPath();
  g.ellipse(0, 0, 48, 14, 0, 0, Math.PI * 2);
  g.strokeStyle = side === 0 ? 'rgba(242,212,146,0.45)' : 'rgba(229,139,177,0.45)';
  g.lineWidth = 3;
  g.stroke();
  g.restore();

  // Shooting star — only the Original caught it. (diff)
  if (side === 0) {
    const grad = g.createLinearGradient(196, 66, 128, 116);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(1, '#ffffff');
    g.strokeStyle = grad;
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(196, 66);
    g.lineTo(128, 116);
    g.stroke();
    sparkle(g, 124, 119, 9, '#ffffff');
  }

  // Moon, upper right — crescent in the Original, full in the Echo. (diff)
  glow(g, 498, 74, 74, 'rgba(245,230,180,0.28)');
  disc(g, 498, 74, 34, '#f6ead0');
  disc(g, 486, 64, 6, 'rgba(203,186,150,0.55)');
  disc(g, 510, 88, 4.5, 'rgba(203,186,150,0.5)');
  disc(g, 494, 92, 3.5, 'rgba(203,186,150,0.45)');
  if (side === 0) disc(g, 520, 60, 30, '#101c40');

  // Distant ridge and snow caps.
  poly(g, [[0, 400], [90, 330], [170, 386], [260, 322], [350, 392], [440, 338], [588, 402], [588, 528], [0, 528]], '#16283e');
  poly(g, [[90, 330], [72, 352], [108, 352]], '#cfdce8');
  poly(g, [[260, 322], [240, 346], [282, 346]], '#cfdce8');
  poly(g, [[440, 338], [422, 358], [460, 358]], '#c3d2e0');

  // Ground.
  box(g, 0, 452, PANEL_W, 76, vgrad(g, 452, 528, [[0, '#1c3532'], [1, '#101f20']]));
  const rnd = seeded(77);
  for (let i = 0; i < 46; i++) {
    disc(g, rnd() * PANEL_W, 458 + rnd() * 64, 1.4, 'rgba(220,235,220,0.25)');
  }

  // Observatory building.
  rbox(g, 196, 368, 196, 92, 6, '#8d7d68');
  rbox(g, 196, 368, 196, 92, 6, 'rgba(0,0,0,0.12)');
  for (let i = 0; i < 5; i++) box(g, 196, 386 + i * 16, 196, 2, 'rgba(60,45,30,0.35)');
  // Dome with observing slit.
  g.beginPath();
  g.arc(294, 372, 96, Math.PI, 0);
  g.closePath();
  g.fillStyle = vgrad(g, 276, 372, [[0, '#5b7d8c'], [1, '#33505e']]);
  g.fill();
  g.beginPath();
  g.arc(294, 372, 96, Math.PI, 0);
  g.strokeStyle = 'rgba(240,225,190,0.5)';
  g.lineWidth = 2;
  g.stroke();
  poly(g, [[318, 372], [344, 300], [366, 306], [348, 372]], '#0d1626');
  // Telescope poking through the slit.
  g.save();
  g.translate(330, 344);
  g.rotate(-0.72);
  rbox(g, -8, -64, 17, 66, 6, '#c8a24a');
  rbox(g, -10, -72, 21, 14, 4, '#8a6a2a');
  disc(g, 0, -70, 6, '#bfe3f2');
  g.restore();
  // Flag on the dome — red in the Original, teal in the Echo. (diff)
  stroke(g, [[294, 278], [294, 240]], '#d8cdb2', 3);
  poly(g, [[294, 240], [326, 248 + Math.sin(t * 3) * 2], [294, 258]], side === 0 ? '#c33e4e' : '#2a9d8f');
  disc(g, 294, 238, 4, '#e8c88f');

  // Door and windows; the left window is lit only in the Original. (diff)
  rbox(g, 276, 404, 36, 56, 16, '#4a3421');
  disc(g, 304, 434, 3, '#e8c88f');
  const win = (x, lit) => {
    rbox(g, x, 392, 30, 40, 13, lit ? '#ffd98a' : '#1c2c40');
    if (lit) glow(g, x + 15, 412, 34, 'rgba(255,200,110,0.35)');
    stroke(g, [[x + 15, 392], [x + 15, 432]], 'rgba(60,45,30,0.7)', 2.5);
    stroke(g, [[x, 412], [x + 30, 412]], 'rgba(60,45,30,0.7)', 2.5);
  };
  win(218, side === 0);
  win(340, true);

  // Path with lantern posts.
  poly(g, [[282, 460], [306, 460], [338, 528], [246, 528]], '#5d5342');
  for (const [lx, ly, s] of [[258, 478, 1], [336, 492, 1.25]]) {
    stroke(g, [[lx, ly], [lx, ly - 30 * s]], '#2c2118', 3.5);
    glow(g, lx, ly - 36 * s, 26 * s, 'rgba(255,205,120,0.4)');
    rbox(g, lx - 6 * s, ly - 44 * s, 12 * s, 15 * s, 3, '#ffd98a');
    poly(g, [[lx - 9 * s, ly - 44 * s], [lx + 9 * s, ly - 44 * s], [lx, ly - 54 * s]], '#2c2118');
  }

  // Pines, and an owl that only visits the Original. (diff)
  pine(g, 56, 472, 150, '#12291f');
  pine(g, 118, 480, 112, '#173325');
  pine(g, 470, 478, 132, '#12291f');
  pine(g, 534, 486, 104, '#173325');
  pine(g, 428, 470, 84, '#1b3d2a');
  if (side === 0) {
    const ox = 118;
    const oy = 408;
    stroke(g, [[ox - 30, oy + 22], [ox + 26, oy + 17]], '#3a2a1c', 6);
    ellipse(g, ox, oy, 13, 16, '#8a6a45');
    ellipse(g, ox, oy + 5, 8, 10, '#c9ab7c');
    disc(g, ox - 5.5, oy - 7, 5.5, '#f2e3c2');
    disc(g, ox + 5.5, oy - 7, 5.5, '#f2e3c2');
    disc(g, ox - 5.5, oy - 7, 2.6, '#241a10');
    disc(g, ox + 5.5, oy - 7, 2.6, '#241a10');
    poly(g, [[ox - 3, oy - 2], [ox + 3, oy - 2], [ox, oy + 2]], '#e0a33e');
    poly(g, [[ox - 12, oy - 14], [ox - 5, oy - 20], [ox - 3, oy - 11]], '#6e5233');
    poly(g, [[ox + 12, oy - 14], [ox + 5, oy - 20], [ox + 3, oy - 11]], '#6e5233');
  }
  sparkle(g, 392, 120, 10, '#ffe9b0', 0.8 + 0.2 * Math.sin(t * 2));
  sparkle(g, 210, 196, 7, '#dfe9ff', 0.7);
}

// ---- 2. The Clockmaker's Shop --------------------------------------------

function clockFace(g, x, y, r, hourAngle, minAngle, rim = '#7a5326') {
  disc(g, x, y, r + 4, rim);
  disc(g, x, y, r, '#f7efda');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    disc(g, x + Math.sin(a) * (r - 6), y - Math.cos(a) * (r - 6), i % 3 === 0 ? 2.6 : 1.5, '#5d4a2f');
  }
  stroke(g, [[x, y], [x + Math.sin(hourAngle) * r * 0.52, y - Math.cos(hourAngle) * r * 0.52]], '#33302a', 4.5);
  stroke(g, [[x, y], [x + Math.sin(minAngle) * r * 0.78, y - Math.cos(minAngle) * r * 0.78]], '#33302a', 3);
  disc(g, x, y, 3.6, '#a33b3b');
}

function gear(g, x, y, r, teeth, fill, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  for (let i = 0; i < teeth; i++) {
    g.save();
    g.rotate((i / teeth) * Math.PI * 2);
    box(g, -r * 0.16, -r * 1.18, r * 0.32, r * 0.34, fill);
    g.restore();
  }
  disc(g, 0, 0, r, fill);
  disc(g, 0, 0, r * 0.42, '#4a3620');
  disc(g, 0, 0, r * 0.2, fill);
  g.restore();
}

function paintClockShop(g, side, t) {
  box(g, 0, 0, PANEL_W, PANEL_H, vgrad(g, 0, PANEL_H, [[0, '#5a4030'], [0.7, '#4a3226'], [1, '#33221a']]));
  // Wallpaper diamonds.
  g.fillStyle = 'rgba(232,200,140,0.07)';
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 12; col++) {
      const x = col * 52 + (row % 2) * 26;
      const y = row * 52 + 10;
      poly(g, [[x, y - 7], [x + 7, y], [x, y + 7], [x - 7, y]], 'rgba(232,200,140,0.07)');
    }
  }
  // Floorboards.
  box(g, 0, 452, PANEL_W, 76, '#3d2a1c');
  for (let i = 0; i < 9; i++) stroke(g, [[i * 74, 452], [i * 74 - 26, 528]], 'rgba(0,0,0,0.35)', 2.5);
  box(g, 0, 448, PANEL_W, 5, '#2c1e12');

  // Hanging lamp — brass shade, or green enamel in the Echo. (diff)
  stroke(g, [[294, 0], [294, 44]], '#241a12', 4);
  glow(g, 294, 84, 120, 'rgba(255,214,140,0.30)');
  poly(g, [[252, 78], [336, 78], [312, 42], [276, 42]], side === 0 ? '#b8893b' : '#2e6e5e');
  disc(g, 294, 84, 11, '#ffe3a3');

  // Grand pendulum clock, centre — it tells a different time in the Echo. (diff)
  rbox(g, 238, 104, 112, 300, 10, '#6b4423');
  rbox(g, 246, 112, 96, 284, 8, '#7d5230');
  poly(g, [[232, 108], [356, 108], [294, 66]], '#59391d');
  disc(g, 294, 62, 8, '#c8a24a');
  if (side === 0) clockFace(g, 294, 168, 42, (10.1 / 12) * Math.PI * 2, (2 / 60) * Math.PI * 2);
  else clockFace(g, 294, 168, 42, (4.35 / 12) * Math.PI * 2, (21 / 60) * Math.PI * 2);
  rbox(g, 262, 228, 64, 150, 6, 'rgba(20,14,8,0.55)');
  const swing = Math.sin(t * 2.2) * 0.32;
  stroke(g, [[294, 236], [294 + Math.sin(swing) * 108, 236 + Math.cos(swing) * 108]], '#c8a24a', 4);
  disc(g, 294 + Math.sin(swing) * 118, 236 + Math.cos(swing) * 118, 17, '#e3b959');
  disc(g, 294 + Math.sin(swing) * 118, 236 + Math.cos(swing) * 118, 11, '#c99b3f');

  // Wall gears, left — the big one turns silver in the Echo. (diff)
  gear(g, 92, 196, 40, 9, side === 0 ? '#c99b3f' : '#b9c2c9', t * 0.15);
  gear(g, 152, 148, 25, 8, '#a87c33', -t * 0.24);
  gear(g, 140, 248, 20, 8, '#8a6a2a', t * 0.3);

  // Shelf of small clocks, left; one clock is missing in the Echo. (diff)
  box(g, 34, 330, 180, 9, '#59391d');
  clockFace(g, 66, 302, 24, 1.2, 3.4, '#8a4a3a');
  if (side === 0) clockFace(g, 132, 300, 26, 5.1, 0.7, '#3e5e50');
  else {
    // A pale ring where the clock hung.
    g.beginPath();
    g.arc(132, 300, 27, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(240,220,180,0.28)';
    g.lineWidth = 5;
    g.stroke();
  }
  clockFace(g, 192, 304, 21, 2.6, 5.5, '#44557a');

  // Cuckoo clock, right — the bird is out only in the Original. (diff)
  poly(g, [[420, 128], [548, 128], [484, 66]], '#59391d');
  rbox(g, 434, 124, 100, 118, 6, '#7d5230');
  rbox(g, 470, 136, 28, 34, 12, '#2c1e12');
  if (side === 0) {
    ellipse(g, 484, 152, 11, 13, '#4a90b8');
    disc(g, 484, 138, 8.5, '#6db3d8');
    poly(g, [[491, 138], [501, 141], [491, 145]], '#e0a33e');
    disc(g, 487, 136, 2, '#1c1c1c');
    ellipse(g, 476, 154, 6, 9, '#35708f', 0.5);
  } else {
    rbox(g, 473, 139, 22, 28, 10, '#59391d');
    disc(g, 490, 154, 2.5, '#c8a24a');
  }
  clockFace(g, 484, 206, 27, 3.8, 1.9, '#59391d');
  stroke(g, [[462, 242], [458, 282]], '#c8a24a', 3);
  stroke(g, [[506, 242], [510, 282]], '#c8a24a', 3);
  poly(g, [[450, 282], [466, 282], [463, 308], [453, 308]], '#8a6a2a');
  poly(g, [[502, 282], [518, 282], [515, 308], [505, 308]], '#8a6a2a');

  // Window with night sky, right.
  rbox(g, 446, 330, 104, 118, 8, '#59391d');
  rbox(g, 454, 338, 88, 102, 5, '#16264f');
  starField(g, 55, 0, 0, t); // (keeps the helper honest; stars drawn below)
  const rnd = seeded(909);
  for (let i = 0; i < 22; i++) disc(g, 458 + rnd() * 80, 342 + rnd() * 94, 1.3, '#f4ecd2');
  disc(g, 516, 362, 12, '#f6ead0');
  disc(g, 524, 356, 10, '#16264f');
  stroke(g, [[498, 338], [498, 440]], '#59391d', 5);
  stroke(g, [[454, 389], [542, 389]], '#59391d', 5);

  // Workbench across the bottom.
  box(g, 24, 448, 540, 14, '#7d5230');
  box(g, 40, 462, 16, 52, '#59391d');
  box(g, 532, 462, 16, 52, '#59391d');
  // Tools and parts on the bench.
  gear(g, 250, 434, 15, 8, '#c99b3f', 0.4);
  gear(g, 286, 440, 10, 7, '#a87c33', 1.1);
  stroke(g, [[316, 442], [352, 430]], '#b9c2c9', 4);
  rbox(g, 348, 424, 18, 9, 3, '#8a4a3a');
  clockFace(g, 392, 428, 19, 0.4, 2.2, '#44557a');

  // Teacup — blue in the Original, rose in the Echo. (diff)
  const cup = side === 0 ? '#4a7ab8' : '#c25e7a';
  ellipse(g, 452, 448, 24, 5, 'rgba(0,0,0,0.3)');
  poly(g, [[434, 428], [470, 428], [464, 448], [440, 448]], cup);
  g.beginPath();
  g.arc(474, 438, 8, -1.2, 1.2);
  g.strokeStyle = cup;
  g.lineWidth = 4;
  g.stroke();
  ellipse(g, 452, 428, 18, 4, '#6b4226');
  g.globalAlpha = 0.55;
  stroke(g, [[446, 418], [442, 406], [448, 396]], '#e8e2d2', 2.5);
  stroke(g, [[458, 418], [454, 406], [460, 396]], '#e8e2d2', 2.5);
  g.globalAlpha = 1;

  // Sleeping cat on the bench; its bow changes colour. (diff)
  ellipse(g, 128, 442, 52, 7, 'rgba(0,0,0,0.3)');
  ellipse(g, 122, 428, 46, 20, '#c97e4a');
  ellipse(g, 122, 432, 38, 15, '#d98f57');
  disc(g, 166, 420, 17, '#d98f57');
  poly(g, [[154, 408], [158, 394], [166, 406]], '#c97e4a');
  poly(g, [[170, 406], [180, 394], [182, 410]], '#c97e4a');
  stroke(g, [[158, 420], [164, 420]], '#4a2e18', 2.4);
  stroke(g, [[172, 420], [178, 420]], '#4a2e18', 2.4);
  disc(g, 168, 427, 2.4, '#a34a5e');
  // Tail curled round, tip twitching.
  g.beginPath();
  g.arc(88, 432, 20, 0.4, 2.6 + Math.sin(t * 1.6) * 0.12);
  g.strokeStyle = '#c97e4a';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.stroke();
  // Bow at the neck.
  const bow = side === 0 ? '#c33e4e' : '#2a9d8f';
  poly(g, [[152, 434], [138, 426], [138, 444]], bow);
  poly(g, [[152, 434], [166, 426], [166, 444]], bow);
  disc(g, 152, 434, 4.5, bow);
  label(g, 'z', 196, 398 + Math.sin(t * 1.4) * 3, 17, 'rgba(240,230,205,0.75)');
  label(g, 'z', 210, 382 + Math.sin(t * 1.4 + 1) * 3, 22, 'rgba(240,230,205,0.55)');
}

// ---- 3. The Evening Express ----------------------------------------------

function paintTrain(g, side, t) {
  box(g, 0, 0, PANEL_W, PANEL_H, vgrad(g, 0, PANEL_H, [
    [0, '#2e2a5e'], [0.38, '#7a4470'], [0.62, '#d97b5a'], [0.8, '#f2b06e'],
  ]));
  starField(g, 313, 40, 150, t);
  // Low sun and clouds.
  glow(g, 452, 268, 130, 'rgba(255,190,110,0.5)');
  disc(g, 452, 268, 44, '#ffd9a0');
  cloud(g, 120, 96, 1.1, '#5a3d63', 0.85);
  cloud(g, 330, 66, 0.85, '#6b4668', 0.8);
  cloud(g, 500, 140, 0.95, '#7a4a68', 0.75);
  cloud(g, 210, 168, 0.7, '#8a5570', 0.7);

  // Birds heading home — one is missing in the Echo. (diff)
  bird(g, 398, 108, 1, '#2c2440');
  bird(g, 434, 88, 0.85, '#2c2440');
  bird(g, 468, 116, 0.95, '#2c2440');
  if (side === 0) bird(g, 432, 132, 0.8, '#2c2440');
  bird(g, 92, 150, 0.9, '#3a2c4a');
  bird(g, 128, 132, 0.75, '#3a2c4a');

  // Hills.
  poly(g, [[0, 330], [120, 262], [250, 322], [380, 268], [588, 336], [588, 528], [0, 528]], '#4a3a5e');
  poly(g, [[0, 386], [170, 322], [340, 380], [500, 330], [588, 376], [588, 528], [0, 528]], '#37304e');
  pine(g, 44, 392, 74, '#241f38');
  pine(g, 548, 398, 84, '#241f38');
  pine(g, 506, 388, 58, '#2c2745');

  // Steam puffs above the funnel — the Echo has one puff fewer. (diff)
  const puffs = side === 0
    ? [[150, 196, 17], [128, 168, 23], [98, 136, 30], [62, 104, 37]]
    : [[150, 196, 17], [128, 168, 23], [62, 104, 37]];
  for (const [px, py, pr] of puffs) {
    const drift = Math.sin(t * 0.9 + px) * 3;
    ellipse(g, px + drift, py, pr, pr * 0.72, 'rgba(245,238,232,0.92)');
    ellipse(g, px + drift - pr * 0.4, py + pr * 0.25, pr * 0.6, pr * 0.45, 'rgba(225,214,222,0.9)');
  }

  // Track bed and rails.
  box(g, 0, 438, PANEL_W, 90, '#2a2438');
  for (let i = 0; i < 16; i++) box(g, i * 40 + 4, 462, 26, 7, '#4a3826');
  box(g, 0, 458, PANEL_W, 4, '#9aa4ae');
  box(g, 0, 472, PANEL_W, 4, '#7c868f');

  // Carriages first (behind the locomotive visually to the right).
  const carriage = (x, body, darkWindowAt) => {
    rbox(g, x, 318, 150, 104, 10, body);
    rbox(g, x - 4, 306, 158, 18, 8, '#33302e');
    box(g, x, 398, 150, 10, '#26221f');
    for (let i = 0; i < 4; i++) {
      const wx = x + 14 + i * 35;
      const dark = i === darkWindowAt;
      rbox(g, wx, 334, 26, 36, 9, dark ? '#232838' : '#ffd98a');
      if (!dark) {
        glow(g, wx + 13, 352, 22, 'rgba(255,205,120,0.30)');
        disc(g, wx + 13, 356, 6, 'rgba(90,60,40,0.75)'); // passenger silhouette
        ellipse(g, wx + 13, 370, 8, 6, 'rgba(90,60,40,0.75)');
      }
    }
    disc(g, x + 30, 434, 17, '#1e1c20');
    disc(g, x + 30, 434, 7, '#6e6257');
    disc(g, x + 120, 434, 17, '#1e1c20');
    disc(g, x + 120, 434, 7, '#6e6257');
  };
  // Second carriage window goes dark in the Echo. (diff)
  carriage(398, '#6e3a4a', side === 0 ? -1 : 1);
  carriage(240, '#7a4a3a', -1);

  // Locomotive.
  rbox(g, 52, 352, 176, 66, 12, '#2e4a44');           // boiler body
  ellipse(g, 64, 385, 16, 33, '#24403a');             // smokebox front
  disc(g, 58, 385, 9, '#c8a24a');
  rbox(g, 168, 300, 62, 118, 8, '#37594f');           // cab
  rbox(g, 162, 290, 74, 16, 7, '#26221f');            // cab roof
  rbox(g, 180, 312, 38, 40, 6, '#ffd98a');            // cab window
  disc(g, 199, 330, 8, 'rgba(90,60,40,0.85)');        // driver
  ellipse(g, 199, 346, 11, 8, 'rgba(90,60,40,0.85)');
  poly(g, [[150, 352], [162, 300], [150, 300]], '#2e4a44');
  box(g, 52, 410, 180, 12, '#26221f');                // running board
  // Funnel and steam dome.
  poly(g, [[136, 352], [144, 312], [162, 312], [170, 352]], '#33302e');
  rbox(g, 138, 302, 30, 14, 5, '#26221f');
  ellipse(g, 116, 350, 17, 13, '#c8a24a');
  ellipse(g, 86, 352, 12, 10, '#a87c33');
  // Headlamp.
  glow(g, 40, 362, 42, 'rgba(255,220,150,0.55)');
  rbox(g, 40, 350, 20, 24, 5, '#33302e');
  disc(g, 46, 362, 7, '#ffe9b0');
  // Number plate — 7 in the Original, 9 in the Echo. (diff)
  disc(g, 118, 388, 17, '#a33b3b');
  g.beginPath();
  g.arc(118, 388, 17, 0, Math.PI * 2);
  g.strokeStyle = '#e8c88f';
  g.lineWidth = 2.5;
  g.stroke();
  label(g, side === 0 ? '7' : '9', 118, 389, 21, '#f7efda');
  // Wheels with spokes and coupling rod.
  const wheel = (x, r) => {
    disc(g, x, 452 - r + 18, r, '#7a2e35');
    disc(g, x, 452 - r + 18, r * 0.78, '#93393f');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      stroke(g, [[x, 452 - r + 18], [x + Math.cos(a) * r * 0.72, 452 - r + 18 + Math.sin(a) * r * 0.72]], '#5e2228', 4);
    }
    disc(g, x, 452 - r + 18, 6, '#c8a24a');
  };
  wheel(86, 21);
  wheel(150, 30);
  wheel(206, 30);
  stroke(g, [[86, 449], [150, 440], [206, 440]], '#b9c2c9', 5);
  // Cowcatcher.
  poly(g, [[52, 422], [18, 460], [60, 460]], '#8a4a3a');
  for (let i = 0; i < 4; i++) stroke(g, [[48 - i * 2, 424 + i * 8], [24 + i * 9, 458]], '#6e3a2c', 3.5);

  // Platform, lamp, sign and luggage in the foreground.
  box(g, 0, 478, PANEL_W, 50, '#3d3550');
  box(g, 0, 478, PANEL_W, 5, '#574a6e');
  stroke(g, [[330, 478], [330, 404]], '#241f38', 5);
  glow(g, 330, 396, 40, 'rgba(255,214,140,0.45)');
  disc(g, 330, 396, 10, '#ffe3a3');
  poly(g, [[316, 392], [344, 392], [330, 376]], '#241f38');
  // Station sign.
  stroke(g, [[486, 478], [486, 420]], '#241f38', 5);
  stroke(g, [[556, 478], [556, 420]], '#241f38', 5);
  rbox(g, 462, 392, 118, 32, 6, '#f2e6c8');
  label(g, 'ECHO VALLEY', 521, 409, 16.5, '#3d3550');

  // Signal post — green in the Original, red in the Echo. (diff)
  stroke(g, [[548, 478], [548, 356]], '#1e1a2c', 6);
  rbox(g, 534, 318, 28, 46, 7, '#1e1a2c');
  disc(g, 548, 331, 8, side === 0 ? '#3a3f4a' : '#e0483e');
  if (side === 1) glow(g, 548, 331, 24, 'rgba(224,72,62,0.5)');
  disc(g, 548, 351, 8, side === 0 ? '#43c465' : '#3a3f4a');
  if (side === 0) glow(g, 548, 351, 24, 'rgba(67,196,101,0.5)');

  // Conductor on the platform — his cap changes colour. (diff)
  const cx = 96;
  stroke(g, [[cx, 478], [cx - 7, 516]], '#2c2c3a', 8);
  stroke(g, [[cx, 478], [cx + 8, 516]], '#2c2c3a', 8);
  rbox(g, cx - 13, 440, 26, 42, 8, '#33415e');
  box(g, cx - 13, 462, 26, 5, '#c8a24a');
  stroke(g, [[cx - 12, 448], [cx - 26, 470]], '#33415e', 7);
  stroke(g, [[cx + 12, 448], [cx + 28, 432]], '#33415e', 7); // raised arm
  disc(g, cx + 30, 429, 5, '#e8b98f');
  disc(g, cx, 428, 12, '#e8b98f');
  ellipse(g, cx, 419, 14, 6, side === 0 ? '#a33b3b' : '#2a7a8c');
  rbox(g, cx - 11, 404, 22, 14, 5, side === 0 ? '#a33b3b' : '#2a7a8c');
  disc(g, cx, 411, 3.5, '#e8c88f');

  // Suitcases waiting — the top one changes colour. (diff)
  rbox(g, 168, 492, 64, 30, 6, '#7a5230');
  box(g, 168, 504, 64, 5, '#59391d');
  rbox(g, 180, 464, 48, 28, 6, side === 0 ? '#3e6e8c' : '#8c3e6e');
  box(g, 180, 475, 48, 4, 'rgba(0,0,0,0.3)');
  stroke(g, [[196, 464], [196, 456], [212, 456], [212, 464]], '#3a2a1c', 3.5);
  rbox(g, 244, 498, 40, 24, 5, '#5e6e4a');
  label(g, '✦', 264, 511, 15, '#e8dfc2');
}

// ---- 4. The Grand Library -------------------------------------------------

function bookshelf(g, x, y, w, rows, seed, gapAt, gapRow) {
  box(g, x - 6, y - 8, w + 12, rows * 62 + 20, '#4a2f1a');
  const palette = ['#8c3e3e', '#3e6e8c', '#4a7a4f', '#b8893b', '#6e4a8c', '#a35a2e', '#2e6e6e', '#94455e'];
  const rnd = seeded(seed);
  for (let row = 0; row < rows; row++) {
    const shelfY = y + row * 62;
    box(g, x - 6, shelfY + 52, w + 12, 7, '#5d3d22');
    let bx = x + 4;
    let index = 0;
    while (bx < x + w - 16) {
      const bw = 11 + rnd() * 9;
      const bh = 38 + rnd() * 12;
      const color = palette[Math.floor(rnd() * palette.length)];
      const isGap = row === gapRow && index === gapAt;
      if (!isGap) {
        rbox(g, bx, shelfY + 52 - bh, bw, bh, 2, color);
        box(g, bx + 2, shelfY + 52 - bh + 6, bw - 4, 2.5, 'rgba(240,220,170,0.65)');
        box(g, bx + 2, shelfY + 52 - bh + 12, bw - 4, 1.8, 'rgba(240,220,170,0.4)');
      }
      bx += bw + 2.5;
      index++;
    }
  }
}

function paintLibrary(g, side, t) {
  box(g, 0, 0, PANEL_W, PANEL_H, vgrad(g, 0, PANEL_H, [[0, '#2e4038'], [0.75, '#24352e'], [1, '#1a2822']]));
  // Wall panelling lines.
  for (let i = 0; i < 8; i++) box(g, i * 84, 0, 2, 440, 'rgba(0,0,0,0.18)');
  // Floor and rug.
  box(g, 0, 440, PANEL_W, 88, '#3a2a1c');
  for (let i = 0; i < 10; i++) stroke(g, [[i * 66, 440], [i * 66 - 30, 528]], 'rgba(0,0,0,0.3)', 2.5);
  ellipse(g, 294, 492, 210, 34, '#6e2e35');
  ellipse(g, 294, 492, 188, 28, '#7d3940');
  // Rug medallion — gold in the Original, teal in the Echo. (diff)
  const medallion = side === 0 ? '#d4af37' : '#3fa8a0';
  poly(g, [[294, 470], [322, 492], [294, 514], [266, 492]], medallion);
  poly(g, [[294, 479], [311, 492], [294, 505], [277, 492]], '#6e2e35');
  disc(g, 294, 492, 5, medallion);

  // Arched window, centre — moon in the Original, a bright star in the Echo. (diff)
  g.beginPath();
  g.moveTo(238, 330);
  g.lineTo(238, 150);
  g.arc(294, 150, 56, Math.PI, 0);
  g.lineTo(350, 330);
  g.closePath();
  g.fillStyle = vgrad(g, 90, 330, [[0, '#14264a'], [1, '#2a4a6e']]);
  g.fill();
  g.save();
  g.beginPath();
  g.moveTo(238, 330);
  g.lineTo(238, 150);
  g.arc(294, 150, 56, Math.PI, 0);
  g.lineTo(350, 330);
  g.closePath();
  g.clip();
  const rnd = seeded(4242);
  for (let i = 0; i < 34; i++) disc(g, 244 + rnd() * 100, 100 + rnd() * 220, 1.4, '#f4ecd2');
  if (side === 0) {
    glow(g, 294, 168, 56, 'rgba(245,230,180,0.35)');
    disc(g, 294, 168, 26, '#f6ead0');
    disc(g, 312, 156, 22, '#1b3358');
  } else {
    glow(g, 294, 168, 56, 'rgba(210,230,255,0.35)');
    sparkle(g, 294, 168, 30, '#eaf3ff');
    disc(g, 294, 168, 6, '#ffffff');
  }
  poly(g, [[238, 330], [276, 286], [316, 316], [350, 292], [350, 330]], '#16283e');
  g.restore();
  g.beginPath();
  g.moveTo(238, 330);
  g.lineTo(238, 150);
  g.arc(294, 150, 56, Math.PI, 0);
  g.lineTo(350, 330);
  g.closePath();
  g.strokeStyle = '#5d3d22';
  g.lineWidth = 9;
  g.stroke();
  stroke(g, [[294, 96], [294, 330]], '#5d3d22', 6);
  stroke(g, [[238, 224], [350, 224]], '#5d3d22', 6);
  // Moonlight pool on the floor.
  poly(g, [[252, 440], [336, 440], [392, 528], [196, 528]], 'rgba(190,215,245,0.10)');

  // Bookshelves either side. A book is missing from the left shelf in the
  // Echo, leaving a gap. (diff) The right shelf is the same in both.
  bookshelf(g, 26, 66, 172, 6, 7001, side === 0 ? -1 : 4, 1);
  bookshelf(g, 390, 66, 172, 6, 7002, -1, -1);

  // Rolling ladder against the left shelves — it stands one rung-width
  // further right in the Echo. (diff)
  const ladderX = side === 0 ? 168 : 196;
  stroke(g, [[ladderX, 448], [ladderX + 34, 120]], '#8a6238', 7);
  stroke(g, [[ladderX + 34, 448], [ladderX + 68, 120]], '#8a6238', 7);
  for (let i = 0; i < 8; i++) {
    const f = i / 7;
    stroke(g, [
      [ladderX + 34 * f, 448 - 328 * f],
      [ladderX + 34 + 34 * f, 448 - 328 * f],
    ], '#a87c48', 5);
  }
  disc(g, ladderX + 4, 456, 9, '#4a3620');
  disc(g, ladderX + 38, 456, 9, '#4a3620');

  // Globe on a stand, right — its ocean changes colour. (diff)
  glow(g, 478, 356, 60, 'rgba(255,214,140,0.14)');
  stroke(g, [[478, 398], [478, 448]], '#5d3d22', 7);
  poly(g, [[448, 452], [508, 452], [494, 438], [462, 438]], '#4a2f1a');
  g.save();
  g.translate(478, 356);
  g.rotate(0.41);
  disc(g, 0, 0, 42, side === 0 ? '#3e7ab8' : '#3fa87a');
  ellipse(g, -16, -14, 17, 11, '#7aa85e', -0.5);
  ellipse(g, 14, 6, 14, 17, '#8ab86a', 0.4);
  ellipse(g, -6, 24, 11, 7, '#7aa85e', 0.2);
  ellipse(g, 22, -22, 9, 6, '#9cc47e', -0.3);
  g.beginPath();
  g.arc(0, 0, 46, Math.PI * 0.55, Math.PI * 1.75);
  g.strokeStyle = '#c8a24a';
  g.lineWidth = 4;
  g.stroke();
  g.restore();

  // Reading table with the famous green lamp — burgundy in the Echo. (diff)
  ellipse(g, 294, 470, 118, 12, 'rgba(0,0,0,0.35)');
  box(g, 196, 428, 196, 12, '#5d3d22');
  box(g, 208, 440, 14, 40, '#4a2f1a');
  box(g, 366, 440, 14, 40, '#4a2f1a');
  stroke(g, [[294, 428], [294, 386]], '#8a6a2a', 6);
  ellipse(g, 294, 430, 26, 6, '#8a6a2a');
  glow(g, 294, 392, 86, 'rgba(255,220,150,0.32)');
  poly(g, [[252, 392], [336, 392], [316, 356], [272, 356]], side === 0 ? '#2e7a5e' : '#8c2e44');
  ellipse(g, 294, 392, 42, 7, '#ffe3a3');

  // Open book on the table — its cover changes colour. (diff)
  poly(g, [[222, 424], [258, 414], [258, 430], [222, 430]], side === 0 ? '#7a3a4a' : '#3a5a7a');
  poly(g, [[294, 424], [258, 414], [258, 430], [294, 430]], side === 0 ? '#7a3a4a' : '#3a5a7a');
  poly(g, [[228, 421], [256, 413], [256, 426], [228, 426]], '#f2e6c8');
  poly(g, [[288, 421], [260, 413], [260, 426], [288, 426]], '#f7efda');
  for (let i = 0; i < 3; i++) {
    stroke(g, [[233, 418 + i * 3.4], [251, 415 + i * 3.4]], 'rgba(90,70,50,0.6)', 1.6);
    stroke(g, [[265, 415 + i * 3.4], [283, 418 + i * 3.4]], 'rgba(90,70,50,0.6)', 1.6);
  }
  // Stack of books beside the lamp.
  rbox(g, 330, 414, 48, 12, 3, '#3e6e8c');
  rbox(g, 336, 402, 40, 12, 3, '#94455e');
  rbox(g, 342, 390, 30, 12, 3, '#4a7a4f');

  // Candelabra, left of the table — one flame is out in the Echo. (diff)
  stroke(g, [[120, 470], [120, 392]], '#8a6a2a', 6);
  poly(g, [[96, 474], [144, 474], [132, 460], [108, 460]], '#6e5426');
  const candle = (x, y, lit) => {
    rbox(g, x - 5, y, 10, 34, 3, '#f2e6c8');
    if (lit) {
      glow(g, x, y - 9, 26, 'rgba(255,200,110,0.45)');
      ellipse(g, x, y - 9, 4.5, 8.5, '#ffb84a');
      ellipse(g, x, y - 6, 2.2, 4.5, '#ffe9b0');
    } else {
      stroke(g, [[x, y - 2], [x + 3, y - 12]], 'rgba(200,200,200,0.6)', 2);
    }
  };
  stroke(g, [[120, 402], [94, 384]], '#8a6a2a', 5);
  stroke(g, [[120, 402], [146, 384]], '#8a6a2a', 5);
  candle(94, 350, true);
  candle(120, 338, side === 0);
  candle(146, 350, true);

  // Armchair, right foreground.
  rbox(g, 492, 414, 74, 62, 14, '#6e2e35');
  rbox(g, 502, 392, 54, 48, 14, '#7d3940');
  rbox(g, 486, 428, 20, 44, 9, '#5e272e');
  rbox(g, 552, 428, 20, 44, 9, '#5e272e');
  rbox(g, 510, 438, 40, 26, 8, '#c8a24a');
  // Dust motes drifting in the lamplight.
  const dust = seeded(606);
  g.globalAlpha = 0.5;
  for (let i = 0; i < 26; i++) {
    const dx = 190 + dust() * 220;
    const dy = 300 + dust() * 150 + Math.sin(t * 0.7 + i) * 5;
    disc(g, dx, dy, 1.5, '#ffe9b0');
  }
  g.globalAlpha = 1;
}

// ---- 5. The Balloon Festival ----------------------------------------------

function balloon(g, x, y, r, colors, pattern, basketFlag) {
  // Envelope with vertical gores, clipped to the balloon silhouette.
  g.save();
  g.beginPath();
  g.moveTo(x, y + r * 1.18);
  g.bezierCurveTo(x - r * 1.05, y + r * 0.55, x - r, y - r * 0.75, x, y - r);
  g.bezierCurveTo(x + r, y - r * 0.75, x + r * 1.05, y + r * 0.55, x, y + r * 1.18);
  g.closePath();
  g.clip();
  box(g, x - r - 2, y - r - 2, r * 2 + 4, r * 2.3, colors[0]);
  const gores = 7;
  for (let i = 0; i < gores; i++) {
    if (i % 2 === 0) continue;
    const gx = x - r + (i / gores) * r * 2;
    ellipse(g, gx + r / gores, y, (r / gores) * 1.15, r * 1.25, colors[1]);
  }
  if (pattern === 'dots') {
    const rnd = seeded(Math.round(x * 3 + y));
    for (let i = 0; i < 14; i++) {
      disc(g, x - r * 0.8 + rnd() * r * 1.6, y - r * 0.8 + rnd() * r * 1.6, r * 0.09, colors[2] || '#ffffff');
    }
  } else if (pattern === 'band') {
    box(g, x - r - 2, y + r * 0.18, r * 2 + 4, r * 0.3, colors[2] || '#ffffff');
  }
  // Shading: light from the upper left, shade lower right.
  const shade = g.createLinearGradient(x - r, y - r, x + r, y + r);
  shade.addColorStop(0, 'rgba(255,255,255,0.28)');
  shade.addColorStop(0.45, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(30,20,60,0.30)');
  box(g, x - r - 2, y - r - 2, r * 2 + 4, r * 2.3, shade);
  g.restore();
  g.beginPath();
  g.moveTo(x, y + r * 1.18);
  g.bezierCurveTo(x - r * 1.05, y + r * 0.55, x - r, y - r * 0.75, x, y - r);
  g.bezierCurveTo(x + r, y - r * 0.75, x + r * 1.05, y + r * 0.55, x, y + r * 1.18);
  g.strokeStyle = 'rgba(40,30,60,0.35)';
  g.lineWidth = 2;
  g.stroke();
  // Ropes and basket.
  const basketY = y + r * 1.18 + r * 0.34;
  stroke(g, [[x - r * 0.32, y + r * 0.95], [x - r * 0.3, basketY]], 'rgba(60,45,30,0.8)', 2.2);
  stroke(g, [[x + r * 0.32, y + r * 0.95], [x + r * 0.3, basketY]], 'rgba(60,45,30,0.8)', 2.2);
  stroke(g, [[x, y + r * 1.1], [x, basketY]], 'rgba(60,45,30,0.55)', 2);
  rbox(g, x - r * 0.34, basketY, r * 0.68, r * 0.42, 4, '#8a6238');
  box(g, x - r * 0.34, basketY + r * 0.13, r * 0.68, 3, '#6e4a28');
  box(g, x - r * 0.34, basketY + r * 0.28, r * 0.68, 3, '#6e4a28');
  if (basketFlag) {
    stroke(g, [[x + r * 0.34, basketY], [x + r * 0.34, basketY - r * 0.42]], '#5d4a2f', 2.5);
    poly(g, [
      [x + r * 0.34, basketY - r * 0.42],
      [x + r * 0.34 + r * 0.4, basketY - r * 0.34],
      [x + r * 0.34, basketY - r * 0.24],
    ], basketFlag);
  }
  return basketY + r * 0.42;
}

function paintBalloons(g, side, t) {
  box(g, 0, 0, PANEL_W, PANEL_H, vgrad(g, 0, PANEL_H, [
    [0, '#7ec8e8'], [0.45, '#a8dcf0'], [0.75, '#fdeecb'], [1, '#f7d9a8'],
  ]));
  // Sun with soft rays, upper right.
  glow(g, 522, 66, 90, 'rgba(255,230,160,0.65)');
  disc(g, 522, 66, 30, '#ffedb8');
  disc(g, 522, 66, 24, '#fff6d8');
  cloud(g, 96, 70, 1.05, '#ffffff', 0.95);
  cloud(g, 300, 52, 0.8, '#ffffff', 0.9);
  cloud(g, 452, 150, 0.75, '#ffffff', 0.85);
  // A small extra cloud drifts through the Echo only. (diff)
  if (side === 1) cloud(g, 368, 104, 0.62, '#ffffff', 0.95);
  cloud(g, 150, 300, 0.65, '#ffffff', 0.55);

  // Distant balloons. One small balloon is missing in the Echo. (diff)
  balloon(g, 84, 196, 30, ['#e86a8a', '#f7d774'], 'band');
  balloon(g, 540, 262, 34, ['#4a90b8', '#f2f2f2'], 'stripes');
  if (side === 0) balloon(g, 478, 108, 24, ['#7ab86a', '#f7d774'], 'dots', null);
  balloon(g, 268, 128, 26, ['#b87ac8', '#ffffff'], 'stripes');
  balloon(g, 356, 216, 20, ['#e89a4a', '#c33e4e'], 'band');

  // The great balloon, centre left. Its second colour changes, and the
  // little flag on its basket changes with it. (two diffs)
  const bob = Math.sin(t * 0.8) * 4;
  balloon(g, 196, 212 + bob, 88,
    side === 0 ? ['#c33e4e', '#f7e3b0'] : ['#c33e4e', '#8fd0d8'],
    'stripes', side === 0 ? '#2a7a8c' : '#e8a33e');

  // Second hero balloon, right — dots in the Original, a band in the Echo. (diff)
  const bob2 = Math.sin(t * 0.7 + 2) * 3.5;
  balloon(g, 446, 300 + bob2, 62, ['#3e6e9c', '#f2e6c8'], side === 0 ? 'dots' : 'band');

  // Birds. One extra bird crosses the Echo. (diff)
  bird(g, 96, 330, 0.95, '#3a4a5e');
  bird(g, 132, 312, 0.8, '#3a4a5e');
  if (side === 1) bird(g, 522, 196, 0.9, '#3a4a5e');
  bird(g, 330, 330, 0.75, '#4a5a6e');

  // Rolling field.
  poly(g, [[0, 448], [160, 414], [340, 442], [588, 420], [588, 528], [0, 528]], '#8ab86a');
  poly(g, [[0, 486], [220, 456], [440, 482], [588, 466], [588, 528], [0, 528]], '#6e9c52');
  const rnd = seeded(2024);
  for (let i = 0; i < 60; i++) {
    const fx = rnd() * PANEL_W;
    const fy = 452 + rnd() * 70;
    disc(g, fx, fy, 2.2, ['#f7d774', '#ffffff', '#e86a8a'][i % 3]);
  }
  // Path to the tents.
  poly(g, [[262, 528], [306, 528], [296, 462], [276, 462]], '#e3d3a8');

  // Festival tents. The left tent changes colour in the Echo. (diff)
  const tent = (x, y, s, main, trim) => {
    poly(g, [[x - 52 * s, y], [x + 52 * s, y], [x, y - 62 * s]], main);
    poly(g, [[x - 18 * s, y], [x + 18 * s, y], [x, y - 62 * s]], trim);
    poly(g, [[x - 13 * s, y], [x + 13 * s, y], [x, y - 34 * s]], '#3a2e28');
    stroke(g, [[x, y - 62 * s], [x, y - 80 * s]], '#5d4a2f', 3);
    poly(g, [[x, y - 80 * s], [x + 24 * s, y - 74 * s], [x, y - 67 * s]], trim);
  };
  tent(96, 500, 1, side === 0 ? '#c33e4e' : '#3e7ab8', '#f7e3b0');
  tent(492, 506, 0.92, '#2a7a8c', '#ffffff');
  tent(398, 486, 0.66, '#e8a33e', '#c33e4e');

  // Bunting between two poles — one flag changes colour in the Echo. (diff)
  stroke(g, [[196, 512], [196, 442]], '#5d4a2f', 4);
  stroke(g, [[372, 512], [372, 442]], '#5d4a2f', 4);
  g.beginPath();
  g.moveTo(196, 446);
  g.quadraticCurveTo(284, 486, 372, 446);
  g.strokeStyle = 'rgba(70,55,35,0.8)';
  g.lineWidth = 2.5;
  g.stroke();
  const flagColors = ['#c33e4e', '#f7d774', '#3e7ab8', '#7ab86a', '#e86a8a', '#f2f2f2', '#e89a4a'];
  for (let i = 0; i < 7; i++) {
    const f = (i + 0.5) / 7;
    const fx = 196 + (372 - 196) * f;
    const fy = 446 + 2 * 40 * f * (1 - f) * 1.0 + 6;
    let color = flagColors[i];
    if (i === 3 && side === 1) color = '#8c4ab8';
    poly(g, [[fx - 11, fy], [fx + 11, fy], [fx, fy + 22]], color);
  }

  // Tiny festival-goers.
  const people = [[150, 516, '#3e6e9c'], [238, 522, '#c33e4e'], [330, 518, '#2e7a5e'], [428, 524, '#8c4ab8'], [536, 520, '#e89a4a']];
  for (const [px, py, color] of people) {
    disc(g, px, py - 16, 5.5, '#e8b98f');
    rbox(g, px - 6, py - 11, 12, 14, 5, color);
  }
  // A grounded balloon basket with burner flame, foreground left.
  rbox(g, 24, 452, 44, 34, 6, '#8a6238');
  box(g, 24, 463, 44, 4, '#6e4a28');
  box(g, 24, 474, 44, 4, '#6e4a28');
  ellipse(g, 46, 442, 7, 11 + Math.sin(t * 9) * 2, '#ffb84a');
  ellipse(g, 46, 446, 3.5, 6, '#ffe9b0');
}

// ---- 6. The Alchemist's Tower ----------------------------------------------

function bottle(g, x, y, s, liquid, shape = 'round') {
  // Glass bottle with liquid; (x, y) is its base centre.
  if (shape === 'round') {
    disc(g, x, y - 16 * s, 15 * s, 'rgba(210,230,235,0.35)');
    g.save();
    g.beginPath();
    g.arc(x, y - 16 * s, 15 * s, 0, Math.PI * 2);
    g.clip();
    box(g, x - 16 * s, y - 22 * s, 32 * s, 24 * s, liquid);
    disc(g, x - 5 * s, y - 12 * s, 3 * s, 'rgba(255,255,255,0.5)');
    disc(g, x + 6 * s, y - 8 * s, 2.2 * s, 'rgba(255,255,255,0.45)');
    g.restore();
    rbox(g, x - 4.5 * s, y - 42 * s, 9 * s, 14 * s, 2, 'rgba(210,230,235,0.45)');
    rbox(g, x - 5.5 * s, y - 47 * s, 11 * s, 7 * s, 2, '#a87c48');
  } else if (shape === 'tall') {
    rbox(g, x - 9 * s, y - 44 * s, 18 * s, 44 * s, 6 * s, 'rgba(210,230,235,0.35)');
    rbox(g, x - 7 * s, y - 30 * s, 14 * s, 28 * s, 5 * s, liquid);
    rbox(g, x - 4 * s, y - 56 * s, 8 * s, 14 * s, 2, 'rgba(210,230,235,0.45)');
    rbox(g, x - 5 * s, y - 61 * s, 10 * s, 7 * s, 2, '#a87c48');
    box(g, x - 5 * s, y - 26 * s, 3 * s, 18 * s, 'rgba(255,255,255,0.4)');
  } else {
    poly(g, [[x - 16 * s, y], [x + 16 * s, y], [x + 4 * s, y - 34 * s], [x - 4 * s, y - 34 * s]], 'rgba(210,230,235,0.35)');
    poly(g, [[x - 12 * s, y - 2 * s], [x + 12 * s, y - 2 * s], [x + 6 * s, y - 20 * s], [x - 6 * s, y - 20 * s]], liquid);
    rbox(g, x - 4 * s, y - 46 * s, 8 * s, 13 * s, 2, 'rgba(210,230,235,0.45)');
    rbox(g, x - 5 * s, y - 51 * s, 10 * s, 7 * s, 2, '#a87c48');
  }
}

function paintAlchemy(g, side, t) {
  box(g, 0, 0, PANEL_W, PANEL_H, vgrad(g, 0, PANEL_H, [[0, '#3a3049'], [0.7, '#2e2638'], [1, '#211a2a']]));
  // Stone wall blocks.
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = 2;
  for (let row = 0; row < 9; row++) {
    const y = row * 58;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(PANEL_W, y);
    g.stroke();
    for (let col = 0; col < 6; col++) {
      const x = col * 104 + (row % 2) * 52;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 58);
      g.stroke();
    }
  }
  box(g, 0, 452, PANEL_W, 76, '#241c2e');
  ellipse(g, 294, 500, 200, 30, '#4a2e4e');
  ellipse(g, 294, 500, 176, 24, '#57355c');
  sparkle(g, 220, 500, 8, 'rgba(232,200,140,0.7)');
  sparkle(g, 368, 500, 8, 'rgba(232,200,140,0.7)');

  // Arched window with the night sky. An extra star shines in the Echo. (diff)
  g.beginPath();
  g.moveTo(244, 252);
  g.lineTo(244, 118);
  g.arc(294, 118, 50, Math.PI, 0);
  g.lineTo(344, 252);
  g.closePath();
  g.fillStyle = vgrad(g, 66, 252, [[0, '#101c3e'], [1, '#27406e']]);
  g.fill();
  g.save();
  g.beginPath();
  g.moveTo(244, 252);
  g.lineTo(244, 118);
  g.arc(294, 118, 50, Math.PI, 0);
  g.lineTo(344, 252);
  g.closePath();
  g.clip();
  starField(g, 818, 0, 0, t);
  const rnd = seeded(818);
  for (let i = 0; i < 30; i++) disc(g, 250 + rnd() * 88, 76 + rnd() * 168, 1.4, '#f4ecd2');
  disc(g, 318, 112, 15, '#f6ead0');
  disc(g, 327, 105, 12.5, '#16264a');
  if (side === 1) sparkle(g, 268, 140, 13, '#ffe9b0');
  else sparkle(g, 268, 210, 7, 'rgba(223,233,255,0.8)');
  g.restore();
  g.beginPath();
  g.moveTo(244, 252);
  g.lineTo(244, 118);
  g.arc(294, 118, 50, Math.PI, 0);
  g.lineTo(344, 252);
  g.closePath();
  g.strokeStyle = '#171120';
  g.lineWidth = 10;
  g.stroke();
  stroke(g, [[294, 70], [294, 252]], '#171120', 6);
  stroke(g, [[244, 176], [344, 176]], '#171120', 6);
  // Curtains.
  poly(g, [[244, 84], [272, 84], [258, 252], [244, 252]], '#6e2e4e');
  poly(g, [[344, 84], [316, 84], [330, 252], [344, 252]], '#6e2e4e');

  // Potion shelves, left. The tall bottle changes colour in the Echo. (diff)
  box(g, 26, 196, 168, 9, '#4a3620');
  bottle(g, 56, 196, 1, '#43c465', 'round');
  bottle(g, 104, 196, 1.05, side === 0 ? '#4a90e8' : '#e84a7a', 'tall');
  bottle(g, 152, 196, 0.95, '#f2b84a', 'flask');
  box(g, 26, 300, 168, 9, '#4a3620');
  bottle(g, 54, 300, 0.9, '#9c5ae8', 'flask');
  bottle(g, 102, 300, 1, '#e86a4a', 'round');
  bottle(g, 150, 300, 0.9, '#3ec8b8', 'tall');
  // Hanging herb bundles.
  for (const hx of [64, 128]) {
    stroke(g, [[hx, 66], [hx, 96]], '#8a7a5a', 2.5);
    for (let i = 0; i < 5; i++) {
      ellipse(g, hx - 10 + i * 5, 112 + (i % 2) * 8, 6, 16, i % 2 ? '#4a7a4f' : '#5e8c52', (i - 2) * 0.22);
    }
  }

  // Potion shelves, right. One bottle is missing in the Echo. (diff)
  box(g, 394, 196, 168, 9, '#4a3620');
  bottle(g, 424, 196, 0.95, '#e84a7a', 'flask');
  if (side === 0) bottle(g, 472, 196, 1.05, '#43c465', 'tall');
  else {
    g.beginPath();
    g.ellipse(472, 193, 17, 4, 0, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(240,230,205,0.25)';
    g.lineWidth = 3;
    g.stroke();
  }
  bottle(g, 524, 196, 1, '#4a90e8', 'round');
  box(g, 394, 300, 168, 9, '#4a3620');
  bottle(g, 426, 300, 1, '#f2b84a', 'round');
  bottle(g, 476, 300, 0.9, '#3ec8b8', 'flask');
  // Skull keeping an eye on things.
  disc(g, 532, 272, 17, '#e8dfc8');
  rbox(g, 521, 282, 22, 14, 4, '#e8dfc8');
  disc(g, 525, 272, 5, '#241c2e');
  disc(g, 539, 272, 5, '#241c2e');
  poly(g, [[532, 278], [528, 286], [536, 286]], '#241c2e');
  for (let i = 0; i < 4; i++) box(g, 524 + i * 5, 290, 2, 6, 'rgba(90,75,55,0.6)');

  // Floating spell book — the rune on its page changes. (diff)
  const floatY = Math.sin(t * 1.3) * 5;
  glow(g, 420, 118 + floatY, 56, 'rgba(160,120,255,0.30)');
  g.save();
  g.translate(420, 118 + floatY);
  g.rotate(-0.08);
  poly(g, [[-44, 14], [0, 4], [0, 34], [-44, 40]], '#5e2e6e');
  poly(g, [[44, 14], [0, 4], [0, 34], [44, 40]], '#6e3a80');
  poly(g, [[-38, 12], [0, 3], [0, 30], [-38, 35]], '#f2e6c8');
  poly(g, [[38, 12], [0, 3], [0, 30], [38, 35]], '#f7efda');
  if (side === 0) sparkle(g, -19, 18, 10, '#8c4ab8');
  else {
    disc(g, -19, 18, 9, '#8c4ab8');
    disc(g, -14, 14, 7.5, '#f2e6c8');
  }
  for (let i = 0; i < 3; i++) {
    stroke(g, [[8, 12 + i * 7], [30, 15 + i * 7]], 'rgba(90,70,50,0.65)', 2);
  }
  g.restore();
  sparkle(g, 368, 92 + floatY, 7, '#c8a8ff', 0.8);
  sparkle(g, 472, 140 + floatY, 6, '#c8a8ff', 0.7);

  // Cauldron, centre — the brew turns purple in the Echo. (diff)
  glow(g, 294, 404, 96, side === 0 ? 'rgba(90,220,130,0.28)' : 'rgba(180,110,255,0.30)');
  // Fire beneath.
  for (let i = 0; i < 5; i++) {
    const fx = 252 + i * 21;
    ellipse(g, fx, 466, 11, 17 + Math.sin(t * 7 + i * 1.8) * 4, i % 2 ? '#e86a2e' : '#f2a03e');
    ellipse(g, fx, 470, 5.5, 10, '#ffe9b0');
  }
  stroke(g, [[238, 478], [350, 478]], '#4a3620', 9);
  ellipse(g, 294, 420, 76, 56, '#2c2c34');
  ellipse(g, 294, 408, 72, 48, '#3a3a44');
  ellipse(g, 294, 384, 64, 17, '#1e1e24');
  ellipse(g, 294, 384, 57, 13.5, side === 0 ? '#43c465' : '#9c5ae8');
  // Bubbles.
  const bub = seeded(99);
  for (let i = 0; i < 9; i++) {
    const bx = 252 + bub() * 84;
    const phase = (t * 0.55 + bub()) % 1;
    const by = 384 - phase * 34;
    g.globalAlpha = 1 - phase * 0.75;
    disc(g, bx, by, 3 + phase * 6, side === 0 ? '#7ae89a' : '#c89aff');
  }
  g.globalAlpha = 1;
  // Stirring spoon and handle.
  stroke(g, [[330, 386], [372, 322]], '#8a6238', 8);
  ellipse(g, 376, 316, 10, 14, '#a87c48', 0.6);
  g.beginPath();
  g.arc(294, 402, 80, Math.PI * 1.12, Math.PI * 1.88);
  g.strokeStyle = '#4a4a55';
  g.lineWidth = 6;
  g.stroke();
  // Steam curls.
  g.globalAlpha = 0.5;
  stroke(g, [[266, 356], [258, 330], [270, 306]], '#d8e8dc', 4);
  stroke(g, [[300, 352], [308, 326], [296, 300]], '#d8e8dc', 4);
  g.globalAlpha = 1;

  // Wizard hat on a stand, left — its band changes colour. (diff)
  stroke(g, [[92, 452], [92, 404]], '#4a3620', 7);
  poly(g, [[62, 456], [122, 456], [108, 442], [76, 442]], '#3a2a18');
  ellipse(g, 92, 402, 52, 12, '#4a3a7a');
  poly(g, [[58, 400], [104, 400], [128, 300], [96, 330], [72, 352]], '#5a4894');
  poly(g, [[58, 400], [104, 400], [100, 380], [64, 380]], side === 0 ? '#c8a24a' : '#c33e4e');
  sparkle(g, 88, 356, 8, '#f7d774');
  sparkle(g, 104, 382, 6, '#f7d774');
  disc(g, 76, 368, 3, '#f7d774');

  // Candles, left of the cauldron — one flame is out in the Echo. (diff)
  const candle2 = (x, y, h, lit) => {
    rbox(g, x - 7, y - h, 14, h, 4, '#f2e6c8');
    ellipse(g, x, y - h + 2, 7, 3, '#e3d3a8');
    if (lit) {
      glow(g, x, y - h - 12, 30, 'rgba(255,200,110,0.45)');
      ellipse(g, x, y - h - 12, 5, 10, '#ffb84a');
      ellipse(g, x, y - h - 8, 2.5, 5.5, '#ffe9b0');
    } else {
      stroke(g, [[x, y - h - 3], [x + 4, y - h - 15]], 'rgba(200,200,200,0.65)', 2.2);
    }
  };
  candle2(168, 456, 52, true);
  candle2(196, 456, 38, side === 0);
  candle2(222, 456, 62, true);

  // Crystal ball on a claw stand, right — its glow changes colour. (diff)
  const orb = side === 0 ? '#7ac8e8' : '#e87ac8';
  glow(g, 478, 382, 72, side === 0 ? 'rgba(110,190,235,0.35)' : 'rgba(235,110,200,0.35)');
  poly(g, [[448, 452], [508, 452], [492, 428], [464, 428]], '#4a3620');
  stroke(g, [[458, 430], [450, 404]], '#8a6a2a', 6);
  stroke(g, [[498, 430], [506, 404]], '#8a6a2a', 6);
  disc(g, 478, 382, 40, orb);
  const orbGrad = g.createRadialGradient(462, 364, 4, 478, 382, 44);
  orbGrad.addColorStop(0, 'rgba(255,255,255,0.85)');
  orbGrad.addColorStop(0.4, 'rgba(255,255,255,0.12)');
  orbGrad.addColorStop(1, 'rgba(20,16,50,0.35)');
  disc(g, 478, 382, 40, orbGrad);
  sparkle(g, 490, 396, 9, 'rgba(255,255,255,0.85)');
  sparkle(g, 462, 402, 6, 'rgba(255,255,255,0.7)');

  // Hourglass on the floor, right — the sand has run lower in the Echo. (diff)
  const hx = 540;
  const hy = 452;
  rbox(g, hx - 20, hy - 64, 40, 8, 3, '#6e4a28');
  rbox(g, hx - 20, hy - 4, 40, 8, 3, '#6e4a28');
  stroke(g, [[hx - 16, hy - 56], [hx - 16, hy - 4]], '#8a6238', 5);
  stroke(g, [[hx + 16, hy - 56], [hx + 16, hy - 4]], '#8a6238', 5);
  poly(g, [[hx - 13, hy - 56], [hx + 13, hy - 56], [hx, hy - 30]], 'rgba(215,232,238,0.4)');
  poly(g, [[hx - 13, hy - 4], [hx + 13, hy - 4], [hx, hy - 30]], 'rgba(215,232,238,0.4)');
  if (side === 0) {
    poly(g, [[hx - 10, hy - 52], [hx + 10, hy - 52], [hx, hy - 33]], '#f2d492');
    poly(g, [[hx - 7, hy - 6], [hx + 7, hy - 6], [hx, hy - 16]], '#f2d492');
  } else {
    poly(g, [[hx - 5, hy - 44], [hx + 5, hy - 44], [hx, hy - 33]], '#f2d492');
    poly(g, [[hx - 11, hy - 6], [hx + 11, hy - 6], [hx, hy - 22]], '#f2d492');
  }
  stroke(g, [[hx, hy - 30], [hx, hy - 12]], '#f2d492', 2);

  // Potted mandrake by the window sill.
  poly(g, [[392, 300], [428, 300], [420, 332], [400, 332]], '#a35a2e');
  for (let i = 0; i < 5; i++) {
    ellipse(g, 396 + i * 7, 284 - (i % 2) * 8, 6, 17, i % 2 ? '#4a7a4f' : '#5e8c52', (i - 2) * 0.3);
  }
}

// ---- the collection --------------------------------------------------------

export const SCENES = [
  {
    id: 'observatory',
    name: 'The Observatory',
    sub: 'First light over the dome',
    time: 150,
    paint: paintObservatory,
    diffs: [
      { x: 498, y: 74, r: 44, label: 'The moon changed phase' },
      { x: 158, y: 94, r: 46, label: 'A shooting star vanished' },
      { x: 92, y: 148, r: 50, label: "Saturn's ring turned pink" },
      { x: 310, y: 249, r: 36, label: 'The dome flag changed colour' },
      { x: 233, y: 412, r: 34, label: 'A window went dark' },
      { x: 118, y: 406, r: 32, label: 'The owl flew away' },
    ],
  },
  {
    id: 'clockshop',
    name: "The Clockmaker's Shop",
    sub: 'Every clock disagrees politely',
    time: 150,
    paint: paintClockShop,
    diffs: [
      { x: 294, y: 168, r: 52, label: 'The grand clock tells another time' },
      { x: 484, y: 150, r: 38, label: 'The cuckoo stayed home' },
      { x: 92, y: 196, r: 52, label: 'A brass gear turned silver' },
      { x: 132, y: 300, r: 38, label: 'A shelf clock is missing' },
      { x: 294, y: 64, r: 50, label: 'The lamp shade changed colour' },
      { x: 452, y: 436, r: 32, label: 'The teacup turned rose' },
      { x: 152, y: 434, r: 30, label: "The cat's bow changed colour" },
    ],
  },
  {
    id: 'express',
    name: 'The Evening Express',
    sub: 'Last train to Echo Valley',
    time: 140,
    paint: paintTrain,
    diffs: [
      { x: 118, y: 388, r: 30, label: 'The engine number changed' },
      { x: 98, y: 136, r: 42, label: 'A puff of steam is missing' },
      { x: 460, y: 352, r: 32, label: 'A carriage window went dark' },
      { x: 432, y: 132, r: 30, label: 'A bird left the flock' },
      { x: 548, y: 341, r: 36, label: 'The signal turned red' },
      { x: 96, y: 412, r: 32, label: "The conductor's cap changed colour" },
      { x: 204, y: 478, r: 36, label: 'A suitcase changed colour' },
    ],
  },
  {
    id: 'library',
    name: 'The Grand Library',
    sub: 'Dust, lamplight and quiet shelves',
    time: 140,
    paint: paintLibrary,
    diffs: [
      { x: 294, y: 168, r: 46, label: 'The moon became a star' },
      { x: 105, y: 161, r: 34, label: 'A book is missing from the shelf' },
      { x: 200, y: 300, r: 48, label: 'The ladder moved along' },
      { x: 478, y: 356, r: 54, label: "The globe's ocean changed colour" },
      { x: 294, y: 374, r: 50, label: 'The reading lamp changed colour' },
      { x: 258, y: 422, r: 42, label: "The open book's cover changed" },
      { x: 120, y: 332, r: 32, label: 'A candle flame went out' },
      { x: 294, y: 492, r: 42, label: 'The rug medallion changed colour' },
    ],
  },
  {
    id: 'balloons',
    name: 'The Balloon Festival',
    sub: 'Dawn patrol over the meadow',
    time: 130,
    paint: paintBalloons,
    diffs: [
      { x: 196, y: 212, r: 96, label: "The great balloon's stripes changed" },
      { x: 478, y: 108, r: 40, label: 'A small balloon is missing' },
      { x: 252, y: 322, r: 40, label: 'The basket flag changed colour' },
      { x: 368, y: 104, r: 48, label: 'An extra cloud drifted in' },
      { x: 446, y: 300, r: 72, label: "A balloon's pattern changed" },
      { x: 522, y: 196, r: 30, label: 'An extra bird crossed the sky' },
      { x: 96, y: 462, r: 56, label: 'A tent changed colour' },
      { x: 284, y: 478, r: 34, label: 'A bunting flag changed colour' },
    ],
  },
  {
    id: 'alchemy',
    name: "The Alchemist's Tower",
    sub: 'Mind the bubbling cauldron',
    time: 120,
    paint: paintAlchemy,
    diffs: [
      { x: 294, y: 384, r: 72, label: 'The brew turned purple' },
      { x: 104, y: 158, r: 42, label: 'A potion changed colour' },
      { x: 472, y: 158, r: 42, label: 'A potion bottle is missing' },
      { x: 401, y: 136, r: 40, label: 'The spell book rune changed' },
      { x: 268, y: 140, r: 32, label: 'An extra star appeared' },
      { x: 92, y: 390, r: 48, label: "The wizard hat's band changed" },
      { x: 196, y: 404, r: 32, label: 'A candle flame went out' },
      { x: 478, y: 382, r: 52, label: 'The crystal ball changed colour' },
      { x: 540, y: 422, r: 40, label: 'The hourglass sand ran lower' },
    ],
  },
];

export const TOTAL_DIFFS = SCENES.reduce((sum, s) => sum + s.diffs.length, 0);
