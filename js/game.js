// EXPERIMENT: NOX — Main Game Loop, Player Controller, Interactions, Traps & HUD

import { HorrorEngine, mat4TRS } from './engine.js';
import { createGameTextures } from './textures.js';
import {
  CELL_SIZE,
  MAP_COLS,
  MAP_ROWS,
  WALL_HEIGHT,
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
      keycards: document.getElementById('keycard-count'),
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
      stanceText: document.getElementById('stance-text'),
      fxGas: document.getElementById('fx-gas'),
      fxDamage: document.getElementById('fx-damage'),
      fxShock: document.getElementById('fx-shock'),
      fxSilence: document.getElementById('fx-silence'),
      deathKiller: document.getElementById('death-killer'),
      deathQuote: document.getElementById('death-quote'),
      deathStats: document.getElementById('death-stats'),
      winStats: document.getElementById('win-stats'),
    };

    this.state = 'title'; // title | playing | paused | dead | win
    this.difficulty = 'standard';
    this.keys = {};
    this.pointerLocked = false;
    this.mouseDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    this.time = 0;
    this.lastFrame = performance.now();

    // Initialize a preview map so background renders cleanly even on title screen
    this._setupNewRun('standard', true);
    this._bindEvents();
    this._loop(performance.now());
  }

  _setupNewRun(difficulty = this.difficulty, previewOnly = false) {
    this.difficulty = difficulty;
    this.map = new FacilityMap();
    this.map.buildGeometry(this.engine);

    this.player = {
      x: this.map.playerSpawn.x,
      z: this.map.playerSpawn.z,
      y: 1.68,
      yaw: 0, // facing North into Humbert Labs
      pitch: 0,
      health: 100,
      stamina: 100,
      battery: 100,
      flashlightOn: true,
      crouching: false,
      sprinting: false,
      moving: false,
      syringes: difficulty === 'nightmare' ? 1 : 2,
      decoys: 2,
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

    // Spawn the 3 main patrolling Legend stalkers across distinct wings
    const causticPos = cellToWorld(3, 5);     // NW Nox Wing
    const revenantPos = cellToWorld(19, 5);   // NE Simulacrum Storage
    const bloodhoundPos = cellToWorld(11, 8); // Central Hub

    this.legends = [
      new LegendStalker('caustic', causticPos.x, causticPos.z, difficulty),
      new LegendStalker('revenant', revenantPos.x, revenantPos.z, difficulty),
      new LegendStalker('bloodhound', bloodhoundPos.x, bloodhoundPos.z, difficulty),
    ];

    this.scareDirector = new ScareDirector(difficulty);
    this.radarPings = [];
    this.activeDecoy = null;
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
    };

    if (!previewOnly) {
      this._showRadio('caustic', 'CAUSTIC // INTERCOM', LEGEND_QUOTES.caustic.radio[0], 5.5);
    }
    this._updateHUD();
  }

  _bindEvents() {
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
      if (this.state === 'playing' && !this.pointerLocked) {
        this.mouseDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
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

  startGame() {
    this.audio.init();
    this._setupNewRun(this.difficulty, false);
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
      l.alertTo(dx, dz, 6.5);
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
    for (const k of this.map.keycards) {
      if (!k.collected) {
        consider(k.x, k.z, 2.5, `TAKE KEYCARD [${k.code}]`, () => {
          k.collected = true;
          this.player.keycards++;
          this.audio.playPickup(true);
          this._showToast(`KEYCARD ${k.code} ACQUIRED (${this.player.keycards}/4)`);
          // Collecting a keycard heightens tension & alerts nearest hunter!
          this._alertNearestLegend(px, pz, 9.0);
          if (this.player.keycards === 2) {
            this._showRadio('revenant', 'REVENANT // INTERCOM', LEGEND_QUOTES.revenant.radio[0], 4.5);
          } else if (this.player.keycards === 4) {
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
    const ready = this.player.keycards >= 4 && this.map.powerPanel.activated;
    const exitLabel = ready
      ? 'BREACH EXIT AIRLOCK & ESCAPE'
      : `AIRLOCK LOCKED (${this.player.keycards}/4 KEYCARDS${this.map.powerPanel.activated ? '' : ' + AUX POWER'})`;
    consider(ex.x, ex.z, 3.0, exitLabel, () => {
      if (ready) {
        this._winGame();
      } else {
        this.audio.playFlashlightClick(false);
        this._showToast('NEED ALL 4 KEYCARDS & AUXILIARY POWER');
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

    if (bin.contents === 'battery') {
      this.player.battery = Math.min(100, this.player.battery + 45);
      this.audio.playPickup(false);
      this._showToast('FOUND FLASHLIGHT CELL (+45% BATTERY)');
    } else if (bin.contents === 'syringe') {
      this.player.syringes++;
      this.audio.playPickup(false);
      this._showToast('FOUND MED SYRINGE (+1)');
    } else if (bin.contents === 'decoy') {
      this.player.decoys++;
      this.audio.playPickup(false);
      this._showToast('FOUND SOUND DECOY (+1)');
    } else if (bin.contents === 'scare_revenant') {
      // Supply Bin Revenant Ambush Jump Scare!
      this.player.shake = 0.55;
      this.player.flashFlickerTimer = 0.9;
      this.player.battery = Math.min(100, this.player.battery + 20);
      this._triggerMiniScare('revenant', 0.72);
      this._showRadio('revenant', 'REVENANT // AMBUSH', LEGEND_QUOTES.revenant.radio[1], 3.5);
      this._alertNearestLegend(bin.x, bin.z, 7.0);
    } else if (bin.contents === 'scare_caustic') {
      // Rigged Caustic Nox Bin!
      this.player.noxExposure = Math.min(1, this.player.noxExposure + 0.85);
      this.player.health = Math.max(10, this.player.health - 12);
      this.player.shake = 0.5;
      this.audio.playGasHiss(0, 0);
      this._triggerMiniScare('caustic', 0.68);
      this._showToast('RIGGED NOX BIN! COUGHING...');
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
    this.ui.winStats.innerHTML = this._renderStatsHTML();
    this.ui.win.classList.remove('hidden');
  }

  _renderStatsHTML() {
    const mins = Math.floor(this.stats.elapsed / 60);
    const secs = Math.floor(this.stats.elapsed % 60).toString().padStart(2, '0');
    return `
      <div class="stat-item"><div class="stat-label">TIME IN LABS</div><div class="stat-val">${mins}:${secs}</div></div>
      <div class="stat-item"><div class="stat-label">KEYCARDS</div><div class="stat-val">${this.player.keycards} / 4</div></div>
      <div class="stat-item"><div class="stat-label">SCARES SURVIVED</div><div class="stat-val">${this.stats.scaresSurvived}</div></div>
      <div class="stat-item"><div class="stat-label">BINS LOOTED</div><div class="stat-val">${this.stats.binsOpened}</div></div>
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
        const col = type === 'caustic' ? '#9dff2a' : type === 'revenant' ? '#ff2a2a' : '#ff6a1f';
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
    };

    for (const legend of this.legends) {
      legend.update(dt, aiCtx);
      const d = Math.hypot(legend.x - this.player.x, legend.z - this.player.z);
      if (d < nearestLegendDist) nearestLegendDist = d;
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

    // Periodic creepy Caustic intercom taunts
    this.causticTauntTimer -= dt;
    if (this.causticTauntTimer <= 0 && this.radioTimer <= 0) {
      this.causticTauntTimer = 34 + Math.random() * 20;
      const q = LEGEND_QUOTES.caustic.radio[Math.floor(Math.random() * LEGEND_QUOTES.caustic.radio.length)];
      this._showRadio('caustic', 'CAUSTIC // INTERCOM', q, 4.2);
    }

    // Fade timers & post-FX overlays
    this.player.shake = Math.max(0, this.player.shake - dt * 1.8);
    this.player.damageFlash = Math.max(0, this.player.damageFlash - dt * 1.6);
    this.player.shockFlash = Math.max(0, this.player.shockFlash - dt * 2.2);

    this.ui.fxGas.style.opacity = (this.player.noxExposure * 0.85).toFixed(2);
    this.ui.fxDamage.style.opacity = this.player.damageFlash.toFixed(2);
    this.ui.fxShock.style.opacity = this.player.shockFlash.toFixed(2);
    this.ui.fxSilence.style.opacity = this.player.silenceTimer > 0 ? (0.45 + Math.random() * 0.4).toFixed(2) : '0';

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
    this.ui.sector.textContent = getSectorName(p.x, p.z);
    this.ui.keycards.textContent = p.keycards;

    if (this.map.powerPanel.activated) {
      this.ui.power.textContent = 'ONLINE';
      this.ui.power.className = 'status-on';
    } else {
      this.ui.power.textContent = 'OFFLINE';
      this.ui.power.className = 'status-off';
    }

    if (p.keycards >= 4 && this.map.powerPanel.activated) {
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
    const exitReady = p.keycards >= 4 && this.map.powerPanel.activated;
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

    // Stalkers emit subtle terrifying eye/accent glow
    for (const l of this.legends) {
      const col =
        l.type === 'caustic'
          ? [0.45, 0.85, 0.1]
          : l.type === 'revenant'
          ? [0.95, 0.12, 0.08]
          : [1.0, 0.2, 0.08];
      lights.push({
        pos: [l.x, 1.9, l.z],
        color: col,
        radius: l.state === 'chase' ? 4.8 : 2.6,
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
      fogDensity: this.difficulty === 'nightmare' ? 0.09 : 0.072,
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
  window.__noxGame = new ExperimentNoxGame();
});
