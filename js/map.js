// Humbert Labs — Containment Sector 04 Map, Collisions, Props & Raycasting

export const CELL_SIZE = 3.2;
export const WALL_HEIGHT = 3.6;

// 23 x 23 facility layout
const RAW_MAP = [
  '#######################',
  '#K..S..#...P...#..S..K#',
  '#..C...#..C.C..#...C..#',
  '#..G...F.......F...G..#',
  '#..#...####.####...#..#',
  '#..B.......R.......B..#',
  '#.####.####.####.####.#',
  '#..S...#.......#...S..#',
  '#..C...#..C.C..#...C..#',
  '#...G..F...R...F..G...#',
  '#..#...#..C.C..#...#..#',
  '#..B...#.......#...B..#',
  '#.####.###...###.####.#',
  '#..G.......R.......G..#',
  '#..#...###...###...#..#',
  '#..#...#.......#...#..#',
  '#..C...F...S...F...C..#',
  '#K.S...#..C.C..#...S.K#',
  '#..#...#.......#...#..#',
  '#..B...###...###...B..#',
  '#......#...@...#......#',
  '#..S...#...R...#...S..#',
  '###########E###########',
];

export const MAP_ROWS = RAW_MAP.length;
export const MAP_COLS = RAW_MAP[0].length;

export function cellToWorld(col, row) {
  return {
    x: (col + 0.5) * CELL_SIZE,
    z: (row + 0.5) * CELL_SIZE,
  };
}

export function worldToCell(x, z) {
  return {
    col: Math.floor(x / CELL_SIZE),
    row: Math.floor(z / CELL_SIZE),
  };
}

export function getSectorName(x, z) {
  const { col, row } = worldToCell(x, z);
  if (row >= 19 && col >= 7 && col <= 15) return 'CONTAINMENT ENTRY // AIRLOCK';
  if (row <= 5 && col >= 7 && col <= 15) return 'AUXILIARY GENERATOR CORE';
  if (row <= 10 && col < 7) return 'NOX TESTING WING';
  if (row <= 10 && col > 15) return 'SIMULACRUM COLD STORAGE';
  if (row > 10 && col < 7) return 'SPECIMEN ARMORY';
  if (row > 10 && col > 15) return 'CRYO & SURGE CONDUIT';
  if (row >= 7 && row <= 12) return 'CENTRAL OBSERVATION HUB';
  return 'MAIN CONTAINMENT CORRIDOR';
}

export class FacilityMap {
  constructor() {
    this.grid = RAW_MAP.map((r) => r.split(''));
    this.solid = [];
    this.playerSpawn = { x: 0, z: 0 };
    this.exitDoor = null;
    this.powerPanel = null;
    this.supplyBins = [];
    this.keycards = [];
    this.gasTraps = [];
    this.fences = [];
    this.crates = [];
    this.emergencyLights = [];
    this.patrolPoints = [];

    this._parse();
  }

