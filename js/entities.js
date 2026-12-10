// Apex Legends Stalker AI (Caustic, Revenant, Bloodhound) + Dynamic Scare Director

import { CELL_SIZE, MAP_COLS, MAP_ROWS, cellToWorld, worldToCell } from './map.js';

// Fast grid BFS next-step pathfinder so Legends smoothly navigate hallways
function computeNextWaypoint(map, fromX, fromZ, toX, toZ) {
  const start = worldToCell(fromX, fromZ);
  const goal = worldToCell(toX, toZ);
  if (start.col === goal.col && start.row === goal.row) {
    return { x: toX, z: toZ };
  }

  const visited = new Uint8Array(MAP_ROWS * MAP_COLS);
  const parent = new Int16Array(MAP_ROWS * MAP_COLS).fill(-1);
  const queue = [];

  const startIdx = start.row * MAP_COLS + start.col;
  const goalIdx = goal.row * MAP_COLS + goal.col;
  visited[startIdx] = 1;
  queue.push(startIdx);

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
  ];

  let found = false;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === goalIdx) {
      found = true;
      break;
    }
    const r = Math.floor(cur / MAP_COLS);
    const c = cur % MAP_COLS;
    for (const [dc, dr] of dirs) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= MAP_COLS || nr < 0 || nr >= MAP_ROWS) continue;
      if (map.isWallCell(nc, nr)) continue;
      const nIdx = nr * MAP_COLS + nc;
      if (visited[nIdx]) continue;
      visited[nIdx] = 1;
      parent[nIdx] = cur;
      queue.push(nIdx);
    }
  }

  if (!found) return { x: toX, z: toZ };

  // Backtrack to the first step after start
  let step = goalIdx;
  while (parent[step] !== -1 && parent[step] !== startIdx) {
    step = parent[step];
  }
  const sr = Math.floor(step / MAP_COLS);
  const sc = step % MAP_COLS;
  return cellToWorld(sc, sr);
}

export const LEGEND_QUOTES = {
  caustic: {
    name: 'CAUSTIC',
    death: '"I observe the field from a plateau you cannot even comprehend."',
    eliminated: '"Impossible... the test subject... inverted the hypothesis..."',
    radio: [
      '"Marvelous... another willing test subject enters the chamber."',
      '"Breathe it in. Science demands a repeatable outcome."',
      '"I feel most alive when rapidly approaching my death... and yours."',
      '"The rabbits cry as the wolves close in. Fascinating."',
    ],
  },
  revenant: {
    name: 'REVENANT',
    death: '"Shut it, skinbag. You were already dead the moment you walked in."',
    eliminated: '"Ghhk—! You think... killing this shell... stops me...?"',
    radio: [
      '"Scream. Make sure everyone can hear you."',
      '"I’m right behind you, skinbag..."',
      '"You think a little flashlight is going to save you?"',
    ],
  },
  bloodhound: {
    name: 'BLOODHOUND',
    death: '"The hunt concludes. The Allfather claims another."',
    eliminated: '"The prey... becomes the hunter... Allfather, guide me..."',
    radio: [
      '"ALLFATHER, GIVE ME SIGHT!"',
      '"I bathe in the bloth. You cannot hide in the dark."',
      '"Your tracks betray you, prey."',
    ],
  },
  wattson: {
    name: 'WATTSON',
    death: '"Currents never lie. Your circuit is closed."',
    eliminated: '"Circuit... broken..."',
    radio: [
      '"*Bzzt*—Perimeter security... compromised. Watch the fences..."',
      '"High voltage surge detected in the corridor..."',
    ],
  },
};

