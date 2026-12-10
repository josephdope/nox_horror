// Humbert Labs — Multi-Level Facility Maps, Collisions, Props & Raycasting

export const CELL_SIZE = 3.2;
export const WALL_HEIGHT = 3.6;

export const LEVELS = [
  {
    id: 0,
    number: 1,
    code: 'SECTOR 04',
    name: 'HUMBERT LABS',
    shortName: 'CONTAINMENT WING',
    subtitle: '4 KEYCARDS • 3 HUNTERS • NOX LAB',
    fogColor: [0.015, 0.022, 0.018],
    ambientColor: [0.032, 0.042, 0.036],
    fogDensity: 0.072,
    speedMult: 1.0,
    wingmanBins: 3,
    arcStarBins: 2,
    introLegend: 'caustic',
    introSpeaker: 'CAUSTIC // INTERCOM',
    introLine: '"Marvelous... another willing test subject enters Containment Sector 04."',
    hunters: [
      { type: 'caustic', col: 5, row: 5 },
      { type: 'revenant', col: 17, row: 5 },
      { type: 'bloodhound', col: 11, row: 9 },
    ],
    extraWaypoints: [
      [2, 5], [20, 5], [11, 5], [5, 9], [17, 9],
      [2, 13], [20, 13], [5, 16], [17, 16], [11, 15],
      [2, 20], [20, 20],
    ],
    getSectorName(col, row) {
      if (row >= 19 && col >= 7 && col <= 15) return 'CONTAINMENT ENTRY // AIRLOCK';
      if (row <= 5 && col >= 7 && col <= 15) return 'AUXILIARY GENERATOR CORE';
      if (row <= 10 && col < 7) return 'NOX TESTING WING';
      if (row <= 10 && col > 15) return 'SIMULACRUM COLD STORAGE';
      if (row > 10 && col < 7) return 'SPECIMEN ARMORY';
      if (row > 10 && col > 15) return 'CRYO & SURGE CONDUIT';
      if (row >= 7 && row <= 12) return 'CENTRAL OBSERVATION HUB';
      return 'MAIN CONTAINMENT CORRIDOR';
    },
    rawMap: [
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
    ],
  },
  {
    id: 1,
    number: 2,
    code: 'SECTOR 09',
    name: 'SURGE CONDUIT',
    shortName: 'HIGH-VOLTAGE LAB',
    subtitle: '4 KEYCARDS • 4 HUNTERS • WATTSON ROAMS',
    fogColor: [0.01, 0.018, 0.03],
    ambientColor: [0.026, 0.04, 0.056],
    fogDensity: 0.074,
    speedMult: 1.06,
    wingmanBins: 4,
    arcStarBins: 2,
    introLegend: 'wattson',
    introSpeaker: 'WATTSON // SURGE INTERCOM',
    introLine: '"*Bzzt*—Perimeter breach in Sector 09... Stay out of the current, or join the circuit..."',
    hunters: [
      { type: 'wattson', col: 11, row: 7 },
      { type: 'caustic', col: 3, row: 5 },
      { type: 'revenant', col: 19, row: 5 },
      { type: 'bloodhound', col: 11, row: 15 },
    ],
    extraWaypoints: [
      [3, 2], [19, 2], [11, 3], [3, 9], [19, 9],
      [7, 11], [15, 11], [3, 15], [19, 15], [11, 16],
      [3, 20], [19, 20],
    ],
    getSectorName(col, row) {
      if (row >= 19 && col >= 7 && col <= 15) return 'SECTOR 09 // AIRLOCK BAY';
      if (row >= 8 && row <= 14 && col >= 7 && col <= 15) return 'CENTRAL TESLA CORE';
      if (row <= 6 && col < 8) return 'NW CAPACITOR BANK';
      if (row <= 6 && col > 14) return 'NE TURBINE RELAY';
      if (row <= 6) return 'NORTH VOLTAGE SPINE';
      if (row > 14 && col < 8) return 'SW CONDUIT SUB-LEVEL';
      if (row > 14 && col > 14) return 'SE ARC STORAGE BAY';
      return 'PERIMETER CONDUIT RING';
    },
    rawMap: [
      '#######################',
      '#K..S..#...R...#..S..K#',
      '#..C...F.......F...C..#',
      '#..#...#..C.C..#...#..#',
      '#..#...###...###...#..#',
      '#..G.......S.......G..#',
      '#.####.###...###.####.#',
      '#..S...#...R...#...S..#',
      '#..#...#.#####.#...#..#',
      '#..C...F.#.P.#.F...C..#',
      '#..#...#.......#...#..#',
      '#..G...#..C.C..#...G..#',
      '#..#...F.......F...#..#',
      '#..C...###...###...C..#',
      '#.####.....R.....####.#',
      '#..S...#.......#...S..#',
      '#..#...F..C.C..F...#..#',
      '#K.G...#.......#...G.K#',
      '#..#...###...###...#..#',
      '#..B...#.......#...B..#',
      '#..S...#...@...#...S..#',
      '#......#...R...#......#',
      '###########E###########',
    ],
  },
  {
    id: 2,
    number: 3,
    code: 'SECTOR 13',
    name: 'SIMULACRUM FOUNDRY',
    shortName: 'SLAUGHTERHOUSE',
    subtitle: '5 KEYCARDS • 4 ELITE HUNTERS • FINAL ESCAPE',
    fogColor: [0.028, 0.01, 0.01],
    ambientColor: [0.048, 0.024, 0.022],
    fogDensity: 0.08,
    speedMult: 1.12,
    wingmanBins: 4,
    arcStarBins: 3,
    introLegend: 'revenant',
    introSpeaker: 'REVENANT // FOUNDRY PA',
    introLine: '"Welcome to the Foundry, skinbag. Five keycards. Four hunters. Nobody leaves Sector 13 alive."',
    hunters: [
      { type: 'revenant', col: 11, row: 7 },
      { type: 'bloodhound', col: 4, row: 7 },
      { type: 'caustic', col: 18, row: 7 },
      { type: 'wattson', col: 11, row: 14 },
    ],
    extraWaypoints: [
      [2, 3], [20, 3], [11, 3], [4, 7], [18, 7],
      [7, 11], [15, 11], [2, 14], [20, 14], [11, 15],
      [3, 19], [19, 19],
    ],
    getSectorName(col, row) {
      if (row >= 19 && col >= 7 && col <= 15) return 'SURFACE EXTRACTION LIFT';
      if (row <= 4 && col >= 7 && col <= 15) return 'FURNACE CONTROL CORE';
      if (row >= 7 && row <= 14 && col >= 6 && col <= 16) return 'CENTRAL SLAUGHTER FLOOR';
      if (row <= 10 && col < 6) return 'WEST CHASSIS CRYPTS';
      if (row <= 10 && col > 16) return 'EAST SKULL FOUNDRY';
      if (row > 10 && col < 7) return 'BLOOD SPECIMEN VAULT';
      if (row > 10 && col > 15) return 'SIMULACRUM RECALL BAY';
      return 'FOUNDRY CATACOMBS';
    },
    rawMap: [
      '#######################',
      '#K.S...#...P...#...S.K#',
      '#..B...#..C.C..#...B..#',
      '#..G...F.......F...G..#',
      '#..#...###...###...#..#',
      '#......#...R...#......#',
      '#.####.##.....##.####.#',
      '#..S...............S..#',
      '#..#..B..C...C..B..#..#',
      '#..G..#.........#..G..#',
      '#..#..F....K....F..#..#',
      '#..S..#...C.C...#..S..#',
      '#..#..B....R....B..#..#',
      '#..C...............C..#',
      '#.####.###...###.####.#',
      '#..G...#...S...#...G..#',
      '#..#...F.......F...#..#',
      '#K.S...#..C.C..#...S.K#',
      '#..B...###...###...B..#',
      '#......#.......#......#',
      '#..S...#...@...#...S..#',
      '#......#...R...#......#',
      '###########E###########',
    ],
  },
];