  _parse() {
    const keyNames = ['ALPHA', 'BETA', 'GAMMA', 'OMEGA'];
    let keyIdx = 0;

    // Decide which supply bins contain traps/scares vs loot
    const binCoords = [];

    for (let r = 0; r < MAP_ROWS; r++) {
      this.solid[r] = [];
      for (let c = 0; c < MAP_COLS; c++) {
        const ch = this.grid[r][c];
        const isWall = ch === '#' || ch === 'B' || ch === 'E';
        this.solid[r][c] = isWall;
        const pos = cellToWorld(c, r);

        if (ch === '@') {
          this.playerSpawn = { x: pos.x, z: pos.z };
        } else if (ch === 'E') {
          this.exitDoor = {
            x: pos.x,
            z: pos.z - CELL_SIZE * 0.52,
            cellX: pos.x,
            cellZ: pos.z,
            unlocked: false,
            openAmount: 0,
          };
        } else if (ch === 'P') {
          this.powerPanel = {
            x: pos.x,
            z: pos.z - CELL_SIZE * 0.35,
            activated: false,
          };
          this.patrolPoints.push({ x: pos.x, z: pos.z + 0.8 });
        } else if (ch === 'K') {
          this.keycards.push({
            id: keyIdx,
            code: keyNames[keyIdx % keyNames.length],
            x: pos.x,
            z: pos.z,
            collected: false,
          });
          keyIdx++;
          this.patrolPoints.push({ x: pos.x, z: pos.z });
        } else if (ch === 'S') {
          binCoords.push({ x: pos.x, z: pos.z, col: c, row: r });
        } else if (ch === 'G') {
          this.gasTraps.push({
            x: pos.x,
            z: pos.z,
            triggered: false,
            disarmed: false,
            activeTimer: 0,
            inflate: 0,
          });
        } else if (ch === 'F') {
          this.fences.push({
            x: pos.x,
            z: pos.z,
            active: true,
            disabledTimer: 0,
            pulsePhase: Math.random() * Math.PI * 2,
          });
        } else if (ch === 'C') {
          this.crates.push({
            x: pos.x,
            z: pos.z,
            halfSize: 0.62,
            height: 1.25,
          });
        } else if (ch === 'R') {
          this.emergencyLights.push({
            x: pos.x,
            z: pos.z,
            phase: Math.random() * Math.PI * 2,
          });
          this.patrolPoints.push({ x: pos.x, z: pos.z });
        }
      }
    }

    // Add extra corridor waypoints for smooth Legend patrolling
    const extraWaypoints = [
      [2, 5], [20, 5], [11, 5], [5, 9], [17, 9],
      [2, 13], [20, 13], [5, 16], [17, 16], [11, 15],
      [2, 20], [20, 20]
    ];
    for (const [c, r] of extraWaypoints) {
      this.patrolPoints.push(cellToWorld(c, r));
    }

    // Populate Supply Bins with Wingman revolvers (5 bullets each), Arc Stars, supplies & jump-scare traps!
    // Guarantee at least 1 Wingman spawns in the southern/central wing (row >= 16) for early combat access.
    const southIndices = [];
    binCoords.forEach((b, i) => {
      if (b.row >= 16) southIndices.push(i);
    });
    const guaranteedWingmanIdx =
      southIndices.length > 0
        ? southIndices[Math.floor(Math.random() * southIndices.length)]
        : 0;

    const remainingLoot = [
      'wingman',
      'wingman',
      'arc_star',
      'arc_star',
      'battery',
      'syringe',
      'scare_revenant',
      'scare_caustic',
    ];
    // Shuffle remainingLoot
    for (let i = remainingLoot.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [remainingLoot[i], remainingLoot[j]] = [remainingLoot[j], remainingLoot[i]];
    }

    let remCursor = 0;
    binCoords.forEach((b, idx) => {
      // Orient bin away from nearest adjacent wall
      let yaw = 0;
      if (this.isWallCell(b.col, b.row - 1)) yaw = 0;
      else if (this.isWallCell(b.col, b.row + 1)) yaw = Math.PI;
      else if (this.isWallCell(b.col - 1, b.row)) yaw = Math.PI / 2;
      else if (this.isWallCell(b.col + 1, b.row)) yaw = -Math.PI / 2;

      const contents =
        idx === guaranteedWingmanIdx
          ? 'wingman'
          : remainingLoot[remCursor++ % remainingLoot.length];

      this.supplyBins.push({
        id: idx,
        x: b.x,
        z: b.z,
        yaw,
        opened: false,
        openProgress: 0,
        contents,
      });
    });
  }

  isWallCell(c, r) {
    if (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS) return true;
    return this.solid[r][c];
  }