export class LegendStalker {
  constructor(type, spawnX, spawnZ, difficulty = 'standard', levelSpeedMult = 1.0) {
    this.type = type;
    this.x = spawnX;
    this.z = spawnZ;
    this.yaw = 0;
    this.walkPhase = Math.random() * 10;
    this.stepTimer = 0;
    this.pathTimer = 0;
    this.nextStep = { x: spawnX, z: spawnZ };

    const mult = (difficulty === 'nightmare' ? 1.18 : 1.0) * levelSpeedMult;
    if (type === 'caustic') {
      this.patrolSpeed = 2.4 * mult;
      this.chaseSpeed = 3.7 * mult;
      this.sightRange = 13.5 * mult;
      this.stepInterval = 0.62;
      this.attackDamage = 48;
    } else if (type === 'revenant') {
      this.patrolSpeed = 2.95 * mult;
      this.chaseSpeed = 4.6 * mult;
      this.sightRange = 15.0 * mult;
      this.stepInterval = 0.34;
      this.attackDamage = 42;
    } else if (type === 'wattson') {
      this.patrolSpeed = 2.85 * mult;
      this.chaseSpeed = 4.35 * mult;
      this.sightRange = 14.0 * mult;
      this.stepInterval = 0.42;
      this.attackDamage = 38;
    } else {
      // bloodhound
      this.patrolSpeed = 2.75 * mult;
      this.chaseSpeed = 4.4 * mult;
      this.sightRange = 14.5 * mult;
      this.stepInterval = 0.44;
      this.attackDamage = 45;
    }

    this.state = 'patrol'; // patrol | investigate | chase | dead
    this.targetX = spawnX;
    this.targetZ = spawnZ;
    this.needsInitialPatrol = true;
    this.alertTimer = 0;
    this.attackCooldown = 0;
    this.abilityCooldown = type === 'bloodhound' ? 16 : 12;
    this.huntingBoost = 0;
    this.stunTimer = 0;
    this.stuckTimer = 0;
    this.stuckCount = 0;
    this.lastCheckX = spawnX;
    this.lastCheckZ = spawnZ;

    // Combat health & status (dies in 2 Wingman shots)
    this.maxHp = 2;
    this.hp = 2;
    this.alive = true;
    this.deathProgress = 0;
    this.hitFlash = 0;
    this.empStunTimer = 0;
    this.blindTimer = 0;
  }

  alertTo(x, z, duration = 7.0) {
    if (!this.alive) return;
    if (this.state !== 'chase') {
      this.state = 'investigate';
    }
    this.targetX = x;
    this.targetZ = z;
    this.alertTimer = Math.max(this.alertTimer, duration);
  }

  applyStun(duration, kind = 'generic', knockX = 0, knockZ = 0, map = null) {
    if (!this.alive) return;
    this.stunTimer = Math.max(this.stunTimer, duration);
    if (kind === 'emp') this.empStunTimer = Math.max(this.empStunTimer, duration);
    if (kind === 'blind') this.blindTimer = Math.max(this.blindTimer, duration);
    if (map && (knockX !== 0 || knockZ !== 0)) {
      const moved = map.moveWithCollision(this.x, this.z, knockX, knockZ, 0.38, true);
      this.x = moved.x;
      this.z = moved.z;
    }
  }

  takeDamage(amount, map, knockX = 0, knockZ = 0) {
    if (!this.alive) return { killed: false, alreadyDead: true, hp: 0, maxHp: this.maxHp };
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.42;

    if (map && (knockX !== 0 || knockZ !== 0)) {
      const moved = map.moveWithCollision(this.x, this.z, knockX, knockZ, 0.38, true);
      this.x = moved.x;
      this.z = moved.z;
    }

    if (this.hp <= 0) {
      this.alive = false;
      this.state = 'dead';
      this.huntingBoost = 0;
      this.empStunTimer = 0;
      this.blindTimer = 0;
      this.stunTimer = 0;
      return { killed: true, alreadyDead: false, hp: 0, maxHp: this.maxHp };
    }

    // Wounded stagger — buys breathing room to line up the second shot or flee
    this.stunTimer = Math.max(this.stunTimer, 1.35);
    return { killed: false, alreadyDead: false, hp: this.hp, maxHp: this.maxHp };
  }

  update(dt, ctx) {
    const { map, player, audio, onRadarPing, onAttack, onSonar, onSilence, onSurge, difficulty } = ctx;

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);