export const MAP_ROWS = LEVELS[0].rawMap.length;
export const MAP_COLS = LEVELS[0].rawMap[0].length;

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

export function getSectorName(x, z, levelIndex = 0) {
  const level = LEVELS[levelIndex] || LEVELS[0];
  const { col, row } = worldToCell(x, z);
  return level.getSectorName(col, row);
}

export class FacilityMap {
  constructor(levelIndex = 0) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    this.level = LEVELS[this.levelIndex];
    this.grid = this.level.rawMap.map((r) => r.split(''));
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
    const keyNames = ['ALPHA', 'BETA', 'GAMMA', 'OMEGA', 'APEX'];
    let keyIdx = 0;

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
    for (const [c, r] of this.level.extraWaypoints) {
      if (!this.isWallCell(c, r)) {
        this.patrolPoints.push(cellToWorld(c, r));
      }
    }

    // Populate Supply Bins with Wingman revolvers (5 bullets each), Arc Stars, supplies & jump-scare traps!
    // Guarantee at least 1 Wingman spawns in the southern/central wing (row >= 15) for early combat access.
    const southIndices = [];
    binCoords.forEach((b, i) => {
      if (b.row >= 15) southIndices.push(i);
    });
    const guaranteedWingmanIdx =
      southIndices.length > 0
        ? southIndices[Math.floor(Math.random() * southIndices.length)]
        : 0;

