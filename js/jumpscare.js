// High-Impact Full-Screen Animated Canvas Jump Scare Renderer
// Draws terrifying, animated close-ups of Caustic, Revenant, Bloodhound, and Wattson!

export class JumpScareOverlay {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.active = false;
    this.type = 'revenant';
    this.timer = 0;
    this.duration = 0.75;
    this.lethal = false;
    this.onComplete = null;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  trigger(type, duration = 0.72, lethal = false, onComplete = null) {
    this.active = true;
    this.type = type;
    this.timer = 0;
    this.duration = duration;
    this.lethal = lethal;
    this.onComplete = onComplete;
    this.canvas.classList.add('active');
  }

  update(dt) {
    if (!this.active) return;
    this.timer += dt;
    const progress = Math.min(1, this.timer / this.duration);
    this._render(progress);

    if (this.timer >= this.duration) {
      this.active = false;
      this.canvas.classList.remove('active');
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      const cb = this.onComplete;
      this.onComplete = null;
      if (cb) cb();
    }
  }

  _render(p) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Violent lunge zoom + chaotic horror shake
    const lunge = 0.78 + Math.min(1, p * 3.5) * 0.42 + Math.sin(p * 42) * 0.05;
    const shakeX = (Math.random() - 0.5) * w * 0.065 * (1 - p * 0.35);
    const shakeY = (Math.random() - 0.5) * h * 0.065 * (1 - p * 0.35);

