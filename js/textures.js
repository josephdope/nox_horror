// Procedural Canvas Texture Generator for Humbert Labs (WebGL2)

function createCanvas(size = 256) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function addNoise(ctx, w, h, alpha = 18) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * alpha;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function makeLabWall(bloody = false) {
  const c = createCanvas(256);
  const ctx = c.getContext('2d');

  // Base grimy metal
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#1e2421');
  grad.addColorStop(0.55, '#2b332f');
  grad.addColorStop(1, '#161b18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Panel seams
  ctx.strokeStyle = '#0e1210';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 175);
  ctx.strokeRect(132, 4, 120, 175);

  // Inner highlights
  ctx.strokeStyle = 'rgba(180,210,190,0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(7, 7, 114, 169);
  ctx.strokeRect(135, 7, 114, 169);

  // Rivets
  ctx.fillStyle = '#111613';
  for (const x of [14, 114, 142, 242]) {
    for (const y of [16, 92, 168]) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hazard stripe band near bottom
  const bandY = 194;
  const bandH = 26;
  ctx.fillStyle = '#c8a61d';
  ctx.fillRect(0, bandY, 256, bandH);
  ctx.fillStyle = '#141715';
  for (let x = -32; x < 288; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, bandY);
    ctx.lineTo(x + 16, bandY);
    ctx.lineTo(x + 2, bandY + bandH);
    ctx.lineTo(x - 14, bandY + bandH);
    ctx.closePath();
    ctx.fill();
  }

  // Lower kickplate
  ctx.fillStyle = '#131815';
  ctx.fillRect(0, 220, 256, 36);

  // Grime / chemical drips
  for (let i = 0; i < 18; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 140;
    const h = 30 + Math.random() * 90;
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(18, 28, 12, 0.45)');
    g.addColorStop(1, 'rgba(18, 28, 12, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 2 + Math.random() * 5, h);
  }

  // Stencil marking
  ctx.fillStyle = 'rgba(157, 255, 42, 0.25)';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('HUMBERT LABS // 04', 22, 42);
  ctx.fillStyle = 'rgba(200, 220, 200, 0.16)';
  ctx.font = '10px monospace';
  ctx.fillText('NOX CONTAINMENT ZONE', 22, 56);

  if (bloody) {
    // Crimson smears and warning scrawl
    ctx.fillStyle = 'rgba(120, 8, 8, 0.72)';
    for (let i = 0; i < 6; i++) {
      const bx = 35 + Math.random() * 185;
      const by = 65 + Math.random() * 95;
      ctx.beginPath();
      ctx.ellipse(bx, by, 10 + Math.random() * 20, 5 + Math.random() * 14, Math.random(), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(bx - 2, by, 4, 25 + Math.random() * 55);
    }
    ctx.fillStyle = 'rgba(165, 16, 16, 0.85)';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('BREATHE IT IN', 44, 126);
  }

  addNoise(ctx, 256, 256, 22);
  return c;
}

function makeFloor() {
  const c = createCanvas(256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181d1a';
  ctx.fillRect(0, 0, 256, 256);

  // Steel tiles
  const tile = 64;
  for (let y = 0; y < 256; y += tile) {
    for (let x = 0; x < 256; x += tile) {
      ctx.fillStyle = ((x + y) / tile) % 2 === 0 ? '#1d2320' : '#161b18';
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      // Grate slits
      ctx.fillStyle = '#0d110f';
      for (let gx = x + 10; gx < x + tile - 8; gx += 10) {
        ctx.fillRect(gx, y + 12, 4, tile - 24);
      }
    }
  }

  // Chemical stains
  for (let i = 0; i < 5; i++) {
    const rx = Math.random() * 256;
    const ry = Math.random() * 256;
    const rad = 20 + Math.random() * 45;
    const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
    g.addColorStop(0, 'rgba(65, 110, 20, 0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  addNoise(ctx, 256, 256, 18);
  return c;
}

function makeCeiling() {
  const c = createCanvas(256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#101412';
  ctx.fillRect(0, 0, 256, 256);

  // Structural ribs
  ctx.fillStyle = '#19201c';
  ctx.fillRect(0, 0, 256, 20);
  ctx.fillRect(0, 120, 256, 20);
  ctx.fillRect(0, 0, 18, 256);
  ctx.fillRect(120, 0, 18, 256);

  // Vent grate in panel
  ctx.fillStyle = '#080b09';
  ctx.fillRect(36, 36, 68, 68);
  ctx.fillStyle = '#1d2420';
  for (let y = 42; y < 98; y += 8) {
    ctx.fillRect(40, y, 60, 3);
  }

  addNoise(ctx, 256, 256, 14);
  return c;
}

function makeExitDoor() {
  const c = createCanvas(256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1f2523';
  ctx.fillRect(0, 0, 256, 256);

  // Heavy blast door seam
  ctx.fillStyle = '#0c100e';
  ctx.fillRect(124, 0, 8, 256);

  // Reinforced plates
  ctx.strokeStyle = '#3a4640';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 104, 232);
  ctx.strokeRect(140, 12, 104, 232);

  // Hazard border
  ctx.fillStyle = '#d4a619';
  ctx.fillRect(16, 195, 224, 24);
  ctx.fillStyle = '#111412';
  for (let x = 0; x < 256; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 195);
    ctx.lineTo(x + 14, 195);
    ctx.lineTo(x + 2, 219);
    ctx.lineTo(x - 12, 219);
    ctx.closePath();
    ctx.fill();
  }

  // Exit label
  ctx.fillStyle = '#9dff2a';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('EXIT AIRLOCK', 42, 74);
  ctx.fillStyle = '#ff4433';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('4 KEYCARDS + AUX POWER', 40, 104);

  addNoise(ctx, 256, 256, 16);
  return c;
}

function makeSupplyBin() {
  const c = createCanvas(256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d3236';
  ctx.fillRect(0, 0, 256, 256);

  // Apex Supply Bin red/white top trim
  ctx.fillStyle = '#b72822';
  ctx.fillRect(0, 0, 256, 62);
  ctx.fillStyle = '#d9dedc';
  ctx.fillRect(0, 62, 256, 26);

  // Vertical ribs
  ctx.fillStyle = '#191d20';
  for (let x = 24; x < 256; x += 48) {
    ctx.fillRect(x, 96, 10, 140);
  }
  ctx.fillStyle = '#9dff2a';
  ctx.fillRect(96, 105, 64, 10);

  addNoise(ctx, 256, 256, 14);
  return c;
}

function makeCrate() {
  const c = createCanvas(256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2a2e29';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#151815';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 244, 244);
  ctx.beginPath();
  ctx.moveTo(12, 12);
  ctx.lineTo(244, 244);
  ctx.moveTo(244, 12);
  ctx.lineTo(12, 244);
  ctx.strokeStyle = 'rgba(15,18,15,0.6)';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = 'rgba(220, 190, 40, 0.5)';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('HAMMOND', 76, 118);
  ctx.fillText('BIO-CARGO', 66, 144);
  addNoise(ctx, 256, 256, 20);
  return c;
}

function makeNoxTrap() {
  const c = createCanvas(128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b201c';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#7ed91e';
  ctx.fillRect(0, 26, 128, 22);
  ctx.fillRect(0, 74, 128, 16);
  ctx.fillStyle = '#101410';
  for (let x = 8; x < 128; x += 24) {
    ctx.fillRect(x, 26, 8, 22);
  }
  addNoise(ctx, 128, 128, 16);
  return c;
}

function makePowerPanel() {
  const c = createCanvas(256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e2428';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#9dff2a';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 228, 228);

  // Gauges
  ctx.fillStyle = '#090d0a';
  ctx.fillRect(30, 34, 196, 70);
  ctx.fillStyle = '#ff4433';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('AUX BREAKER', 58, 76);

  // Lever slot
  ctx.fillStyle = '#0d1012';
  ctx.fillRect(104, 124, 48, 92);
  ctx.fillStyle = '#d9b526';
  ctx.fillRect(92, 162, 72, 20);
  addNoise(ctx, 256, 256, 12);
  return c;
}

function makeSolidWhite() {
  const c = createCanvas(4);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 4, 4);
  return c;
}

export function createGameTextures(gl) {
  const defs = {
    wall: makeLabWall(false),
    wall_blood: makeLabWall(true),
    floor: makeFloor(),
    ceiling: makeCeiling(),
    door_exit: makeExitDoor(),
    supply_bin: makeSupplyBin(),
    crate: makeCrate(),
    nox_trap: makeNoxTrap(),
    panel_power: makePowerPanel(),
    white: makeSolidWhite(),
  };

  const textures = {};
  for (const [name, canvas] of Object.entries(defs)) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    textures[name] = tex;
  }
  return textures;
}