    const remainingLoot = [];
    const extraWingmans = Math.max(0, (this.level.wingmanBins || 3) - 1);
    for (let i = 0; i < extraWingmans; i++) remainingLoot.push('wingman');
    for (let i = 0; i < (this.level.arcStarBins || 2); i++) remainingLoot.push('arc_star');
    remainingLoot.push('battery', 'syringe', 'scare_revenant', 'scare_caustic');
    while (remainingLoot.length < Math.max(1, binCoords.length - 1)) {
      remainingLoot.push(remainingLoot.length % 2 === 0 ? 'battery' : 'syringe');
    }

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

  // Find the nearest guaranteed walkable position if an entity ever overlaps a wall
  findNearestOpenPos(x, z, radius = 0.42, ignoreCrates = true) {
    if (!this.isSolidAt(x, z, radius, ignoreCrates)) {
      return { x, z };
    }
    const { col, row } = worldToCell(x, z);
    let best = null;
    let bestDistSq = Infinity;
    for (let ring = 0; ring <= 4; ring++) {
      for (let dr = -ring; dr <= ring; dr++) {
        for (let dc = -ring; dc <= ring; dc++) {
          const c = col + dc;
          const r = row + dr;
          if (this.isWallCell(c, r)) continue;
          const p = cellToWorld(c, r);
          if (this.isSolidAt(p.x, p.z, radius, ignoreCrates)) continue;
          const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            best = p;
          }
        }
      }
      if (best) return best;
    }
    return { x: this.playerSpawn.x, z: this.playerSpawn.z };
  }

  // Smooth wall-sliding movement with sub-stepping for large knockbacks & overlap escape
  moveWithCollision(x, z, dx, dz, radius = 0.42, ignoreCrates = false) {
    if (this.isSolidAt(x, z, radius, ignoreCrates)) {
      const safe = this.findNearestOpenPos(x, z, radius, ignoreCrates);
      const sx = safe.x - x;
      const sz = safe.z - z;
      const sLen = Math.hypot(sx, sz);
      if (sLen > 0.001) {
        const push = Math.min(sLen, Math.max(0.18, Math.hypot(dx, dz)));
        x += (sx / sLen) * push;
        z += (sz / sLen) * push;
      }
      return { x, z };
    }

    const total = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(total / 0.22));
    const stepX = dx / steps;
    const stepZ = dz / steps;

    for (let i = 0; i < steps; i++) {
      const nx = x + stepX;
      if (!this.isSolidAt(nx, z, radius, ignoreCrates)) {
        x = nx;
      }
      const nz = z + stepZ;
      if (!this.isSolidAt(x, nz, radius, ignoreCrates)) {
        z = nz;
      }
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