    if (!this.alive) {
      this.deathProgress = Math.min(1, this.deathProgress + dt * 2.1);
      return;
    }

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.abilityCooldown > 0) this.abilityCooldown -= dt;
    if (this.huntingBoost > 0) this.huntingBoost -= dt;
    if (this.empStunTimer > 0) this.empStunTimer = Math.max(0, this.empStunTimer - dt);
    if (this.blindTimer > 0) this.blindTimer = Math.max(0, this.blindTimer - dt);
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      return;
    }

    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const distToPlayer = Math.hypot(dx, dz);

    // Detection range depends on player flashlight & crouching stealth
    let detectRange = this.sightRange;
    if (!player.flashlightOn) detectRange *= 0.48;
    if (player.crouching) detectRange *= 0.72;
    if (this.huntingBoost > 0) detectRange *= 1.55;

    const canSee =
      distToPlayer < detectRange &&
      map.hasLineOfSight(this.x, this.z, player.x, player.z);

    // Hearing range (sprinting is loud!)
    const hearRange = player.sprinting ? 14.5 : player.moving && !player.crouching ? 5.5 : 1.8;
    const canHear = distToPlayer < hearRange;

    // Active Decoy lure overrides patrol/investigate if close enough
    let luredByDecoy = false;
    if (ctx.activeDecoy && ctx.activeDecoy.timer > 0) {
      const dd = Math.hypot(ctx.activeDecoy.x - this.x, ctx.activeDecoy.z - this.z);
      if (dd < 24 && (!canSee || distToPlayer > 5.5)) {
        this.state = 'investigate';
        this.targetX = ctx.activeDecoy.x;
        this.targetZ = ctx.activeDecoy.z;
        this.alertTimer = 4.5;
        luredByDecoy = true;
      }
    }

    if (!luredByDecoy) {
      if (canSee || distToPlayer < 2.2) {
        this.state = 'chase';
        this.targetX = player.x;
        this.targetZ = player.z;
        this.alertTimer = difficulty === 'nightmare' ? 7.5 : 5.5;
      } else if (canHear) {
        this.alertTo(player.x, player.z, 5.0);
      } else if (this.alertTimer > 0) {
        this.alertTimer -= dt;
        if (this.alertTimer <= 0) {
          this.state = 'patrol';
          this._pickPatrolTarget(map);
        }
      }
    }

    // Special Legend abilities
    if (this.type === 'bloodhound' && this.abilityCooldown <= 0) {
      this.abilityCooldown = difficulty === 'nightmare' ? 19 : 26;
      this.huntingBoost = 8.5;
      onSonar(this.x, this.z);
      // Lock onto player unless crouched with flashlight off and far away
      if (distToPlayer < 32 && !(player.crouching && !player.flashlightOn && distToPlayer > 12)) {
        this.state = 'chase';
        this.targetX = player.x;
        this.targetZ = player.z;
        this.alertTimer = 8.5;
      }
    }

    if (
      this.type === 'revenant' &&
      this.abilityCooldown <= 0 &&
      canSee &&
      distToPlayer < 10.5 &&
      distToPlayer > 2.6
    ) {
      this.abilityCooldown = difficulty === 'nightmare' ? 15 : 22;
      onSilence(this);
    }

    if (
      this.type === 'wattson' &&
      this.abilityCooldown <= 0 &&
      canSee &&
      distToPlayer < 8.2 &&
      distToPlayer > 2.2
    ) {
      this.abilityCooldown = difficulty === 'nightmare' ? 14 : 20;
      if (onSurge) onSurge(this);
    }

    // Ensure immediate free-roaming patrol on first update
    if (this.needsInitialPatrol) {
      this.needsInitialPatrol = false;
      this._pickPatrolTarget(map);
    }

    // Reached patrol/investigate destination?
    const distTarget = Math.hypot(this.targetX - this.x, this.targetZ - this.z);
    if (distTarget < 1.1) {
      if (this.state === 'patrol' || this.state === 'investigate') {
        this.state = 'patrol';
        this._pickPatrolTarget(map);
      }
    }

    // Recompute BFS waypoint every 0.3s
    this.pathTimer -= dt;
    if (this.pathTimer <= 0) {
      this.pathTimer = 0.3;
      this.nextStep = computeNextWaypoint(map, this.x, this.z, this.targetX, this.targetZ);
    }

    // Corner-safe steering: if heading directly to nextStep clips a wall corner,
    // steer cleanly through the current open cell center first.
    let steerX = this.nextStep.x;
    let steerZ = this.nextStep.z;
    const curCell = worldToCell(this.x, this.z);
    const curCenter = cellToWorld(curCell.col, curCell.row);
    const toNextX = steerX - this.x;
    const toNextZ = steerZ - this.z;
    const toNextLen = Math.hypot(toNextX, toNextZ);
    if (toNextLen > 0.35) {
      const probeX = this.x + (toNextX / toNextLen) * Math.min(0.95, toNextLen * 0.5);
      const probeZ = this.z + (toNextZ / toNextLen) * Math.min(0.95, toNextLen * 0.5);
      if (map.isSolidAt(probeX, probeZ, 0.38, true)) {
        steerX = curCenter.x;
        steerZ = curCenter.z;
      }
    }

    // Move toward steer target
    const mx = steerX - this.x;
    const mz = steerZ - this.z;
    const mLen = Math.hypot(mx, mz);
    let speed = this.state === 'chase' ? this.chaseSpeed : this.patrolSpeed;
    if (this.huntingBoost > 0 && this.state === 'chase') speed *= 1.12;

    if (mLen > 0.05) {
      const vx = (mx / mLen) * speed * dt;
      const vz = (mz / mLen) * speed * dt;
      const moved = map.moveWithCollision(this.x, this.z, vx, vz, 0.38, true);
      this.x = moved.x;
      this.z = moved.z;

      const desiredYaw = Math.atan2(mx, mz);
      let diff = desiredYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 8);

      this.walkPhase += dt * speed * 2.4;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = this.state === 'chase' ? this.stepInterval * 0.72 : this.stepInterval;
        // Stereo pan relative to player facing direction
        const pan = this._calcStereoPan(player);
        audio.playSpatialFootstep(pan, distToPlayer, this.type);
        if (distToPlayer < 22) {
          onRadarPing(this.x, this.z, this.type);
        }
      }
    }

    // Anti-stuck safeguard: detect if a hunter fails to make progress and recenter/reroute
    this.stuckTimer += dt;
    if (this.stuckTimer >= 0.9) {
      const progressed = Math.hypot(this.x - this.lastCheckX, this.z - this.lastCheckZ);
      this.lastCheckX = this.x;
      this.lastCheckZ = this.z;
      this.stuckTimer = 0;
      if (progressed < 0.22) {
        this.stuckCount++;
        const safe = map.findNearestOpenPos(this.x, this.z, 0.38, true);
        this.x += (safe.x - this.x) * 0.65;
        this.z += (safe.z - this.z) * 0.65;
        this.pathTimer = 0;
        if (this.stuckCount >= 2 && this.state !== 'chase') {
          this.state = 'patrol';
          this._pickPatrolTarget(map);
          this.stuckCount = 0;
        }
      } else {
        this.stuckCount = 0;
      }
    }

    // Melee strike / catch player!
    if (distToPlayer < 1.38 && this.attackCooldown <= 0) {
      this.attackCooldown = 3.2;
      this.stunTimer = 1.6;
      onAttack(this);
    }
  }

  _pickPatrolTarget(map) {
    const pts = map.patrolPoints;
    // Prefer a patrol point at least 8m away so hunters genuinely roam across sectors
    const farPts = pts.filter((p) => Math.hypot(p.x - this.x, p.z - this.z) > 8.0);
    const pool = farPts.length > 0 ? farPts : pts;
    const p = pool[Math.floor(Math.random() * pool.length)];
    const safe = map.findNearestOpenPos(p.x, p.z, 0.38, true);
    this.targetX = safe.x;
    this.targetZ = safe.z;
    this.pathTimer = 0;
  }

  _calcStereoPan(player) {
    const rx = Math.cos(player.yaw);
    const rz = Math.sin(player.yaw);
    const dx = this.x - player.x;
    const dz = this.z - player.z;
    const len = Math.hypot(dx, dz) || 1;
    // Dot with player's right vector
    return (dx / len) * rx + (dz / len) * rz;
  }
}