    // Strobe background
    const strobe = Math.floor(this.timer * 32) % 2 === 0;
    if (this.type === 'caustic') {
      ctx.fillStyle = strobe ? '#162808' : '#040803';
    } else if (this.type === 'revenant') {
      ctx.fillStyle = strobe ? '#2b0404' : '#050202';
    } else if (this.type === 'bloodhound') {
      ctx.fillStyle = strobe ? '#330804' : '#070202';
    } else {
      ctx.fillStyle = strobe ? '#092d42' : '#03080d';
    }
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w * 0.5 + shakeX, h * 0.52 + shakeY);
    const scale = (Math.min(w, h) / 620) * lunge;
    ctx.scale(scale, scale);

    if (this.type === 'caustic') this._drawCausticFace(ctx, p);
    else if (this.type === 'revenant') this._drawRevenantFace(ctx, p);
    else if (this.type === 'bloodhound') this._drawBloodhoundFace(ctx, p);
    else this._drawWattsonFace(ctx, p);

    ctx.restore();

    // Glitch horizontal tear lines + vignette
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let i = 0; i < 14; i++) {
      const gy = Math.random() * h;
      const gh = 2 + Math.random() * 14;
      ctx.fillRect(0, gy, w, gh);
    }

    const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.88)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  _drawCausticFace(ctx, p) {
    // Swirling toxic Nox gas aura
    for (let i = 0; i < 12; i++) {
      const ang = i * 0.55 + p * 4;
      const r = 160 + (i % 3) * 55;
      const gx = Math.cos(ang) * r;
      const gy = Math.sin(ang) * r;
      const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, 130);
      grad.addColorStop(0, 'rgba(157, 255, 42, 0.42)');
      grad.addColorStop(1, 'rgba(20, 60, 5, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, 130, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shoulders & Heavy Bio-Collar
    ctx.fillStyle = '#182115';
    ctx.beginPath();
    ctx.ellipse(0, 260, 290, 140, 0, Math.PI, 0);
    ctx.fill();

    // Head silhouette
    ctx.fillStyle = '#20261e';
    ctx.beginPath();
    ctx.ellipse(0, -10, 155, 200, 0, 0, Math.PI * 2);
    ctx.fill();

    // Forehead grime & slicked hair shadow
    ctx.fillStyle = '#10140f';
    ctx.beginPath();
    ctx.ellipse(0, -155, 135, 65, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gas mask lower respirator chassis
    ctx.fillStyle = '#141913';
    ctx.strokeStyle = '#4e6336';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-135, 10);
    ctx.lineTo(-105, 165);
    ctx.lineTo(0, 210);
    ctx.lineTo(105, 165);
    ctx.lineTo(135, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Twin side Nox canisters
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * 118, 122);
      ctx.rotate(dir * 0.35);
      ctx.fillStyle = '#243018';
      ctx.fillRect(-34, -44, 68, 88);
      ctx.fillStyle = '#9dff2a';
      ctx.fillRect(-34, -10, 68, 18);
      ctx.restore();
    }

    // Center mouth vent grill
    ctx.fillStyle = '#090d08';
    ctx.beginPath();
    ctx.arc(0, 115, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#75b822';
    ctx.lineWidth = 4;
    for (let y = 85; y <= 145; y += 14) {
      ctx.beginPath();
      ctx.moveTo(-36, y);
      ctx.lineTo(36, y);
      ctx.stroke();
    }

    // Blazing eerie yellow-green eyes / goggles
    for (const dir of [-1, 1]) {
      const ex = dir * 64;
      const ey = -34;
      ctx.fillStyle = '#0c100b';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 50, 34, dir * -0.1, 0, Math.PI * 2);
      ctx.fill();

      const glow = ctx.createRadialGradient(ex, ey, 4, ex, ey, 46);
      glow.addColorStop(0, '#f6ffaa');
      glow.addColorStop(0.5, '#9dff2a');
      glow.addColorStop(1, 'rgba(100,200,20,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 42, 24, dir * -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Piercing dark pinpoint pupil
      ctx.fillStyle = '#060904';
      ctx.beginPath();
      ctx.arc(ex, ey, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawRevenantFace(ctx, p) {
    // Crimson Silence energy burst behind skull
    const aura = ctx.createRadialGradient(0, 0, 20, 0, 0, 320);
    aura.addColorStop(0, 'rgba(255, 30, 15, 0.65)');
    aura.addColorStop(0.6, 'rgba(140, 5, 5, 0.3)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 320, 0, Math.PI * 2);
    ctx.fill();

    // Red tattered hood / cowl
    ctx.fillStyle = '#750c0c';
    ctx.beginPath();
    ctx.moveTo(-185, -135);
    ctx.quadraticCurveTo(0, -255, 185, -135);
    ctx.lineTo(155, 45);
    ctx.lineTo(-155, 45);
    ctx.closePath();
    ctx.fill();

    // Metallic Death-Mask Skull
    ctx.fillStyle = '#c8c4bc';
    ctx.beginPath();
    ctx.moveTo(-125, -120);
    ctx.lineTo(125, -120);
    ctx.lineTo(145, 5);
    ctx.lineTo(95, 115);
    ctx.lineTo(0, 145);
    ctx.lineTo(-95, 115);
    ctx.lineTo(-145, 5);
    ctx.closePath();
    ctx.fill();

    // Dark skull cheekbones & cracks
    ctx.fillStyle = '#1b1918';
    ctx.beginPath();
    ctx.moveTo(-125, 15);
    ctx.lineTo(-75, 55);
    ctx.lineTo(-92, 110);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(125, 15);
    ctx.lineTo(75, 55);
    ctx.lineTo(92, 110);
    ctx.closePath();
    ctx.fill();

    // Snapping mechanical jaw opening wider as p increases!
    const jawDrop = 35 + Math.sin(p * 28) * 18 + p * 55;
    ctx.fillStyle = '#090303';
    ctx.beginPath();
    ctx.rect(-78, 85, 156, jawDrop + 30);
    ctx.fill();

    // Mechanical teeth rows
    ctx.fillStyle = '#dfd9cf';
    for (let tx = -68; tx <= 56; tx += 20) {
      ctx.fillRect(tx, 84, 12, 26);
      ctx.fillRect(tx, 88 + jawDrop, 12, 28);
    }

    // Lower jawbone plate
    ctx.fillStyle = '#99948c';
    ctx.beginPath();
    ctx.moveTo(-95, 112 + jawDrop);
    ctx.lineTo(95, 112 + jawDrop);
    ctx.lineTo(65, 175 + jawDrop);
    ctx.lineTo(-65, 175 + jawDrop);
    ctx.closePath();
    ctx.fill();

    // Nasal cavity
    ctx.fillStyle = '#110707';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(18, 48);
    ctx.lineTo(-18, 48);
    ctx.closePath();
    ctx.fill();

    // Deep sunken sockets + piercing glowing crimson eyes
    for (const dir of [-1, 1]) {
      const ex = dir * 60;
      const ey = -44;
      ctx.fillStyle = '#080202';
      ctx.beginPath();
      ctx.moveTo(ex - 42, ey - 20);
      ctx.lineTo(ex + 42, ey - 8);
      ctx.lineTo(ex + 32, ey + 30);
      ctx.lineTo(ex - 34, ey + 24);
      ctx.closePath();
      ctx.fill();

      const eyeGlow = ctx.createRadialGradient(ex, ey + 2, 2, ex, ey + 2, 42);
      eyeGlow.addColorStop(0, '#ffffff');
      eyeGlow.addColorStop(0.28, '#ff2211');
      eyeGlow.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = eyeGlow;
      ctx.beginPath();
      ctx.arc(ex, ey + 2, 42, 0, Math.PI * 2);
      ctx.fill();
    }

    // Reaching skeletal claw fingers framing the screen edges
    ctx.strokeStyle = '#332f2e';
    ctx.lineWidth = 18;
    for (const dir of [-1, 1]) {
      for (let f = 0; f < 3; f++) {
        ctx.beginPath();
        ctx.moveTo(dir * 320, 260 - f * 70);
        ctx.lineTo(dir * (190 - f * 15), 110 - f * 55);
        ctx.stroke();
      }
    }
  }

  _drawBloodhoundFace(ctx, p) {
    // Beast of the Hunt thermal crimson burst
    const aura = ctx.createRadialGradient(0, -10, 30, 0, -10, 340);
    aura.addColorStop(0, 'rgba(255, 45, 15, 0.72)');
    aura.addColorStop(0.7, 'rgba(110, 8, 5, 0.35)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -10, 340, 0, Math.PI * 2);
    ctx.fill();

    // Wide-brimmed hunter helmet
    ctx.fillStyle = '#1b1413';
    ctx.beginPath();
    ctx.ellipse(0, -110, 285, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crown & hood
    ctx.fillStyle = '#241a18';
    ctx.beginPath();
    ctx.arc(0, -115, 145, Math.PI, 0);
    ctx.fill();

    // Tactical mask / respirator face
    ctx.fillStyle = '#181414';
    ctx.beginPath();
    ctx.moveTo(-135, -90);
    ctx.lineTo(135, -90);
    ctx.lineTo(110, 120);
    ctx.lineTo(0, 185);
    ctx.lineTo(-110, 120);
    ctx.closePath();
    ctx.fill();

    // Snout respirator tube
    ctx.fillStyle = '#2d2524';
    ctx.beginPath();
    ctx.arc(0, 85, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0d0909';
    ctx.beginPath();
    ctx.arc(0, 85, 34, 0, Math.PI * 2);
    ctx.fill();

    // Blazing crimson Beast-of-the-Hunt goggles with lens flares
    for (const dir of [-1, 1]) {
      const ex = dir * 64;
      const ey = -22;
      ctx.fillStyle = '#090303';
      ctx.beginPath();
      ctx.arc(ex, ey, 48, 0, Math.PI * 2);
      ctx.fill();

      const g = ctx.createRadialGradient(ex, ey, 5, ex, ey, 55);
      g.addColorStop(0, '#fff2e6');
      g.addColorStop(0.3, '#ff2b0f');
      g.addColorStop(1, 'rgba(255, 20, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex, ey, 55, 0, Math.PI * 2);
      ctx.fill();

      // Horizontal red thermal flare
      ctx.fillStyle = 'rgba(255, 50, 20, 0.75)';
      ctx.fillRect(ex - 160, ey - 4, 320, 8);
    }

    // Sonar scan rings
    ctx.strokeStyle = `rgba(255, 60, 25, ${1 - p})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 100 + p * 260, 0, Math.PI * 2);
    ctx.stroke();
  }

  _drawWattsonFace(ctx, p) {
    // High-voltage electric surge aura
    const aura = ctx.createRadialGradient(0, 0, 20, 0, 0, 320);
    aura.addColorStop(0, 'rgba(80, 225, 255, 0.75)');
    aura.addColorStop(0.6, 'rgba(15, 90, 160, 0.3)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 320, 0, Math.PI * 2);
    ctx.fill();

    // Insulated hood silhouette
    ctx.fillStyle = '#122938';
    ctx.beginPath();
    ctx.ellipse(0, 10, 165, 210, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pale corrupted visor face
    ctx.fillStyle = '#09141d';
    ctx.beginPath();
    ctx.ellipse(0, 8, 118, 152, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing electric scar + blinding cyan eyes
    for (const dir of [-1, 1]) {
      const ex = dir * 50;
      const ey = -24;
      const g = ctx.createRadialGradient(ex, ey, 4, ex, ey, 44);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#42e3ff');
      g.addColorStop(1, 'rgba(40, 210, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex, ey, 44, 0, Math.PI * 2);
      ctx.fill();
    }

    // Jagged lightning arcs across the whole face
    ctx.strokeStyle = '#aef4ff';
    ctx.lineWidth = 4;
    for (let bolt = 0; bolt < 7; bolt++) {
      ctx.beginPath();
      let bx = (Math.random() - 0.5) * 480;
      let by = -280;
      ctx.moveTo(bx, by);
      for (let seg = 0; seg < 6; seg++) {
        bx += (Math.random() - 0.5) * 110;
        by += 95;
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }
  }
}
