// EXPERIMENT: NOX — Main Game Loop, Player Controller, Interactions, Traps & HUD

import { HorrorEngine, mat4TRS } from './engine.js';
import { createGameTextures } from './textures.js';
import {
  CELL_SIZE,
  MAP_COLS,
  MAP_ROWS,
  WALL_HEIGHT,
  LEVELS,
  FacilityMap,
  cellToWorld,
  getSectorName,
} from './map.js';
import { HorrorAudio } from './audio.js';
import { JumpScareOverlay } from './jumpscare.js';
import { LegendStalker, ScareDirector, LEGEND_QUOTES } from './entities.js';

class ExperimentNoxGame {
  constructor() {
    this.canvas = document.getElementById('gl-canvas');
    this.radarCanvas = document.getElementById('radar-canvas');
    this.radarCtx = this.radarCanvas.getContext('2d');
    this.scareCanvas = document.getElementById('jumpscare-canvas');

    this.engine = new HorrorEngine(this.canvas);
    this.textures = createGameTextures(this.engine.gl);
    this.audio = new HorrorAudio();
    this.jumpscare = new JumpScareOverlay(this.scareCanvas);

    // UI references
    this.ui = {
      hud: document.getElementById('hud'),
      title: document.getElementById('screen-title'),
      pause: document.getElementById('screen-pause'),
      death: document.getElementById('screen-death'),
      win: document.getElementById('screen-win'),
      sector: document.getElementById('sector-name'),
      levelBadge: document.getElementById('level-badge'),
      keycards: document.getElementById('keycard-count'),
      keycardTotal: document.getElementById('keycard-total'),
      power: document.getElementById('power-status'),
      exit: document.getElementById('exit-status'),
      bpm: document.getElementById('bpm-value'),
      interactPrompt: document.getElementById('interact-prompt'),
      interactText: document.getElementById('interact-text'),
      radioBanner: document.getElementById('radio-banner'),
      radioSpeaker: document.getElementById('radio-speaker'),
      radioText: document.getElementById('radio-text'),
      toast: document.getElementById('toast-msg'),
      barHealth: document.getElementById('bar-health'),
      barStamina: document.getElementById('bar-stamina'),
      barBattery: document.getElementById('bar-battery'),
      valHealth: document.getElementById('val-health'),
      valStamina: document.getElementById('val-stamina'),
      valBattery: document.getElementById('val-battery'),
      countSyringe: document.getElementById('count-syringe'),
      countDecoy: document.getElementById('count-decoy'),
      countArc: document.getElementById('count-arc'),
      countAmmo: document.getElementById('count-ammo'),
      slotWingman: document.getElementById('slot-wingman'),
      slotArc: document.getElementById('slot-arc'),
      slotStrobe: document.getElementById('slot-strobe'),
      slotShove: document.getElementById('slot-shove'),
      stanceText: document.getElementById('stance-text'),
      crosshair: document.getElementById('crosshair'),
      hitmarker: document.getElementById('hitmarker'),
      huntersCount: document.getElementById('hunters-count'),
      fxGas: document.getElementById('fx-gas'),
      fxDamage: document.getElementById('fx-damage'),
      fxShock: document.getElementById('fx-shock'),
      fxSilence: document.getElementById('fx-silence'),
      fxStrobe: document.getElementById('fx-strobe'),
      deathKiller: document.getElementById('death-killer'),
      deathQuote: document.getElementById('death-quote'),
      deathStats: document.getElementById('death-stats'),
      winStamp: document.getElementById('win-stamp'),
      winTitle: document.getElementById('win-title'),
      winQuote: document.getElementById('win-quote'),
      winStats: document.getElementById('win-stats'),
      btnNextLevel: document.getElementById('btn-next-level'),
    };

    this.state = 'title'; // title | playing | paused | dead | win
    this.difficulty = 'standard';
    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.keys = {};
    this.pointerLocked = false;
    this.mouseDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    this.time = 0;
    this.lastFrame = performance.now();

    // Initialize a preview map so background renders cleanly even on title screen
    this._setupNewRun('standard', true, 0);
    this._bindEvents();
    this._loop(performance.now());
  }

  _setupNewRun(difficulty = this.difficulty, previewOnly = false, levelIndex = this.levelIndex, carryGear = null) {
    this.difficulty = difficulty;
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    this.level = LEVELS[this.levelIndex];
    this.map = new FacilityMap(this.levelIndex);
    this.map.buildGeometry(this.engine);

    const baseSyringes = difficulty === 'nightmare' ? 1 : 2;
    const baseArcStars = difficulty === 'nightmare' ? 1 : 2;

    this.player = {
      x: this.map.playerSpawn.x,
      z: this.map.playerSpawn.z,
      y: 1.68,
      yaw: 0, // facing North into the sector
      pitch: 0,
      health: 100,
      stamina: 100,
      battery: 100,
      flashlightOn: true,
      crouching: false,
      sprinting: false,
      moving: false,
      syringes: carryGear ? Math.max(baseSyringes, carryGear.syringes + 1) : baseSyringes,
      decoys: carryGear ? Math.max(2, carryGear.decoys) : 2,
      arcStars: carryGear ? Math.max(baseArcStars, carryGear.arcStars + 1) : baseArcStars,
      hasWingman: carryGear ? carryGear.hasWingman : false,
      wingmanAmmo: carryGear ? carryGear.wingmanAmmo : 0,
      wingmanCooldown: 0,
      wingmanRecoil: 0,
      muzzleFlash: 0,
      arcCooldown: 0,
      strobeCooldown: 0,
      strobeFlash: 0,
      shoveCooldown: 0,
      hitmarkerTimer: 0,
      hitmarkerKill: false,
      keycards: 0,
      bobPhase: 0,
      stepTimer: 0,
      shake: 0,
      noxExposure: 0,
      damageFlash: 0,
      shockFlash: 0,
      silenceTimer: 0,
      flashFlickerTimer: 0,
      fenceShockCooldown: 0,
    };

    // Spawn all level hunters in guaranteed open corridors across the facility
    this.legends = this.level.hunters.map((h) => {
      const w = cellToWorld(h.col, h.row);
      const safe = this.map.findNearestOpenPos(w.x, w.z, 0.42, true);
      return new LegendStalker(h.type, safe.x, safe.z, difficulty, this.level.speedMult);
    });

    this.scareDirector = new ScareDirector(difficulty);
    this.radarPings = [];
    this.activeDecoy = null;
    this.arcProjectiles = [];
    this.tracers = [];
    this.empBlasts = [];
    this.sonar = { active: false, origin: [0, 1.5, 0], radius: 0, alpha: 0 };
    this.heartbeatTimer = 0;
    this.radioTimer = 0;
    this.toastTimer = 0;
    this.causticTauntTimer = 26;
    this.currentInteract = null;

    this.stats = {
      elapsed: 0,
      scaresSurvived: 0,
      binsOpened: 0,
      trapsDisarmed: 0,
      legendsEliminated: 0,
    };

    if (!previewOnly) {
      this._showRadio(this.level.introLegend, this.level.introSpeaker, this.level.introLine, 5.5);
    }
    this._updateHUD();
  }