  isSolidAt(x, z, radius = 0.42, ignoreCrates = false) {
    // Check 4 corners of circle bounding box against wall cells
    const minC = Math.floor((x - radius) / CELL_SIZE);
    const maxC = Math.floor((x + radius) / CELL_SIZE);
    const minR = Math.floor((z - radius) / CELL_SIZE);
    const maxR = Math.floor((z + radius) / CELL_SIZE);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (this.isWallCell(c, r)) return true;
      }
    }

    if (!ignoreCrates) {
      for (const cr of this.crates) {
        const hs = cr.halfSize + radius;
        if (Math.abs(x - cr.x) < hs && Math.abs(z - cr.z) < hs) {
          return true;
        }
      }
    }
    return false;
  }

  // Smooth wall-sliding movement
  moveWithCollision(x, z, dx, dz, radius = 0.42, ignoreCrates = false) {
    let nx = x + dx;
    let nz = z + dz;
    if (!this.isSolidAt(nx, z, radius, ignoreCrates)) {
      x = nx;
    }
    if (!this.isSolidAt(x, nz, radius, ignoreCrates)) {
      z = nz;
    }
    return { x, z };
  }

  // Simple DDA / step raycast for AI line-of-sight
  hasLineOfSight(x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.2) return true;
    const steps = Math.ceil(dist / 0.35);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const rx = x1 + dx * t;
      const rz = z1 + dz * t;
      const { col, row } = worldToCell(rx, rz);
      if (this.isWallCell(col, row)) return false;
    }
    return true;
  }

  // 3D raycast against walls, crates, floor, and ceiling for weapon hitscan & projectiles
  raycastWorld(ox, oy, oz, dx, dy, dz, maxDist = 40) {
    const step = 0.14;
    const steps = Math.ceil(maxDist / step);
    for (let i = 1; i <= steps; i++) {
      const dist = i * step;
      const rx = ox + dx * dist;
      const ry = oy + dy * dist;
      const rz = oz + dz * dist;
      if (ry <= 0.02 || ry >= WALL_HEIGHT - 0.02) {
        return { hit: true, dist, x: rx, y: Math.max(0.02, Math.min(WALL_HEIGHT - 0.02, ry)), z: rz, surface: 'floor' };
      }
      const { col, row } = worldToCell(rx, rz);
      if (this.isWallCell(col, row)) {
        return { hit: true, dist, x: rx, y: ry, z: rz, surface: 'wall' };
      }
      if (ry < 1.28) {
        for (const cr of this.crates) {
          if (Math.abs(rx - cr.x) < cr.halfSize && Math.abs(rz - cr.z) < cr.halfSize) {
            return { hit: true, dist, x: rx, y: ry, z: rz, surface: 'crate' };
          }
        }
      }
    }
    return { hit: false, dist: maxDist, x: ox + dx * maxDist, y: oy + dy * maxDist, z: oz + dz * maxDist, surface: null };
  }

  // Upload static walls, crates, floor, ceiling into WebGL2 batches
  buildGeometry(engine) {
    engine.clearStaticBatches();
    const wallsNormal = [];
    const wallsBlood = [];
    const crateBoxes = [];

    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        const ch = this.grid[r][c];
        if (ch === '#' || ch === 'B') {
          const pos = cellToWorld(c, r);
          const box = {
            x: pos.x,
            y: WALL_HEIGHT * 0.5,
            z: pos.z,
            sx: CELL_SIZE,
            sy: WALL_HEIGHT,
            sz: CELL_SIZE,
            uScale: 1,
            vScale: 1,
          };
          if (ch === 'B') wallsBlood.push(box);
          else wallsNormal.push(box);
        }
      }
    }

    for (const cr of this.crates) {
      crateBoxes.push({
        x: cr.x,
        y: cr.height * 0.5,
        z: cr.z,
        sx: cr.halfSize * 2,
        sy: cr.height,
        sz: cr.halfSize * 2,
        uScale: 1,
        vScale: 1,
      });
    }

    engine.buildStaticBatch(wallsNormal, 'wall');
    if (wallsBlood.length) engine.buildStaticBatch(wallsBlood, 'wall_blood');
    if (crateBoxes.length) engine.buildStaticBatch(crateBoxes, 'crate');
  }
}