// Dynamic Environmental Jump Scare Director (Hallway Apparitions + Turn-Around Whispers)
export class ScareDirector {
  constructor(difficulty = 'standard') {
    this.difficulty = difficulty;
    this.cooldown = difficulty === 'nightmare' ? 12 : 17;
    this.apparition = null; // { type, x, z, yaw, timer, maxTime, triggeredScare }
    this.behindThreat = null; // { timer, type }
  }

  update(dt, ctx) {
    const { map, player, audio, onMiniScare, onFlashFlicker } = ctx;

    // 1. Update active hallway apparition
    if (this.apparition) {
      this.apparition.timer -= dt;
      const dist = Math.hypot(this.apparition.x - player.x, this.apparition.z - player.z);
      // Face the player creepily
      this.apparition.yaw = Math.atan2(player.x - this.apparition.x, player.z - this.apparition.z);

      // If player walks close or stares straight at apparition, flash a sudden jump scare!
      const fx = Math.sin(player.yaw);
      const fz = -Math.cos(player.yaw);
      const toAx = (this.apparition.x - player.x) / Math.max(0.1, dist);
      const toAz = (this.apparition.z - player.z) / Math.max(0.1, dist);
      const lookDot = fx * toAx + fz * toAz;

      if (!this.apparition.triggeredScare && ((dist < 3.6 && lookDot > 0.5) || (this.apparition.timer < 0.25 && lookDot > 0.82 && dist < 11))) {
        this.apparition.triggeredScare = true;
        onFlashFlicker(0.55);
        onMiniScare(this.apparition.type, 0.52);
        this.apparition = null;
      } else if (this.apparition.timer <= 0) {
        onFlashFlicker(0.3);
        this.apparition = null;
      }
      return;
    }

    // 2. Check turn-around whisper scare
    if (this.behindThreat) {
      this.behindThreat.timer -= dt;
      const fx = Math.sin(player.yaw);
      const fz = -Math.cos(player.yaw);
      const dot = fx * this.behindThreat.dirX + fz * this.behindThreat.dirZ;
      if (dot > 0.72) {
        // Player spun around right into the scare!
        const t = this.behindThreat.type;
        this.behindThreat = null;
        onFlashFlicker(0.6);
        onMiniScare(t, 0.62);
        return;
      }
      if (this.behindThreat.timer <= 0) {
        this.behindThreat = null;
      }
    }

    // 3. Schedule next atmospheric jump scare event
    this.cooldown -= dt;
    if (this.cooldown <= 0) {
      this.cooldown = this.difficulty === 'nightmare' ? 14 + Math.random() * 12 : 20 + Math.random() * 16;
      const roll = Math.random();

      if (roll < 0.55) {
        // Spawn a Hallway Apparition 7-10m ahead in the player's corridor!
        const fx = Math.sin(player.yaw);
        const fz = -Math.cos(player.yaw);
        for (const d of [9.0, 7.2, 5.5]) {
          const ax = player.x + fx * d;
          const az = player.z + fz * d;
          if (!map.isSolidAt(ax, az, 0.45) && map.hasLineOfSight(player.x, player.z, ax, az)) {
            const types = ['revenant', 'wattson', 'caustic'];
            this.apparition = {
              type: types[Math.floor(Math.random() * types.length)],
              x: ax,
              z: az,
              yaw: player.yaw + Math.PI,
              timer: 1.5,
              triggeredScare: false,
            };
            onFlashFlicker(0.28);
            audio.playWhisperBehind(0);
            break;
          }
        }
      } else {
        // Whisper right behind the player — sets up a turn-around jump scare!
        const bx = -Math.sin(player.yaw);
        const bz = Math.cos(player.yaw);
        const types = ['revenant', 'bloodhound', 'caustic'];
        this.behindThreat = {
          dirX: bx,
          dirZ: bz,
          type: types[Math.floor(Math.random() * types.length)],
          timer: 3.4,
        };
        audio.playWhisperBehind((Math.random() - 0.5) * 0.7);
      }
    }
  }
}