  _bindEvents() {
    // Level selection (updates live 3D background preview too!)
    document.querySelectorAll('.level-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.level-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const idx = parseInt(btn.dataset.level, 10) || 0;
        this.levelIndex = idx;
        if (this.state === 'title') {
          this._setupNewRun(this.difficulty, true, idx);
        }
      });
    });

    // Difficulty selection
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.difficulty = btn.dataset.diff;
      });
    });

    // Start & menu buttons
    document.getElementById('btn-start').addEventListener('click', () => this.startGame());
    document.getElementById('btn-scare-test').addEventListener('click', () => {
      this.audio.init();
      const types = ['revenant', 'caustic', 'bloodhound', 'wattson'];
      const t = types[Math.floor(Math.random() * types.length)];
      this.audio.playJumpScare(t, false);
      this.jumpscare.trigger(t, 0.72, false);
    });

    document.getElementById('btn-resume').addEventListener('click', () => this.resumeGame());
    document.getElementById('btn-restart-pause').addEventListener('click', () => this.startGame());
    document.getElementById('btn-retry').addEventListener('click', () => this.startGame());
    document.getElementById('btn-play-again').addEventListener('click', () => this.startGame());
    if (this.ui.btnNextLevel) {
      this.ui.btnNextLevel.addEventListener('click', () => this.nextLevel());
    }
    document.getElementById('btn-menu-death').addEventListener('click', () => this.showTitle());
    document.getElementById('btn-menu-win').addEventListener('click', () => this.showTitle());

    // Keyboard input
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys[code] = true;

      if (code === 'Escape') {
        if (this.state === 'playing') {
          this.pauseGame();
        } else if (this.state === 'paused') {
          this.resumeGame();
        }
        return;
      }

      if (this.state !== 'playing') return;

      if (code === 'KeyF') this._toggleFlashlight();
      if (code === 'KeyC' || code === 'ControlLeft') this._toggleCrouch();
      if (code === 'KeyE') this._tryInteract();
      if (code === 'KeyQ') this._useSyringe();
      if (code === 'KeyG') this._throwDecoy();
      if (code === 'KeyR') this._throwArcStar();
      if (code === 'KeyX') this._triggerFlashStrobe();
      if (code === 'KeyV') this._meleeShove();
      if (code === 'Space') {
        e.preventDefault();
        this._fireWingman();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Pointer lock & mouse look (with click-drag fallback if pointer lock blocked)
    this.canvas.addEventListener('click', () => {
      if (this.state === 'playing' && !this.pointerLocked) {
        this.audio.init();
        if (this.canvas.requestPointerLock) {
          try {
            this.canvas.requestPointerLock();
          } catch (_) {}
        }
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.state !== 'playing') return;
      if (this.pointerLocked) {
        this._rotateCamera(e.movementX, e.movementY);
      } else if (this.mouseDragging) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this._rotateCamera(dx * 1.4, dy * 1.4);
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'playing') return;
      if (e.button === 2) {
        this._throwArcStar();
        return;
      }
      if (e.button === 0 && this.pointerLocked) {
        this._fireWingman();
        return;
      }
      if (!this.pointerLocked && e.button === 0) {
        this.mouseDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    });
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });
    window.addEventListener('mouseup', () => {
      this.mouseDragging = false;
    });
  }

  _rotateCamera(dx, dy) {
    const sens = 0.0024;
    this.player.yaw += dx * sens;
    this.player.pitch = Math.max(-1.05, Math.min(1.05, this.player.pitch - dy * sens));
  }

  startGame(levelIndex = this.levelIndex, carryGear = null) {
    this.audio.init();
    this._setupNewRun(this.difficulty, false, levelIndex, carryGear);
    this.state = 'playing';
    this.ui.title.classList.add('hidden');
    this.ui.pause.classList.add('hidden');
    this.ui.death.classList.add('hidden');
    this.ui.win.classList.add('hidden');
    this.ui.hud.classList.remove('hidden');
    if (this.canvas.requestPointerLock) {
      try {
        this.canvas.requestPointerLock();
      } catch (_) {}
    }
  }

  nextLevel() {
    if (this.levelIndex >= LEVELS.length - 1) {
      this.startGame(0, null);
      return;
    }
    const carryGear = {
      hasWingman: this.player.hasWingman,
      wingmanAmmo: this.player.wingmanAmmo,
      syringes: this.player.syringes,
      arcStars: this.player.arcStars,
      decoys: this.player.decoys,
    };
    const nextIdx = this.levelIndex + 1;
    document.querySelectorAll('.level-btn').forEach((b) => {
      b.classList.toggle('active', parseInt(b.dataset.level, 10) === nextIdx);
    });
    this.startGame(nextIdx, carryGear);
  }

  pauseGame() {
    this.state = 'paused';
    this.ui.pause.classList.remove('hidden');
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  resumeGame() {
    this.state = 'playing';
    this.ui.pause.classList.add('hidden');
    if (this.canvas.requestPointerLock) {
      try {
        this.canvas.requestPointerLock();
      } catch (_) {}
    }
  }

  showTitle() {
    this.state = 'title';
    this.ui.hud.classList.add('hidden');
    this.ui.death.classList.add('hidden');
    this.ui.win.classList.add('hidden');
    this.ui.pause.classList.add('hidden');
    this.ui.title.classList.remove('hidden');
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  _toggleFlashlight() {
    if (this.player.silenceTimer > 0) {
      this._showToast('SILENCED — FLASHLIGHT DISABLED!');
      return;
    }
    if (this.player.battery <= 0.5) {
      this.player.flashlightOn = false;
      this.audio.playFlashlightClick(false);
      this._showToast('BATTERY DEPLETED — LOOT SUPPLY BINS');
      return;
    }
    this.player.flashlightOn = !this.player.flashlightOn;
    this.audio.playFlashlightClick(this.player.flashlightOn);
  }

  _toggleCrouch() {
    this.player.crouching = !this.player.crouching;
    this.ui.stanceText.textContent = this.player.crouching ? 'CROUCH' : 'STAND';
  }

  _useSyringe() {
    if (this.player.syringes <= 0) {
      this._showToast('NO SYRINGES LEFT');
      return;
    }
    if (this.player.health >= 99 && this.player.noxExposure < 0.1) {
      this._showToast('VITALS ALREADY STABLE');
      return;
    }
    this.player.syringes--;
    this.player.health = Math.min(100, this.player.health + 45);
    this.player.noxExposure = 0;
    this.audio.playPickup(false);
    this._showToast('SYRINGE INJECTED (+45 HP, GAS CLEARED)');
  }

  _throwDecoy() {
    if (this.player.decoys <= 0) {
      this._showToast('NO SOUND DECOYS LEFT');
      return;
    }
    this.player.decoys--;
    const fx = Math.sin(this.player.yaw);
    const fz = -Math.cos(this.player.yaw);
    let dx = this.player.x;
    let dz = this.player.z;
    // Place decoy up to 5.5m forward without going through walls
    for (let d = 0.5; d <= 5.5; d += 0.5) {
      const tx = this.player.x + fx * d;
      const tz = this.player.z + fz * d;
      if (this.map.isSolidAt(tx, tz, 0.25)) break;
      dx = tx;
      dz = tz;
    }
    this.activeDecoy = { x: dx, z: dz, timer: 6.5, pingTimer: 0 };
    this.audio.playDecoyPing();
    this._showToast('SOUND DECOY DEPLOYED — LURING HUNTERS');
    for (const l of this.legends) {
      if (l.alive) l.alertTo(dx, dz, 6.5);
    }
  }

  _onLegendDamaged(legend, amount, knockX = 0, knockZ = 0, sourceLabel = 'WINGMAN') {
    const res = legend.takeDamage(amount, this.map, knockX, knockZ);
    if (res.alreadyDead) return res;

    this.player.hitmarkerTimer = res.killed ? 0.5 : 0.3;
    this.player.hitmarkerKill = res.killed;
    this.audio.playHitConfirm(res.killed);

    const q = LEGEND_QUOTES[legend.type];
    if (res.killed) {
      this.stats.legendsEliminated++;
      const aliveCount = this.legends.filter((l) => l.alive).length;
      this._showToast(
        aliveCount === 0
          ? `ELIMINATED ${q.name}! ALL HUNTERS DOWN!`
          : `ELIMINATED ${q.name}! (${aliveCount} HUNTER${aliveCount === 1 ? '' : 'S'} LEFT)`
      );
      this._showRadio(legend.type, `${q.name} // TERMINATED`, q.eliminated, 4.4);
    } else {
      this._showToast(`${q.name} HIT BY ${sourceLabel}! (${res.hp}/${res.maxHp} HP — 1 SHOT LEFT!)`);
      legend.alertTo(this.player.x, this.player.z, 7.5);
    }
    return res;
  }

  _fireWingman() {
    const p = this.player;
    if (!p.hasWingman) {
      if (p.wingmanCooldown <= 0) {
        p.wingmanCooldown = 0.5;
        this._showToast('NO WINGMAN — LOOT APEX SUPPLY BINS! ([R] ARC STAR / [X] STROBE / [V] SHOVE)');
      }
      return;
    }
    if (p.wingmanCooldown > 0) return;

    if (p.wingmanAmmo <= 0) {
      p.wingmanCooldown = 0.28;
      this.audio.playDryFire();
      this._showToast('WINGMAN EMPTY — SEARCH SUPPLY BINS FOR MORE ROUNDS');
      return;
    }

    p.wingmanAmmo--;
    p.wingmanCooldown = 0.38;
    p.wingmanRecoil = 1.0;
    p.muzzleFlash = 0.14;
    p.shake = Math.max(p.shake, 0.28);
    p.pitch = Math.min(1.05, p.pitch + 0.04);

    this.audio.playWingmanShot();

    // Gunshot noise alerts surviving hunters across nearby corridors
    for (const l of this.legends) {
      if (!l.alive) continue;
      if (Math.hypot(l.x - p.x, l.z - p.z) < 26) {
        l.alertTo(p.x, p.z, 8.5);
      }
    }

    // Compute aim ray
    const dirX = Math.sin(p.yaw) * Math.cos(p.pitch);
    const dirY = Math.sin(p.pitch);
    const dirZ = -Math.cos(p.yaw) * Math.cos(p.pitch);
    const ox = p.x;
    const oy = p.y;
    const oz = p.z;

    const wallHit = this.map.raycastWorld(ox, oy, oz, dirX, dirY, dirZ, 40);
    let bestDist = wallHit.dist;
    let hitPoint = { x: wallHit.x, y: wallHit.y, z: wallHit.z };
    let hitType = wallHit.hit ? 'wall' : 'none';
    let hitTarget = null;

    // Helper: ray-vs-vertical-cylinder test
    const testCylinder = (cx, cz, radius, minY, maxY) => {
      const toX = cx - ox;
      const toZ = cz - oz;
      const horizLenSq = dirX * dirX + dirZ * dirZ;
      if (horizLenSq < 1e-6) return null;
      // Closest approach in XZ along ray parameter t
      const tProj = (toX * dirX + toZ * dirZ) / horizLenSq;
      if (tProj < 0.1 || tProj > bestDist) return null;
      const px = ox + dirX * tProj;
      const pz = oz + dirZ * tProj;
      const dXZ = Math.hypot(px - cx, pz - cz);
      if (dXZ > radius) return null;
      const py = oy + dirY * tProj;
      if (py < minY || py > maxY) return null;
      return { dist: tProj, x: px, y: py, z: pz };
    };

    // 1. Check alive hunting Legends (2 shots to kill!)
    for (const l of this.legends) {
      if (!l.alive) continue;
      const hit = testCylinder(l.x, l.z, 0.64, 0.0, 2.38);
      if (hit && hit.dist < bestDist) {
        bestDist = hit.dist;
        hitPoint = hit;
        hitType = 'legend';
        hitTarget = l;
      }
    }

    // 2. Check Hallway Apparition (shooting banishes phantom!)
    const app = this.scareDirector.apparition;
    if (app) {
      const hit = testCylinder(app.x, app.z, 0.68, 0.0, 2.38);
      if (hit && hit.dist < bestDist) {
        bestDist = hit.dist;
        hitPoint = hit;
        hitType = 'apparition';
        hitTarget = app;
      }
    }

    // 3. Check Caustic Nox Gas Barrels (shoot to safely neutralize!)
    for (const trap of this.map.gasTraps) {
      if (trap.disarmed || trap.triggered) continue;
      const hit = testCylinder(trap.x, trap.z, 0.56, 0.0, 1.05);
      if (hit && hit.dist < bestDist) {
        bestDist = hit.dist;
        hitPoint = hit;
        hitType = 'gas_trap';
        hitTarget = trap;
      }
    }

    // 4. Check Wattson Electric Fence Pylons (shoot either post to short out fence!)
    for (const f of this.map.fences) {
      if (!f.active) continue;
      for (const side of [-1.2, 1.2]) {
        const hit = testCylinder(f.x, f.z + side, 0.42, 0.0, 2.05);
        if (hit && hit.dist < bestDist) {
          bestDist = hit.dist;
          hitPoint = hit;
          hitType = 'fence';
          hitTarget = f;
        }
      }
    }

    // Visual bullet tracer from muzzle to impact
    const rightX = Math.cos(p.yaw);
    const rightZ = Math.sin(p.yaw);
    const startX = ox + rightX * 0.22 + dirX * 0.55;
    const startY = oy - 0.14 + dirY * 0.55;
    const startZ = oz + rightZ * 0.22 + dirZ * 0.55;

    this.tracers.push({
      x1: startX, y1: startY, z1: startZ,
      x2: hitPoint.x, y2: hitPoint.y, z2: hitPoint.z,
      life: 0.16,
      maxLife: 0.16,
      color: hitType === 'legend' ? [1.0, 0.28, 0.18] : [1.0, 0.85, 0.35],
    });

    // Apply hit outcome
    if (hitType === 'legend' && hitTarget) {
      this._onLegendDamaged(hitTarget, 1, dirX * 0.85, dirZ * 0.85, 'WINGMAN');
    } else if (hitType === 'apparition') {
      this.scareDirector.apparition = null;
      this.player.hitmarkerTimer = 0.25;
      this.player.hitmarkerKill = false;
      this.audio.playHitConfirm(false);
      this._showToast('PHANTOM DISPERSED!');
    } else if (hitType === 'gas_trap' && hitTarget) {
      hitTarget.disarmed = true;
      this.stats.trapsDisarmed++;
      this.player.hitmarkerTimer = 0.22;
      this.player.hitmarkerKill = false;
      this.audio.playHitConfirm(false);
      this._showToast('NOX BARREL DESTROYED!');
    } else if (hitType === 'fence' && hitTarget) {
      hitTarget.active = false;
      hitTarget.disabledTimer = 22.0;
      this.player.hitmarkerTimer = 0.22;
      this.player.hitmarkerKill = false;
      this.audio.playElectricZap(0);
      this._showToast('WATTSON PYLON SHOT — FENCE DISABLED (22s)');
    }
  }

  _throwArcStar() {
    const p = this.player;
    if (p.arcCooldown > 0) return;
    if (p.arcStars <= 0) {
      this._showToast('NO ARC STARS LEFT — LOOT APEX SUPPLY BINS');
      return;
    }

    p.arcStars--;
    p.arcCooldown = 0.65;
    this.audio.playArcStarThrow();

    const dirX = Math.sin(p.yaw) * Math.cos(p.pitch);
    const dirY = Math.sin(p.pitch) + 0.08;
    const dirZ = -Math.cos(p.yaw) * Math.cos(p.pitch);
    const speed = 19.5;

    this.arcProjectiles.push({
      x: p.x + dirX * 0.55,
      y: p.y - 0.1 + dirY * 0.55,
      z: p.z + dirZ * 0.55,
      vx: dirX * speed,
      vy: dirY * speed,
      vz: dirZ * speed,
      spin: 0,
      stuck: false,
      stuckLegend: null,
      fuse: 0.8,
      flightTime: 0,
    });
  }

  _detonateArcStar(arc) {
    this.audio.playArcStarDetonate();
    this.empBlasts.push({
      x: arc.x,
      y: Math.max(0.4, arc.y),
      z: arc.z,
      radius: 0.4,
      maxRadius: 4.8,
      life: 0.45,
      maxLife: 0.45,
    });

    const dToPlayer = Math.hypot(arc.x - this.player.x, arc.z - this.player.z);
    if (dToPlayer < 12) {
      this.player.shake = Math.max(this.player.shake, (1 - dToPlayer / 12) * 0.5);
    }

    let stunnedCount = 0;
    for (const l of this.legends) {
      if (!l.alive) continue;
      const d = Math.hypot(l.x - arc.x, l.z - arc.z);
      const isDirectStick = arc.stuckLegend === l;
      if (isDirectStick || d < 4.8) {
        stunnedCount++;
        const awayX = d > 0.05 ? (l.x - arc.x) / d : 0;
        const awayZ = d > 0.05 ? (l.z - arc.z) / d : 0;
        if (isDirectStick) {
          // Direct Arc Star stick deals 1 HP damage + 5.5s EMP paralysis!
          const res = this._onLegendDamaged(l, 1, awayX * 0.7, awayZ * 0.7, 'ARC STAR');
          if (!res.killed) {
            l.applyStun(5.5, 'emp');
          }
        } else {
          l.applyStun(4.5, 'emp', awayX * 0.75, awayZ * 0.75, this.map);
        }
      }
    }

    // Short out nearby Wattson fences & disarm nearby Nox traps
    for (const f of this.map.fences) {
      if (f.active && Math.hypot(f.x - arc.x, f.z - arc.z) < 5.5) {
        f.active = false;
        f.disabledTimer = 22.0;
      }
    }
    for (const trap of this.map.gasTraps) {
      if (!trap.disarmed && !trap.triggered && Math.hypot(trap.x - arc.x, trap.z - arc.z) < 4.2) {
        trap.disarmed = true;
        this.stats.trapsDisarmed++;
      }
    }
    if (this.scareDirector.apparition) {
      const app = this.scareDirector.apparition;
      if (Math.hypot(app.x - arc.x, app.z - arc.z) < 6.0) {
        this.scareDirector.apparition = null;
      }
    }

    if (stunnedCount > 0 && !arc.stuckLegend) {
      this._showToast(`ARC STAR EMP STUNNED ${stunnedCount} HUNTER${stunnedCount > 1 ? 'S' : ''} (4.5s)!`);
    }
  }

  _triggerFlashStrobe() {
    const p = this.player;
    if (p.silenceTimer > 0) {
      this._showToast('SILENCED — UV STROBE DISABLED!');
      return;
    }
    if (p.strobeCooldown > 0) {
      this._showToast(`UV STROBE RECHARGING (${p.strobeCooldown.toFixed(1)}s)`);
      return;
    }
    if (p.battery < 22) {
      this._showToast('NEED 22% BATTERY FOR FLASHLIGHT UV STROBE');
      return;
    }

    p.battery = Math.max(0, p.battery - 22);
    p.strobeCooldown = 4.5;
    p.strobeFlash = 0.6;
    p.shake = Math.max(p.shake, 0.25);
    this.audio.playFlashStrobe();

    const fx = Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);

    const blindedNames = [];
    for (const l of this.legends) {
      if (!l.alive) continue;
      const dx = l.x - p.x;
      const dz = l.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 9.5) continue;
      const dot = (dx * fx + dz * fz) / Math.max(0.01, dist);
      if (dot > 0.5 && this.map.hasLineOfSight(p.x, p.z, l.x, l.z)) {
        const pushX = (dx / Math.max(0.1, dist)) * 0.9;
        const pushZ = (dz / Math.max(0.1, dist)) * 0.9;
        l.applyStun(3.5, 'blind', pushX, pushZ, this.map);
        blindedNames.push(LEGEND_QUOTES[l.type].name);
      }
    }

    // Banish hallway apparition in beam
    const app = this.scareDirector.apparition;
    if (app) {
      const dx = app.x - p.x;
      const dz = app.z - p.z;
      const dist = Math.hypot(dx, dz);
      const dot = (dx * fx + dz * fz) / Math.max(0.01, dist);
      if (dist < 12 && dot > 0.45) {
        this.scareDirector.apparition = null;
      }
    }

    if (blindedNames.length > 0) {
      this.player.hitmarkerTimer = 0.28;
      this.player.hitmarkerKill = false;
      this._showToast(`UV STROBE BLINDED ${blindedNames.join(' & ')} (3.5s)!`);
    } else {
      this._showToast('UV STROBE DISCHARGED (-22% BATTERY)');
    }
  }

  _meleeShove() {
    const p = this.player;
    if (p.shoveCooldown > 0) return;
    if (p.stamina < 20) {
      this._showToast('NOT ENOUGH STAMINA TO SHOVE');
      return;
    }

    p.stamina = Math.max(0, p.stamina - 20);
    p.shoveCooldown = 3.0;
    p.shake = Math.max(p.shake, 0.26);

    const fx = Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    let hitAny = false;
    let pushedName = '';

    for (const l of this.legends) {
      if (!l.alive) continue;
      const dx = l.x - p.x;
      const dz = l.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2.75) continue;
      const dot = (dx * fx + dz * fz) / Math.max(0.01, dist);
      if (dot > 0.2 || dist < 1.65) {
        const pushX = (dx / Math.max(0.1, dist)) * 1.75;
        const pushZ = (dz / Math.max(0.1, dist)) * 1.75;
        l.applyStun(2.1, 'generic', pushX, pushZ, this.map);
        hitAny = true;
        pushedName = LEGEND_QUOTES[l.type].name;
      }
    }

    this.audio.playMeleeShove(hitAny);
    if (hitAny) {
      this.player.hitmarkerTimer = 0.24;
      this.player.hitmarkerKill = false;
      this._showToast(`SHOVED ${pushedName} BACK! RUN OR FIRE!`);
    }
  }

  _findInteractable() {
    const px = this.player.x;
    const pz = this.player.z;
    const fx = Math.sin(this.player.yaw);
    const fz = -Math.cos(this.player.yaw);

    let best = null;
    let bestScore = Infinity;

    const consider = (x, z, maxDist, label, action) => {
      const dx = x - px;
      const dz = z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist) return;
      const dot = (dx * fx + dz * fz) / Math.max(0.001, dist);
      if (dot < 0.45 && dist > 1.1) return;
      const score = dist - dot * 0.8;
      if (score < bestScore) {
        bestScore = score;
        best = { label, action };
      }
    };

    // 1. Keycards
    const totalCards = this.map.keycards.length;
    for (const k of this.map.keycards) {
      if (!k.collected) {
        consider(k.x, k.z, 2.5, `TAKE KEYCARD [${k.code}]`, () => {
          k.collected = true;
          this.player.keycards++;
          this.audio.playPickup(true);
          this._showToast(`KEYCARD ${k.code} ACQUIRED (${this.player.keycards}/${totalCards})`);
          // Collecting a keycard heightens tension & alerts nearest hunter!
          this._alertNearestLegend(px, pz, 9.0);
          if (this.player.keycards === 2) {
            this._showRadio('revenant', 'REVENANT // INTERCOM', LEGEND_QUOTES.revenant.radio[0], 4.5);
          } else if (this.player.keycards === totalCards) {
            this._showRadio('caustic', 'CAUSTIC // INTERCOM', LEGEND_QUOTES.caustic.radio[3], 5.0);
          }
        });
      }
    }

    // 2. Supply Bins
    for (const bin of this.map.supplyBins) {
      if (!bin.opened) {
        consider(bin.x, bin.z, 2.6, 'OPEN APEX SUPPLY BIN', () => this._openSupplyBin(bin));
      }
    }

    // 3. Auxiliary Power Breaker
    if (!this.map.powerPanel.activated) {
      consider(this.map.powerPanel.x, this.map.powerPanel.z, 2.7, 'RESTORE AUXILIARY POWER', () => {
        this.map.powerPanel.activated = true;
        this.audio.playPickup(true);
        this.audio.playElectricZap(0);
        this.player.shake = 0.25;
        this._showToast('AUXILIARY POWER RESTORED! HUNTERS ALERTED!');
        this._showRadio('wattson', 'WATTSON // SURGE ALERT', LEGEND_QUOTES.wattson.radio[1], 4.8);
        for (const l of this.legends) {
          l.alertTo(this.map.powerPanel.x, this.map.powerPanel.z, 10.0);
        }
      });
    }

    // 4. Wattson Electric Fence Nodes (hack to disable for 18s)
    for (const f of this.map.fences) {
      if (f.active) {
        consider(f.x, f.z, 2.8, 'DISABLE WATTSON FENCE NODE', () => {
          f.active = false;
          f.disabledTimer = 18.0;
          this.audio.playElectricZap(0);
          this._showToast('ELECTRIC FENCE DISABLED (18s)');
        });
      }
    }

    // 5. Caustic Nox Traps (disarm silently when crouching!)
    for (const t of this.map.gasTraps) {
      if (!t.triggered && !t.disarmed) {
        const label = this.player.crouching ? 'DISARM NOX GAS TRAP' : 'CROUCH [C] TO DISARM NOX TRAP';
        consider(t.x, t.z, 2.4, label, () => {
          if (!this.player.crouching) {
            this._triggerGasTrap(t);
            return;
          }
          t.disarmed = true;
          this.stats.trapsDisarmed++;
          this.audio.playFlashlightClick(false);
          this._showToast('NOX TRAP DISARMED');
        });
      }
    }

    // 6. Exit Airlock
    const ex = this.map.exitDoor;
    const ready = this.player.keycards >= totalCards && this.map.powerPanel.activated;
    const exitLabel = ready
      ? (this.levelIndex < LEVELS.length - 1 ? `BREACH AIRLOCK → LVL ${this.level.number + 1}` : 'BREACH SURFACE AIRLOCK & ESCAPE')
      : `AIRLOCK LOCKED (${this.player.keycards}/${totalCards} KEYCARDS${this.map.powerPanel.activated ? '' : ' + AUX POWER'})`;
    consider(ex.x, ex.z, 3.0, exitLabel, () => {
      if (ready) {
        this._winGame();
      } else {
        this.audio.playFlashlightClick(false);
        this._showToast(`NEED ALL ${totalCards} KEYCARDS & AUXILIARY POWER`);
      }
    });

    return best;
  }

  _tryInteract() {
    if (this.currentInteract) {
      this.currentInteract.action();
    }
  }

  _openSupplyBin(bin) {
    bin.opened = true;
    this.stats.binsOpened++;
    this.audio.playBinOpen();

    if (bin.contents === 'wingman') {
      if (!this.player.hasWingman) {
        this.player.hasWingman = true;
        this.player.wingmanAmmo = 5;
        this.audio.playPickup(true);
        this._showToast('ACQUIRED WINGMAN (5 BULLETS) — [CLICK / SPACE] TO FIRE! 2 SHOTS KILL A HUNTER');
      } else {
        this.player.wingmanAmmo += 5;
        this.audio.playPickup(true);
        this._showToast('FOUND WINGMAN HEAVY AMMO (+5 BULLETS)');
      }
    } else if (bin.contents === 'arc_star') {
      this.player.arcStars += 2;
      this.player.battery = Math.min(100, this.player.battery + 25);
      this.audio.playPickup(false);
      this._showToast('FOUND ARC STARS (+2) & FLASHLIGHT CELL (+25%)');
    } else if (bin.contents === 'battery') {
      this.player.battery = Math.min(100, this.player.battery + 55);
      this.player.decoys++;
      this.audio.playPickup(false);
      this._showToast('FOUND FLASHLIGHT CELL (+55%) & SOUND DECOY (+1)');
    } else if (bin.contents === 'syringe') {
      this.player.syringes++;
      this.player.battery = Math.min(100, this.player.battery + 30);
      this.audio.playPickup(false);
      this._showToast('FOUND MED SYRINGE (+1) & BATTERY (+30%)');
    } else if (bin.contents === 'decoy') {
      this.player.decoys++;
      this.audio.playPickup(false);
      this._showToast('FOUND SOUND DECOY (+1)');
    } else if (bin.contents === 'scare_revenant') {
      // Supply Bin Revenant Ambush Jump Scare!
      this.player.shake = 0.55;
      this.player.flashFlickerTimer = 0.9;
      this.player.battery = Math.min(100, this.player.battery + 30);
      this._triggerMiniScare('revenant', 0.72);
      this._showRadio('revenant', 'REVENANT // AMBUSH', LEGEND_QUOTES.revenant.radio[1], 3.5);
      this._alertNearestLegend(bin.x, bin.z, 7.0);
    } else if (bin.contents === 'scare_caustic') {
      // Rigged Caustic Nox Bin!
      this.player.noxExposure = Math.min(1, this.player.noxExposure + 0.85);
      this.player.health = Math.max(10, this.player.health - 12);
      this.player.arcStars++;
      this.player.shake = 0.5;
      this.audio.playGasHiss(0, 0);
      this._triggerMiniScare('caustic', 0.68);
      this._showToast('RIGGED NOX BIN! SALVAGED +1 ARC STAR');
      this._alertNearestLegend(bin.x, bin.z, 8.0);
    }
  }

  _triggerGasTrap(trap) {
    if (trap.triggered || trap.disarmed) return;
    trap.triggered = true;
    trap.activeTimer = 11.0;
    this.audio.playGasHiss(0, 0);
    this.player.noxExposure = Math.min(1, this.player.noxExposure + 0.9);
    this.player.shake = 0.4;
    this._triggerMiniScare('caustic', 0.48);
    this._showToast('NOX GAS TRAP TRIGGERED!');
    this._alertNearestLegend(trap.x, trap.z, 9.0);
  }

  _alertNearestLegend(x, z, dur = 8.0) {
    let best = null;
    let bestD = Infinity;
    for (const l of this.legends) {
      if (!l.alive) continue;
      const d = Math.hypot(l.x - x, l.z - z);
      if (d < bestD) {
        bestD = d;
        best = l;
      }
    }
    if (best) best.alertTo(x, z, dur);
  }

  _triggerMiniScare(type, duration = 0.6) {
    this.stats.scaresSurvived++;
    this.audio.playJumpScare(type, false);
    this.jumpscare.trigger(type, duration, false);
  }

  _handleLegendAttack(legend) {
    const lethal = this.player.health <= legend.attackDamage;
    this.player.health = Math.max(0, this.player.health - legend.attackDamage);
    this.player.damageFlash = 1.0;
    this.player.shake = 0.85;

    if (lethal) {
      this.state = 'dead';
      if (document.pointerLockElement) document.exitPointerLock();
      this.audio.playJumpScare(legend.type, true);
      this.jumpscare.trigger(legend.type, 1.25, true, () => {
        this._showDeathScreen(legend.type);
      });
    } else {
      // Non-lethal mauling + massive jump scare + knockback escape window!
      this.stats.scaresSurvived++;
      this.audio.playJumpScare(legend.type, false);
      this.jumpscare.trigger(legend.type, 0.78, false);
      this._showToast(`${LEGEND_QUOTES[legend.type].name} STRUCK YOU! RUN!`);
    }
  }

  _showDeathScreen(killerType) {
    const info = LEGEND_QUOTES[killerType] || LEGEND_QUOTES.caustic;
    this.ui.hud.classList.add('hidden');
    this.ui.deathKiller.textContent = `CLAIMED BY ${info.name}`;
    this.ui.deathQuote.textContent = info.death;
    this.ui.deathStats.innerHTML = this._renderStatsHTML();
    this.ui.death.classList.remove('hidden');
  }

  _winGame() {
    this.state = 'win';
    if (document.pointerLockElement) document.exitPointerLock();
    this.audio.playPickup(true);
    this.ui.hud.classList.add('hidden');

    const hasNext = this.levelIndex < LEVELS.length - 1;
    if (hasNext) {
      const nextLvl = LEVELS[this.levelIndex + 1];
      if (this.ui.winStamp) this.ui.winStamp.textContent = `${this.level.code} CLEARED`;
      if (this.ui.winTitle) this.ui.winTitle.textContent = `AIRLOCK BREACHED — LVL ${this.level.number} SURVIVED`;
      if (this.ui.winQuote) {
        this.ui.winQuote.textContent = `"Airlock seals disengaged. Descending into ${nextLvl.code}: ${nextLvl.name} — your Wingman & gear carry over."`;
      }
      if (this.ui.btnNextLevel) {
        this.ui.btnNextLevel.textContent = `NEXT: LVL ${nextLvl.number} — ${nextLvl.name}`;
        this.ui.btnNextLevel.classList.remove('hidden');
      }
    } else {
      if (this.ui.winStamp) this.ui.winStamp.textContent = 'ALL 3 SECTORS ESCAPED';
      if (this.ui.winTitle) this.ui.winTitle.textContent = 'SURFACE REACHED — CAMPAIGN COMPLETE';
      if (this.ui.winQuote) {
        this.ui.winQuote.textContent = '"Remarkable... the variable survived Humbert Labs, the Surge Conduit, and the Foundry."';
      }
      if (this.ui.btnNextLevel) {
        this.ui.btnNextLevel.classList.add('hidden');
      }
    }

    this.ui.winStats.innerHTML = this._renderStatsHTML();
    this.ui.win.classList.remove('hidden');
  }

  _renderStatsHTML() {
    const mins = Math.floor(this.stats.elapsed / 60);
    const secs = Math.floor(this.stats.elapsed % 60).toString().padStart(2, '0');
    const totalCards = this.map.keycards.length;
    const totalHunters = this.legends.length;
    return `
      <div class="stat-item"><div class="stat-label">SECTOR</div><div class="stat-val">LVL ${this.level.number}: ${this.level.code}</div></div>
      <div class="stat-item"><div class="stat-label">TIME IN SECTOR</div><div class="stat-val">${mins}:${secs}</div></div>
      <div class="stat-item"><div class="stat-label">KEYCARDS</div><div class="stat-val">${this.player.keycards} / ${totalCards}</div></div>
      <div class="stat-item"><div class="stat-label">HUNTERS ELIMINATED</div><div class="stat-val">${this.stats.legendsEliminated} / ${totalHunters}</div></div>
    `;
  }

  _showRadio(legendClass, speaker, text, duration = 4.5) {
    this.ui.radioBanner.className = legendClass;
    this.ui.radioSpeaker.textContent = speaker;
    this.ui.radioText.textContent = text;
    this.ui.radioBanner.classList.remove('hidden');
    this.radioTimer = duration;
  }

  _showToast(msg) {
    this.ui.toast.textContent = msg;
    this.ui.toast.classList.remove('hidden');
    this.toastTimer = 2.6;
  }

  _update(dt) {
    this.time += dt;
    this.jumpscare.update(dt);

    if (this.state !== 'playing') {
      // Gentle idle camera sway on title screen
      if (this.state === 'title') {
        this.player.yaw = Math.sin(this.time * 0.25) * 0.35;
      }
      return;
    }

    this.stats.elapsed += dt;

    // 1. Arrow key look fallback
    const turnSpeed = 2.0;
    if (this.keys['ArrowLeft']) this.player.yaw -= turnSpeed * dt;
    if (this.keys['ArrowRight']) this.player.yaw += turnSpeed * dt;
    if (this.keys['ArrowUp']) this.player.pitch = Math.min(1.0, this.player.pitch + 1.4 * dt);
    if (this.keys['ArrowDown']) this.player.pitch = Math.max(-1.0, this.player.pitch - 1.4 * dt);

    // 2. Movement (WASD)
    let moveF = 0, moveR = 0;
    if (this.keys['KeyW']) moveF += 1;
    if (this.keys['KeyS']) moveF -= 1;
    if (this.keys['KeyD']) moveR += 1;
    if (this.keys['KeyA']) moveR -= 1;

    const moving = moveF !== 0 || moveR !== 0;
    this.player.moving = moving;

    const wantsSprint = (this.keys['ShiftLeft'] || this.keys['ShiftRight']) && moving && !this.player.crouching;
    this.player.sprinting = wantsSprint && this.player.stamina > 3;

    if (this.player.sprinting) {
      this.player.stamina = Math.max(0, this.player.stamina - 24 * dt);
    } else {
      this.player.stamina = Math.min(100, this.player.stamina + (moving ? 11 : 20) * dt);
    }

    let speed = this.player.crouching ? 2.25 : this.player.sprinting ? 5.6 : 3.65;
    if (this.player.noxExposure > 0.25) speed *= 0.72; // Nox gas slows you down!

    if (moving) {
      const len = Math.hypot(moveF, moveR);
      moveF /= len;
      moveR /= len;

      const fx = Math.sin(this.player.yaw);
      const fz = -Math.cos(this.player.yaw);
      const rx = Math.cos(this.player.yaw);
      const rz = Math.sin(this.player.yaw);

      const dx = (fx * moveF + rx * moveR) * speed * dt;
      const dz = (fz * moveF + rz * moveR) * speed * dt;

      const moved = this.map.moveWithCollision(this.player.x, this.player.z, dx, dz, 0.42);
      this.player.x = moved.x;
      this.player.z = moved.z;

      this.player.bobPhase += dt * (this.player.sprinting ? 13 : this.player.crouching ? 6 : 9);
      this.player.stepTimer -= dt;
      if (this.player.stepTimer <= 0) {
        this.player.stepTimer = this.player.sprinting ? 0.31 : this.player.crouching ? 0.62 : 0.45;
        this.audio.playPlayerStep(this.player.sprinting, this.player.crouching);
      }
    }

    // Smooth eye height (stand vs crouch)
    const targetY = this.player.crouching ? 1.05 : 1.68;
    this.player.y += (targetY - this.player.y) * Math.min(1, dt * 10);

    // 3. Flashlight battery drain & Silence disruption
    if (this.player.silenceTimer > 0) {
      this.player.silenceTimer -= dt;
    }
    if (this.player.flashFlickerTimer > 0) {
      this.player.flashFlickerTimer -= dt;
    }
    if (this.player.flashlightOn && this.player.silenceTimer <= 0) {
      const drain = this.difficulty === 'nightmare' ? 1.55 : 0.95;
      this.player.battery = Math.max(0, this.player.battery - drain * dt);
      if (this.player.battery <= 0) {
        this.player.flashlightOn = false;
        this.audio.playFlashlightClick(false);
        this._showToast('FLASHLIGHT DEAD! FIND BATTERIES IN SUPPLY BINS');
      }
    }

    // 4. Update Supply Bin lid animations
    for (const bin of this.map.supplyBins) {
      if (bin.opened && bin.openProgress < 1) {
        bin.openProgress = Math.min(1, bin.openProgress + dt * 3.8);
      }
    }

    // 5. Update Caustic Nox Gas Traps
    let inGas = false;
    for (const trap of this.map.gasTraps) {
      if (trap.disarmed) continue;
      const dist = Math.hypot(trap.x - this.player.x, trap.z - this.player.z);
      const triggerDist = this.player.crouching ? 1.35 : 2.35;
      if (!trap.triggered && dist < triggerDist) {
        this._triggerGasTrap(trap);
      }
      if (trap.triggered && trap.activeTimer > 0) {
        trap.activeTimer -= dt;
        trap.inflate = Math.min(1, trap.inflate + dt * 5);
        if (dist < 4.2) {
          inGas = true;
          this.player.noxExposure = Math.min(1, this.player.noxExposure + dt * 0.55);
          this.player.health = Math.max(0, this.player.health - 7.5 * dt);
          if (this.player.health <= 0) {
            this.state = 'dead';
            if (document.pointerLockElement) document.exitPointerLock();
            this.audio.playJumpScare('caustic', true);
            this.jumpscare.trigger('caustic', 1.2, true, () => this._showDeathScreen('caustic'));
            return;
          }
        }
      }
    }
    if (!inGas) {
      this.player.noxExposure = Math.max(0, this.player.noxExposure - dt * 0.24);
    }

    // 6. Update Wattson Perimeter Electric Fences
    if (this.player.fenceShockCooldown > 0) this.player.fenceShockCooldown -= dt;
    for (const f of this.map.fences) {
      f.pulsePhase += dt * 7;
      if (!f.active) {
        f.disabledTimer -= dt;
        if (f.disabledTimer <= 0) {
          f.active = true;
          const d = Math.hypot(f.x - this.player.x, f.z - this.player.z);
          if (d < 14) {
            this.audio.playElectricZap(0);
          }
        }
      } else {
        // Fence spans Z across doorway at x = f.x
        const dx = Math.abs(this.player.x - f.x);
        const dz = Math.abs(this.player.z - f.z);
        if (dx < 0.42 && dz < 1.35 && this.player.fenceShockCooldown <= 0) {
          this.player.fenceShockCooldown = 1.8;
          this.player.shockFlash = 1.0;
          this.player.shake = 0.65;
          this.player.health = Math.max(5, this.player.health - 18);
          this.player.battery = Math.max(0, this.player.battery - 12);
          this.audio.playElectricZap(0);
          this._triggerMiniScare('wattson', 0.55);
          this._showToast('SHOCKED BY WATTSON FENCE! DISABLE NODE WITH [E]');
          this._alertNearestLegend(f.x, f.z, 9.0);
        }
      }
    }

    // 7. Active Sound Decoy
    if (this.activeDecoy) {
      this.activeDecoy.timer -= dt;
      this.activeDecoy.pingTimer -= dt;
      if (this.activeDecoy.pingTimer <= 0) {
        this.activeDecoy.pingTimer = 1.1;
        this.radarPings.push({ x: this.activeDecoy.x, z: this.activeDecoy.z, color: '#39d8ff', life: 1.0 });
      }
      if (this.activeDecoy.timer <= 0) this.activeDecoy = null;
    }

    // 7b. Combat cooldowns, Arc Star projectiles, Wingman tracers & EMP blasts
    if (this.player.wingmanCooldown > 0) this.player.wingmanCooldown = Math.max(0, this.player.wingmanCooldown - dt);
    if (this.player.wingmanRecoil > 0) this.player.wingmanRecoil = Math.max(0, this.player.wingmanRecoil - dt * 5.2);
    if (this.player.muzzleFlash > 0) this.player.muzzleFlash = Math.max(0, this.player.muzzleFlash - dt);
    if (this.player.arcCooldown > 0) this.player.arcCooldown = Math.max(0, this.player.arcCooldown - dt);
    if (this.player.strobeCooldown > 0) this.player.strobeCooldown = Math.max(0, this.player.strobeCooldown - dt);
    if (this.player.strobeFlash > 0) this.player.strobeFlash = Math.max(0, this.player.strobeFlash - dt * 1.9);
    if (this.player.shoveCooldown > 0) this.player.shoveCooldown = Math.max(0, this.player.shoveCooldown - dt);
    if (this.player.hitmarkerTimer > 0) this.player.hitmarkerTimer = Math.max(0, this.player.hitmarkerTimer - dt);

    for (let i = this.arcProjectiles.length - 1; i >= 0; i--) {
      const arc = this.arcProjectiles[i];
      if (!arc.stuck) {
        arc.spin += dt * 18;
        arc.flightTime += dt;
        arc.vy -= 5.2 * dt;
        const nx = arc.x + arc.vx * dt;
        const ny = arc.y + arc.vy * dt;
        const nz = arc.z + arc.vz * dt;

        // Check direct stick on alive Legends
        let hitLegend = null;
        for (const l of this.legends) {
          if (!l.alive) continue;
          if (Math.hypot(nx - l.x, nz - l.z) < 0.72 && ny >= 0.05 && ny <= 2.35) {
            hitLegend = l;
            break;
          }
        }

        if (hitLegend) {
          arc.stuck = true;
          arc.stuckLegend = hitLegend;
          arc.x = hitLegend.x;
          arc.y = Math.max(0.6, Math.min(1.9, ny));
          arc.z = hitLegend.z;
          arc.fuse = 0.75;
          hitLegend.applyStun(0.85, 'emp');
          this.audio.playArcStarStick();
          this._showToast(`ARC STAR STUCK TO ${LEGEND_QUOTES[hitLegend.type].name}!`);
        } else if (
          ny <= 0.08 ||
          ny >= WALL_HEIGHT - 0.1 ||
          this.map.isSolidAt(nx, nz, 0.14) ||
          arc.flightTime > 2.2
        ) {
          arc.stuck = true;
          arc.y = Math.max(0.08, Math.min(WALL_HEIGHT - 0.1, arc.y));
          arc.fuse = 0.75;
          this.audio.playArcStarStick();
        } else {
          arc.x = nx;
          arc.y = ny;
          arc.z = nz;
        }
      } else {
        if (arc.stuckLegend) {
          arc.x = arc.stuckLegend.x;
          arc.z = arc.stuckLegend.z;
        }
        arc.fuse -= dt;
        if (arc.fuse <= 0) {
          this._detonateArcStar(arc);
          this.arcProjectiles.splice(i, 1);
        }
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
    }

    for (let i = this.empBlasts.length - 1; i >= 0; i--) {
      const b = this.empBlasts[i];
      b.life -= dt;
      const frac = 1 - Math.max(0, b.life / b.maxLife);
      b.radius = 0.4 + frac * b.maxRadius;
      if (b.life <= 0) this.empBlasts.splice(i, 1);
    }

    // 8. Bloodhound Sonar Wave expansion
    if (this.sonar.active) {
      this.sonar.radius += dt * 19.0;
      this.sonar.alpha = Math.max(0, 1 - this.sonar.radius / 38.0);
      if (this.sonar.alpha <= 0.01) this.sonar.active = false;
    }

    // 9. Update Legend Stalkers & Scare Director
    let nearestLegendDist = 999;
    const aiCtx = {
      map: this.map,
      player: this.player,
      audio: this.audio,
      activeDecoy: this.activeDecoy,
      difficulty: this.difficulty,
      onRadarPing: (x, z, type) => {
        const col =
          type === 'caustic'
            ? '#9dff2a'
            : type === 'revenant'
            ? '#ff2a2a'
            : type === 'wattson'
            ? '#39d8ff'
            : '#ff6a1f';
        this.radarPings.push({ x, z, color: col, life: 1.15 });
      },
      onAttack: (legend) => this._handleLegendAttack(legend),
      onSonar: (ox, oz) => {
        this.sonar = { active: true, origin: [ox, 1.5, oz], radius: 0.5, alpha: 1.0 };
        this.audio.playSonarPulse();
        this._showRadio('bloodhound', 'BLOODHOUND // SONAR DETECTED', LEGEND_QUOTES.bloodhound.radio[0], 3.8);
      },
      onSilence: () => {
        this.player.silenceTimer = 2.4;
        this.player.shake = 0.4;
        this.audio.playSilenceHit();
        this._showToast('REVENANT SILENCE — FLASHLIGHT & HUD DISRUPTED!');
      },
      onSurge: () => {
        this.player.battery = Math.max(0, this.player.battery - 10);
        this.player.shockFlash = 0.85;
        this.player.flashFlickerTimer = 1.1;
        this.player.shake = Math.max(this.player.shake, 0.35);
        this.audio.playElectricZap(0);
        this._showToast('WATTSON ARC SURGE — BATTERY DRAINED (-10%)!');
      },
    };

    for (const legend of this.legends) {
      legend.update(dt, aiCtx);
      if (legend.alive) {
        const d = Math.hypot(legend.x - this.player.x, legend.z - this.player.z);
        if (d < nearestLegendDist) nearestLegendDist = d;
      }
    }

    this.scareDirector.update(dt, {
      map: this.map,
      player: this.player,
      audio: this.audio,
      onMiniScare: (type, dur) => this._triggerMiniScare(type, dur),
      onFlashFlicker: (dur) => {
        this.player.flashFlickerTimer = Math.max(this.player.flashFlickerTimer, dur);
      },
    });

    // 10. Dynamic Heartbeat based on proximity to closest Legend
    const threat = Math.max(0, Math.min(1, 1 - (nearestLegendDist - 2.5) / 14.0));
    const bpm = Math.round(70 + threat * 105);
    this.ui.bpm.textContent = `${bpm} BPM`;
    this.ui.bpm.classList.toggle('danger', threat > 0.45);

    if (threat > 0.18) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = 60 / bpm;
        this.audio.playHeartbeat(0.35 + threat * 0.65);
      }
    }

    // Periodic creepy Caustic intercom taunts (stops once Caustic is eliminated!)
    const causticAlive = this.legends.some((l) => l.type === 'caustic' && l.alive);
    if (causticAlive) {
      this.causticTauntTimer -= dt;
      if (this.causticTauntTimer <= 0 && this.radioTimer <= 0) {
        this.causticTauntTimer = 34 + Math.random() * 20;
        const q = LEGEND_QUOTES.caustic.radio[Math.floor(Math.random() * LEGEND_QUOTES.caustic.radio.length)];
        this._showRadio('caustic', 'CAUSTIC // INTERCOM', q, 4.2);
      }
    }

    // Fade timers & post-FX overlays
    this.player.shake = Math.max(0, this.player.shake - dt * 1.8);
    this.player.damageFlash = Math.max(0, this.player.damageFlash - dt * 1.6);
    this.player.shockFlash = Math.max(0, this.player.shockFlash - dt * 2.2);

    this.ui.fxGas.style.opacity = (this.player.noxExposure * 0.85).toFixed(2);
    this.ui.fxDamage.style.opacity = this.player.damageFlash.toFixed(2);
    this.ui.fxShock.style.opacity = this.player.shockFlash.toFixed(2);
    this.ui.fxSilence.style.opacity = this.player.silenceTimer > 0 ? (0.45 + Math.random() * 0.4).toFixed(2) : '0';
    if (this.ui.fxStrobe) {
      this.ui.fxStrobe.style.opacity = Math.min(0.9, this.player.strobeFlash * 1.35).toFixed(2);
    }
    if (this.ui.hitmarker) {
      const showHM = this.player.hitmarkerTimer > 0;
      this.ui.hitmarker.classList.toggle('active', showHM);
      this.ui.hitmarker.classList.toggle('kill', showHM && this.player.hitmarkerKill);
    }

    if (this.radioTimer > 0) {
      this.radioTimer -= dt;
      if (this.radioTimer <= 0) this.ui.radioBanner.classList.add('hidden');
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.ui.toast.classList.add('hidden');
    }

    // Update Radar pings
    for (let i = this.radarPings.length - 1; i >= 0; i--) {
      this.radarPings[i].life -= dt;
      if (this.radarPings[i].life <= 0) this.radarPings.splice(i, 1);
    }

    // Check interactable target
    this.currentInteract = this._findInteractable();
    if (this.currentInteract) {
      this.ui.interactText.textContent = this.currentInteract.label;
      this.ui.interactPrompt.classList.remove('hidden');
    } else {
      this.ui.interactPrompt.classList.add('hidden');
    }

    this._updateHUD();
    this._renderRadar();
  }

  _updateHUD() {
    const p = this.player;
    const totalCards = this.map.keycards.length;
    const totalHunters = this.legends.length;

    if (this.ui.levelBadge) {
      this.ui.levelBadge.textContent = `LVL ${this.level.number}/${LEVELS.length} // ${this.level.name}`;
    }
    this.ui.sector.textContent = getSectorName(p.x, p.z, this.levelIndex);
    this.ui.keycards.textContent = p.keycards;
    if (this.ui.keycardTotal) this.ui.keycardTotal.textContent = totalCards;

    if (this.map.powerPanel.activated) {
      this.ui.power.textContent = 'ONLINE';
      this.ui.power.className = 'status-on';
    } else {
      this.ui.power.textContent = 'OFFLINE';
      this.ui.power.className = 'status-off';
    }

    if (p.keycards >= totalCards && this.map.powerPanel.activated) {
      this.ui.exit.textContent = 'READY TO BREACH';
      this.ui.exit.className = 'status-on';
    } else {
      this.ui.exit.textContent = 'SEALED';
      this.ui.exit.className = 'status-off';
    }

    this.ui.barHealth.style.width = `${Math.round(p.health)}%`;
    this.ui.valHealth.textContent = Math.round(p.health);
    this.ui.barStamina.style.width = `${Math.round(p.stamina)}%`;
    this.ui.valStamina.textContent = Math.round(p.stamina);
    this.ui.barBattery.style.width = `${Math.round(p.battery)}%`;
    this.ui.valBattery.textContent = `${Math.round(p.battery)}%`;

    this.ui.countSyringe.textContent = p.syringes;
    this.ui.countDecoy.textContent = p.decoys;
    if (this.ui.countArc) this.ui.countArc.textContent = p.arcStars;
    if (this.ui.countAmmo) {
      this.ui.countAmmo.textContent = p.hasWingman ? `${p.wingmanAmmo}` : '--';
    }
    if (this.ui.slotWingman) {
      this.ui.slotWingman.classList.toggle('equipped', p.hasWingman && p.wingmanAmmo > 0);
      this.ui.slotWingman.classList.toggle('empty', !p.hasWingman || p.wingmanAmmo <= 0);
    }
    if (this.ui.slotStrobe) {
      this.ui.slotStrobe.classList.toggle('cooling', p.strobeCooldown > 0 || p.battery < 22);
    }
    if (this.ui.slotShove) {
      this.ui.slotShove.classList.toggle('cooling', p.shoveCooldown > 0 || p.stamina < 20);
    }
    if (this.ui.crosshair) {
      this.ui.crosshair.classList.toggle('armed', p.hasWingman && p.wingmanAmmo > 0);
    }
    if (this.ui.huntersCount) {
      const alive = this.legends.filter((l) => l.alive).length;
      this.ui.huntersCount.textContent = `${alive} / ${totalHunters}`;
      this.ui.huntersCount.className = alive === 0 ? 'status-on' : 'status-off';
    }
  }

  _renderRadar() {
    const ctx = this.radarCtx;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = w / 2 - 4;

    ctx.clearRect(0, 0, w, h);

    // Concentric sensor rings
    ctx.strokeStyle = 'rgba(157, 255, 42, 0.2)';
    ctx.lineWidth = 1;
    for (const frac of [0.33, 0.66, 1.0]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * frac, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Flashlight cone wedge facing UP
    ctx.fillStyle = this.player.flashlightOn
      ? 'rgba(157, 255, 42, 0.14)'
      : 'rgba(157, 255, 42, 0.04)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45);
    ctx.closePath();
    ctx.fill();

    // Rotate pings into player-facing frame
    const fx = Math.sin(this.player.yaw);
    const fz = -Math.cos(this.player.yaw);
    const rx = Math.cos(this.player.yaw);
    const rz = Math.sin(this.player.yaw);

    for (const ping of this.radarPings) {
      const dx = ping.x - this.player.x;
      const dz = ping.z - this.player.z;
      const localForward = dx * fx + dz * fz;
      const localRight = dx * rx + dz * rz;
      const scale = r / 22.0;
      let px = cx + localRight * scale;
      let py = cy - localForward * scale;

      // Clamp to edge of radar
      const distFromCenter = Math.hypot(px - cx, py - cy);
      if (distFromCenter > r - 4) {
        px = cx + ((px - cx) / distFromCenter) * (r - 4);
        py = cy + ((py - cy) / distFromCenter) * (r - 4);
      }

      const alpha = Math.min(1, ping.life);
      ctx.strokeStyle = ping.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 3 + (1 - alpha) * 14, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = ping.color;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Center player dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  _render3D() {
    const p = this.player;
    const bobY = p.moving ? Math.sin(p.bobPhase) * 0.055 : Math.sin(this.time * 1.8) * 0.01;
    const shakeX = (Math.random() - 0.5) * p.shake * 0.16;
    const shakeY = (Math.random() - 0.5) * p.shake * 0.16;

    const camPos = [p.x + shakeX, p.y + bobY + shakeY, p.z];
    const lookX = Math.sin(p.yaw) * Math.cos(p.pitch);
    const lookY = Math.sin(p.pitch);
    const lookZ = -Math.cos(p.yaw) * Math.cos(p.pitch);
    const camTarget = [camPos[0] + lookX, camPos[1] + lookY, camPos[2] + lookZ];

    // Flashlight intensity with battery dimming, Silence blackout, & creepy flicker
    let flashInt = 0;
    if (p.flashlightOn && p.silenceTimer <= 0 && p.battery > 0) {
      flashInt = this.difficulty === 'nightmare' ? 1.05 : 1.25;
      if (p.battery < 22) {
        flashInt *= 0.45 + 0.55 * (p.battery / 22);
        if (Math.sin(this.time * 29) > 0.75) flashInt *= 0.25;
      }
      if (p.flashFlickerTimer > 0) {
        flashInt *= Math.sin(this.time * 65) > 0.1 ? 0.08 : 0.95;
      }
    }

    // Collect dynamic point lights across the lab
    const lights = [];

    // Flickering red emergency lights
    for (const el of this.map.emergencyLights) {
      const pulse = 0.45 + 0.55 * Math.sin(this.time * 3.2 + el.phase);
      lights.push({
        pos: [el.x, WALL_HEIGHT - 0.25, el.z],
        color: [0.95 * pulse, 0.1 * pulse, 0.06 * pulse],
        radius: 8.5,
      });
    }

    // Exit Airlock beacon
    const exitReady = p.keycards >= this.map.keycards.length && this.map.powerPanel.activated;
    lights.push({
      pos: [this.map.exitDoor.x, 2.5, this.map.exitDoor.z - 0.5],
      color: exitReady ? [0.4, 1.0, 0.18] : [0.95, 0.18, 0.12],
      radius: 7.5,
    });

    // Aux Power Panel light
    lights.push({
      pos: [this.map.powerPanel.x, 1.8, this.map.powerPanel.z + 0.5],
      color: this.map.powerPanel.activated ? [0.4, 1.0, 0.2] : [1.0, 0.55, 0.1],
      radius: 6.0,
    });

    // Uncollected Keycards emit bright cyan-green glow
    for (const k of this.map.keycards) {
      if (!k.collected) {
        lights.push({
          pos: [k.x, 1.2, k.z],
          color: [0.25, 0.95, 0.75],
          radius: 5.5,
        });
      }
    }

    // Active Wattson Fences emit crackling blue light
    for (const f of this.map.fences) {
      if (f.active) {
        const arc = 0.75 + 0.25 * Math.sin(f.pulsePhase * 3);
        lights.push({
          pos: [f.x, 1.3, f.z],
          color: [0.18 * arc, 0.72 * arc, 1.0 * arc],
          radius: 6.5,
        });
      }
    }

    // Triggered Caustic Nox gas clouds emit eerie lime glow
    for (const t of this.map.gasTraps) {
      if (t.triggered && t.activeTimer > 0) {
        lights.push({
          pos: [t.x, 0.9, t.z],
          color: [0.45, 0.9, 0.12],
          radius: 6.0,
        });
      }
    }

    // Stalkers emit subtle terrifying eye/accent glow (only while alive!)
    for (const l of this.legends) {
      if (!l.alive) continue;
      const col =
        l.empStunTimer > 0
          ? [0.25, 0.85, 1.0]
          : l.type === 'caustic'
          ? [0.45, 0.85, 0.1]
          : l.type === 'wattson'
          ? [0.22, 0.88, 1.0]
          : l.type === 'revenant'
          ? [0.95, 0.12, 0.08]
          : [1.0, 0.2, 0.08];
      lights.push({
        pos: [l.x, 1.9, l.z],
        color: col,
        radius: l.empStunTimer > 0 ? 5.2 : l.state === 'chase' ? 4.8 : 2.6,
      });
    }

    // Wingman muzzle flash & UV Strobe combat point lights
    if (p.muzzleFlash > 0) {
      const mf = p.muzzleFlash / 0.14;
      lights.push({
        pos: [camPos[0] + lookX * 0.7, camPos[1] + lookY * 0.7, camPos[2] + lookZ * 0.7],
        color: [1.6 * mf, 1.05 * mf, 0.35 * mf],
        radius: 11.0,
      });
    }
    if (p.strobeFlash > 0) {
      const sf = Math.min(1, p.strobeFlash * 2.0);
      lights.push({
        pos: [camPos[0] + lookX * 1.4, camPos[1] + lookY * 1.0, camPos[2] + lookZ * 1.4],
        color: [1.6 * sf, 1.75 * sf, 2.0 * sf],
        radius: 14.0,
      });
    }

    // Arc Star projectile & EMP detonation cyan lights
    for (const arc of this.arcProjectiles) {
      const pulse = arc.stuck ? (Math.sin(this.time * 38) > 0 ? 1.5 : 0.5) : 1.0;
      lights.push({
        pos: [arc.x, arc.y, arc.z],
        color: [0.2 * pulse, 0.85 * pulse, 1.4 * pulse],
        radius: arc.stuck ? 5.5 : 4.0,
      });
    }
    for (const blast of this.empBlasts) {
      const a = Math.max(0, blast.life / blast.maxLife);
      lights.push({
        pos: [blast.x, blast.y, blast.z],
        color: [0.35 * a, 1.3 * a, 2.0 * a],
        radius: 10.5,
      });
    }

    // Active Sound Decoy light
    if (this.activeDecoy) {
      const blink = Math.sin(this.time * 18) > 0 ? 1.0 : 0.2;
      lights.push({
        pos: [this.activeDecoy.x, 0.4, this.activeDecoy.z],
        color: [0.2 * blink, 0.85 * blink, 1.0 * blink],
        radius: 5.0,
      });
    }

    this.engine.beginFrame({
      camPos,
      camTarget,
      flashPos: camPos,
      flashDir: [lookX, lookY, lookZ],
      flashIntensity: flashInt,
      flashInnerAngle: 0.22,
      flashOuterAngle: this.difficulty === 'nightmare' ? 0.44 : 0.52,
      flashRange: this.difficulty === 'nightmare' ? 18.5 : 22.0,
      fogColor: this.level.fogColor,
      ambientColor: this.level.ambientColor,
      fogDensity: this.level.fogDensity * (this.difficulty === 'nightmare' ? 1.2 : 1.0),
      noxLevel: p.noxExposure,
      time: this.time,
      scanOrigin: this.sonar.origin,
      scanRadius: this.sonar.radius,
      scanAlpha: this.sonar.active ? this.sonar.alpha : 0,
      lights,
    });

    // 1. Floor & Ceiling
    const worldW = MAP_COLS * CELL_SIZE;
    const worldH = MAP_ROWS * CELL_SIZE;
    const floorMat = mat4TRS(worldW * 0.5, 0, worldH * 0.5, 0, 0, 0, worldW, 1, worldH);
    this.engine.drawMesh(this.engine.meshes.floorPlane, this.textures.floor, floorMat, { specPower: 42 });

    const ceilMat = mat4TRS(worldW * 0.5, WALL_HEIGHT, worldH * 0.5, Math.PI, 0, 0, worldW, 1, worldH);
    this.engine.drawMesh(this.engine.meshes.floorPlane, this.textures.ceiling, ceilMat, { specPower: 14 });

    // 2. Batched Static Lab Walls & Crates
    this.engine.drawStaticBatches(this.textures);

    // 3. Exit Airlock Blast Door
    const ex = this.map.exitDoor;
    const exitMat = mat4TRS(ex.cellX, WALL_HEIGHT * 0.5, ex.cellZ, 0, 0, 0, CELL_SIZE, WALL_HEIGHT, CELL_SIZE);
    this.engine.drawMesh(this.engine.meshes.box, this.textures.door_exit, exitMat, {
      emissive: exitReady ? [0.06, 0.16, 0.03] : [0.08, 0.02, 0.02],
    });

    // 4. Auxiliary Power Breaker Console
    const pp = this.map.powerPanel;
    const ppMat = mat4TRS(pp.x, 1.35, pp.z, 0, 0, 0, 1.1, 1.5, 0.4);
    this.engine.drawMesh(this.engine.meshes.box, this.textures.panel_power, ppMat, {
      emissive: pp.activated ? [0.08, 0.25, 0.04] : [0.22, 0.08, 0.02],
    });

    // 5. Apex Supply Bins (base + animated hinged lid)
    for (const bin of this.map.supplyBins) {
      const baseM = mat4TRS(bin.x, 0.42, bin.z, 0, bin.yaw, 0, 1.45, 0.84, 0.85);
      this.engine.drawMesh(this.engine.meshes.box, this.textures.supply_bin, baseM);

      const lidAngle = -bin.openProgress * 1.35;
      const lidOffsetZ = -bin.openProgress * 0.35;
      const lidOffsetY = 0.9 + bin.openProgress * 0.28;
      const c = Math.cos(bin.yaw), s = Math.sin(bin.yaw);
      const lx = bin.x + lidOffsetZ * s;
      const lz = bin.z + lidOffsetZ * c;
      const lidM = mat4TRS(lx, lidOffsetY, lz, lidAngle, bin.yaw, 0, 1.48, 0.22, 0.88);
      this.engine.drawMesh(this.engine.meshes.box, this.textures.supply_bin, lidM, {
        tint: [1.1, 0.95, 0.95],
      });
    }

    // 6. Floating Security Keycards + Pedestals
    for (const k of this.map.keycards) {
      const pedM = mat4TRS(k.x, 0.45, k.z, 0, 0, 0, 0.55, 0.9, 0.55);
      this.engine.drawMesh(this.engine.meshes.cylinder, this.textures.crate, pedM);
      if (!k.collected) {
        const hover = 1.15 + Math.sin(this.time * 3.5 + k.id) * 0.1;
        const cardM = mat4TRS(k.x, hover, k.z, 0.15, this.time * 2.2 + k.id, 0, 0.36, 0.24, 0.05);
        this.engine.drawMesh(this.engine.meshes.box, this.textures.white, cardM, {
          tint: [0.3, 1.0, 0.85],
          emissive: [0.2, 0.95, 0.75],
        });
      }
    }

    // 7. Caustic Nox Gas Traps & Billowing Gas Clouds
    for (const t of this.map.gasTraps) {
      const h = t.disarmed ? 0.14 : 0.45 + t.inflate * 0.52;
      const r = t.disarmed ? 0.52 : 0.55 + t.inflate * 0.18;
      const trapM = mat4TRS(t.x, h * 0.5, t.z, 0, 0, 0, r, h, r);
      this.engine.drawMesh(this.engine.meshes.cylinder, this.textures.nox_trap, trapM, {
        emissive: t.disarmed ? [0, 0, 0] : [0.18, 0.42, 0.04],
      });

      if (t.triggered && t.activeTimer > 0) {
        const fade = Math.min(1, t.activeTimer / 2.0);
        for (let i = 0; i < 3; i++) {
          const ang = this.time * 1.4 + i * 2.1;
          const rad = 0.65 + Math.sin(this.time * 2 + i) * 0.35;
          const cx = t.x + Math.cos(ang) * rad;
          const cz = t.z + Math.sin(ang) * rad;
          const cloudM = mat4TRS(cx, 1.0 + i * 0.35, cz, 0, ang, 0, 2.6, 1.8, 2.6);
          this.engine.drawMesh(this.engine.meshes.cylinder, this.textures.white, cloudM, {
            tint: [0.42, 0.88, 0.12],
            emissive: [0.18, 0.45, 0.05],
            alpha: 0.24 * fade,
            noDepthWrite: true,
          });
        }
      }
    }

    // 8. Wattson Electric Fence Pylons & Crackling Beams
    for (const f of this.map.fences) {
      // Two pylon posts framing the doorway along Z
      for (const side of [-1.2, 1.2]) {
        const postM = mat4TRS(f.x, 0.95, f.z + side, 0, 0, 0, 0.2, 1.9, 0.2);
        this.engine.drawMesh(this.engine.meshes.cylinder, this.textures.white, postM, {
          tint: [0.22, 0.3, 0.38],
          emissive: f.active ? [0.1, 0.55, 0.85] : [0.05, 0.05, 0.08],
        });
      }
      if (f.active) {
        for (const by of [0.55, 1.1, 1.65]) {
          const jitter = Math.sin(f.pulsePhase * 4 + by * 5) * 0.04;
          const beamM = mat4TRS(f.x + jitter, by, f.z, 0, 0, 0, 0.06, 0.07, 2.35);
          this.engine.drawMesh(this.engine.meshes.box, this.textures.white, beamM, {
            tint: [0.5, 0.95, 1.0],
            emissive: [0.35, 1.1, 1.5],
            alpha: 0.85,
            noDepthWrite: true,
          });
        }
      }
    }

    // 9. Active Sound Decoy Beacon
    if (this.activeDecoy) {
      const dm = mat4TRS(this.activeDecoy.x, 0.16, this.activeDecoy.z, 0, this.time * 4, 0, 0.28, 0.28, 0.28);
      this.engine.drawMesh(this.engine.meshes.cylinder, this.textures.white, dm, {
        tint: [0.3, 0.9, 1.0],
        emissive: [0.3, 1.0, 1.2],
      });
    }

    // 10. 3D Articulated Apex Legends Stalkers (Caustic, Revenant, Bloodhound)
    for (const l of this.legends) {
      this.engine.drawLegendModel(this.textures, l.type, l.x, 0, l.z, l.yaw, l.walkPhase, {
        hunting: l.huntingBoost > 0,
        deathProgress: l.deathProgress,
        hitFlash: l.hitFlash,
        empStun: l.empStunTimer,
        blind: l.blindTimer,
      });
    }

    // 11. Hallway Apparition (Scare Director phantom)
    const app = this.scareDirector.apparition;
    if (app) {
      const flickerAlpha = Math.sin(this.time * 45) > -0.3 ? 0.88 : 0.25;
      this.engine.drawLegendModel(this.textures, app.type, app.x, 0, app.z, app.yaw, this.time * 4, {
        alpha: flickerAlpha,
      });
    }

    // 12. Wingman Bullet Tracers & Impact Sparks
    for (const tr of this.tracers) {
      const a = Math.max(0, tr.life / tr.maxLife);
      const dx = tr.x2 - tr.x1;
      const dy = tr.y2 - tr.y1;
      const dz = tr.z2 - tr.z1;
      const len = Math.hypot(dx, dy, dz);
      if (len > 0.05) {
        const yaw = Math.atan2(dx, dz);
        const pitch = -Math.asin(Math.max(-1, Math.min(1, dy / len)));
        const midM = mat4TRS(
          (tr.x1 + tr.x2) * 0.5,
          (tr.y1 + tr.y2) * 0.5,
          (tr.z1 + tr.z2) * 0.5,
          pitch,
          yaw,
          0,
          0.028,
          0.028,
          len
        );
        this.engine.drawMesh(this.engine.meshes.box, this.textures.white, midM, {
          tint: tr.color,
          emissive: [tr.color[0] * 1.8, tr.color[1] * 1.5, tr.color[2] * 1.2],
          alpha: a * 0.9,
          noDepthWrite: true,
        });
      }
      const sparkM = mat4TRS(tr.x2, tr.y2, tr.z2, this.time * 9, this.time * 11, 0, 0.22 * a, 0.22 * a, 0.22 * a);
      this.engine.drawMesh(this.engine.meshes.box, this.textures.white, sparkM, {
        tint: tr.color,
        emissive: [tr.color[0] * 2.0, tr.color[1] * 1.6, tr.color[2] * 1.2],
        alpha: a,
        noDepthWrite: true,
      });
    }

    // 13. Arc Star Shurikens & EMP Blast Waves
    for (const arc of this.arcProjectiles) {
      const starA = mat4TRS(arc.x, arc.y, arc.z, 0, arc.spin, 0, 0.34, 0.05, 0.08);
      const starB = mat4TRS(arc.x, arc.y, arc.z, 0, arc.spin + Math.PI * 0.5, 0, 0.34, 0.05, 0.08);
      const opts = { tint: [0.55, 0.95, 1.0], emissive: [0.35, 1.2, 2.0] };
      this.engine.drawMesh(this.engine.meshes.box, this.textures.white, starA, opts);
      this.engine.drawMesh(this.engine.meshes.box, this.textures.white, starB, opts);
    }

    for (const blast of this.empBlasts) {
      const a = Math.max(0, blast.life / blast.maxLife);
      const bm = mat4TRS(blast.x, blast.y, blast.z, 0, this.time * 6, 0, blast.radius * 2, blast.radius * 1.2, blast.radius * 2);
      this.engine.drawMesh(this.engine.meshes.cylinder, this.textures.white, bm, {
        tint: [0.4, 0.92, 1.0],
        emissive: [0.3, 1.1, 1.9],
        alpha: a * 0.35,
        noDepthWrite: true,
      });
    }

    // 14. First-Person 3D Wingman Viewmodel (when acquired)
    if (p.hasWingman && this.state !== 'title') {
      const swayX = p.moving ? Math.cos(p.bobPhase * 0.5) * 0.014 : Math.sin(this.time * 1.4) * 0.004;
      const swayY = p.moving ? Math.abs(Math.sin(p.bobPhase * 0.5)) * -0.014 : Math.cos(this.time * 1.8) * 0.004;
      this.engine.drawWingmanViewmodel(this.textures, camPos, p.yaw, p.pitch, {
        recoil: p.wingmanRecoil,
        muzzleFlash: p.muzzleFlash / 0.14,
        swayX,
        swayY,
        ammo: p.wingmanAmmo,
      });
    }
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    this._update(dt);
    this._render3D();

    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    window.__noxGame = new ExperimentNoxGame();
  } catch (err) {
    console.error(err);
    const titleCard = document.querySelector('.title-card');
    if (titleCard) {
      const warn = document.createElement('p');
      warn.style.color = '#ff5544';
      warn.style.marginTop = '12px';
      warn.style.fontWeight = '700';
      warn.textContent = `Unable to initialize WebGL2: ${err.message}`;
      titleCard.appendChild(warn);
    }
  }
});
