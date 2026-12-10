// Custom WebGL2 First-Person Horror Engine
// Features: Per-pixel Flashlight Spotlight, up to 16 Dynamic Point Lights,
// Bloodhound Crimson Sonar Scan Wave, Caustic Volumetric Nox Fog, Emissive Glow.

const VS_SOURCE = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;

uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
uniform mat3 uNormalMat;

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUV;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(uNormalMat * aNormal);
  vUV = aUV;
  gl_Position = uProj * uView * wp;
}
`;

const FS_SOURCE = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUV;

uniform sampler2D uTex;
uniform vec3 uTint;
uniform vec3 uEmissive;
uniform float uAlpha;
uniform float uSpecPower;

uniform vec3 uCamPos;
uniform vec3 uFlashPos;
uniform vec3 uFlashDir;
uniform float uFlashIntensity;
uniform float uFlashInnerCos;
uniform float uFlashOuterCos;
uniform float uFlashRange;

uniform vec3 uFogColor;
uniform vec3 uAmbientColor;
uniform float uFogDensity;
uniform float uNoxLevel;
uniform float uTime;

// Bloodhound crimson sonar scan sphere
uniform vec3 uScanOrigin;
uniform float uScanRadius;
uniform float uScanAlpha;

// Dynamic Point Lights (max 16)
uniform int uNumLights;
uniform vec3 uLightPos[16];
uniform vec3 uLightColor[16];
uniform float uLightRadius[16];

out vec4 outColor;

void main() {
  vec4 texColor = texture(uTex, vUV);
  vec3 albedo = texColor.rgb * uTint;
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);

  // Very dim creepy ambient light tinted to the current sector's atmosphere
  vec3 ambient = albedo * uAmbientColor;
  vec3 lighting = ambient;

  // --- 1. FLASHLIGHT SPOTLIGHT ---
  if (uFlashIntensity > 0.001) {
    vec3 toFrag = vWorldPos - uFlashPos;
    float dist = length(toFrag);
    vec3 L = -toFrag / max(dist, 0.0001);
    float theta = dot(-L, normalize(uFlashDir));
    float spot = smoothstep(uFlashOuterCos, uFlashInnerCos, theta);

    // Subtle dusty beam rings inside flashlight cone
    float beamPattern = 0.92 + 0.08 * sin(theta * 45.0 + uTime * 2.0);
    float atten = clamp(1.0 - dist / uFlashRange, 0.0, 1.0);
    atten = atten * atten;

    float diff = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), uSpecPower) * 0.35;

    vec3 flashCol = vec3(1.0, 0.97, 0.88) * uFlashIntensity * spot * atten * beamPattern;
    lighting += (albedo * diff + vec3(spec)) * flashCol * 1.45;
  }

  // --- 2. DYNAMIC POINT LIGHTS ---
  for (int i = 0; i < 16; i++) {
    if (i >= uNumLights) break;
    vec3 toL = uLightPos[i] - vWorldPos;
    float d = length(toL);
    float rad = uLightRadius[i];
    if (d < rad) {
      vec3 L = toL / max(d, 0.0001);
      float att = 1.0 - (d / rad);
      att = att * att;
      float diff = max(dot(N, L), 0.12);
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), uSpecPower) * 0.25;
      lighting += (albedo * diff + vec3(spec)) * uLightColor[i] * att;
    }
  }

  // Emissive contribution (glowing eyes, keycards, pylons, traps)
  lighting += uEmissive;

  // --- 3. BLOODHOUND SONAR SCAN WAVE ---
  if (uScanAlpha > 0.001) {
    float sd = length(vWorldPos - uScanOrigin);
    float ring = exp(-pow((sd - uScanRadius) * 1.35, 2.0));
    // Subtle wireframe-like grid pulse inside wave
    float grid = step(0.92, fract(vWorldPos.x * 1.5)) + step(0.92, fract(vWorldPos.z * 1.5)) + step(0.92, fract(vWorldPos.y * 1.5));
    vec3 scanCol = vec3(1.0, 0.12, 0.06) * (ring * 1.9 + ring * grid * 0.7) * uScanAlpha;
    lighting += scanCol;
  }

  // --- 4. VOLUMETRIC HORROR + NOX GAS FOG ---
  float camDist = length(uCamPos - vWorldPos);
  float density = uFogDensity + uNoxLevel * 0.14;
  float fogFactor = 1.0 - exp(-pow(camDist * density, 1.85));
  fogFactor = clamp(fogFactor, 0.0, 1.0);

  vec3 noxFogColor = mix(uFogColor, vec3(0.22, 0.42, 0.07), clamp(uNoxLevel, 0.0, 1.0));
  vec3 finalColor = mix(lighting, noxFogColor, fogFactor);

  // Subtle gamma & filmic tone map
  finalColor = finalColor / (finalColor + vec3(0.85));
  finalColor = pow(max(finalColor, vec3(0.0)), vec3(1.0 / 1.15));

  outColor = vec4(finalColor, uAlpha * texColor.a);
}
`;

// Minimal fast mat4 helpers
export function mat4Identity() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

export function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

export function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const m = new Float32Array(16);
  m[0] = xx; m[1] = yx; m[2] = zx; m[3] = 0;
  m[4] = xy; m[5] = yy; m[6] = zy; m[7] = 0;
  m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
  m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  m[15] = 1;
  return m;
}

export function mat4TRS(x, y, z, rx, ry, rz, sx, sy, sz) {
  const cx = Math.cos(rx), sxr = Math.sin(rx);
  const cy = Math.cos(ry), syr = Math.sin(ry);
  const cz = Math.cos(rz), szr = Math.sin(rz);

  // R = Ry * Rx * Rz
  const m00 = (cy * cz + syr * sxr * szr) * sx;
  const m01 = (cx * szr) * sx;
  const m02 = (-syr * cz + cy * sxr * szr) * sx;

  const m10 = (-cy * szr + syr * sxr * cz) * sy;
  const m11 = (cx * cz) * sy;
  const m12 = (syr * szr + cy * sxr * cz) * sy;

  const m20 = (syr * cx) * sz;
  const m21 = (-sxr) * sz;
  const m22 = (cy * cx) * sz;

  const m = new Float32Array(16);
  m[0] = m00; m[1] = m01; m[2] = m02; m[3] = 0;
  m[4] = m10; m[5] = m11; m[6] = m12; m[7] = 0;
  m[8] = m20; m[9] = m21; m[10] = m22; m[11] = 0;
  m[12] = x;  m[13] = y;  m[14] = z;  m[15] = 1;
  return m;
}

function normalMatFromModel(m) {
  // Inverse-transpose of upper 3x3
  const a00 = m[0], a01 = m[1], a02 = m[2];
  const a10 = m[4], a11 = m[5], a12 = m[6];
  const a20 = m[8], a21 = m[9], a22 = m[10];

  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;

  let det = a00 * b01 + a01 * b11 + a02 * b21;
  if (Math.abs(det) < 1e-8) det = 1;
  det = 1.0 / det;

  // Store (A^-1)^T in column-major order for GLSL mat3 (verified N^T * A = I)
  const out = new Float32Array(9);
  out[0] = b01 * det;
  out[1] = b11 * det;
  out[2] = b21 * det;
  out[3] = (-a22 * a01 + a02 * a21) * det;
  out[4] = (a22 * a00 - a02 * a20) * det;
  out[5] = (-a21 * a00 + a01 * a20) * det;
  out[6] = (a12 * a01 - a02 * a11) * det;
  out[7] = (-a12 * a00 + a02 * a10) * det;
  out[8] = (a11 * a00 - a01 * a10) * det;
  return out;
}

// Geometry builders (interleaved pos[3], norm[3], uv[2])
function createBoxGeometry(uScale = 1, vScale = 1) {
  const u = uScale, v = vScale;
  const verts = [
    // +Z
    -0.5,-0.5, 0.5,  0,0,1,  0,v,
     0.5,-0.5, 0.5,  0,0,1,  u,v,
     0.5, 0.5, 0.5,  0,0,1,  u,0,
    -0.5,-0.5, 0.5,  0,0,1,  0,v,
     0.5, 0.5, 0.5,  0,0,1,  u,0,
    -0.5, 0.5, 0.5,  0,0,1,  0,0,
    // -Z
     0.5,-0.5,-0.5,  0,0,-1, 0,v,
    -0.5,-0.5,-0.5,  0,0,-1, u,v,
    -0.5, 0.5,-0.5,  0,0,-1, u,0,
     0.5,-0.5,-0.5,  0,0,-1, 0,v,
    -0.5, 0.5,-0.5,  0,0,-1, u,0,
     0.5, 0.5,-0.5,  0,0,-1, 0,0,
    // +X
     0.5,-0.5, 0.5,  1,0,0,  0,v,
     0.5,-0.5,-0.5,  1,0,0,  u,v,
     0.5, 0.5,-0.5,  1,0,0,  u,0,
     0.5,-0.5, 0.5,  1,0,0,  0,v,
     0.5, 0.5,-0.5,  1,0,0,  u,0,
     0.5, 0.5, 0.5,  1,0,0,  0,0,
    // -X
    -0.5,-0.5,-0.5, -1,0,0,  0,v,
    -0.5,-0.5, 0.5, -1,0,0,  u,v,
    -0.5, 0.5, 0.5, -1,0,0,  u,0,
    -0.5,-0.5,-0.5, -1,0,0,  0,v,
    -0.5, 0.5, 0.5, -1,0,0,  u,0,
    -0.5, 0.5,-0.5, -1,0,0,  0,0,
    // +Y
    -0.5, 0.5, 0.5,  0,1,0,  0,v,
     0.5, 0.5, 0.5,  0,1,0,  u,v,
     0.5, 0.5,-0.5,  0,1,0,  u,0,
    -0.5, 0.5, 0.5,  0,1,0,  0,v,
     0.5, 0.5,-0.5,  0,1,0,  u,0,
    -0.5, 0.5,-0.5,  0,1,0,  0,0,
    // -Y
    -0.5,-0.5,-0.5,  0,-1,0, 0,v,
     0.5,-0.5,-0.5,  0,-1,0, u,v,
     0.5,-0.5, 0.5,  0,-1,0, u,0,
    -0.5,-0.5,-0.5,  0,-1,0, 0,v,
     0.5,-0.5, 0.5,  0,-1,0, u,0,
    -0.5,-0.5, 0.5,  0,-1,0, 0,0,
  ];
  return new Float32Array(verts);
}

function createCylinderGeometry(segments = 14) {
  const verts = [];
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const x0 = Math.cos(a0) * 0.5, z0 = Math.sin(a0) * 0.5;
    const x1 = Math.cos(a1) * 0.5, z1 = Math.sin(a1) * 0.5;
    const nx0 = Math.cos(a0), nz0 = Math.sin(a0);
    const nx1 = Math.cos(a1), nz1 = Math.sin(a1);
    const u0 = i / segments, u1 = (i + 1) / segments;

    // Side quad (CCW outward winding)
    verts.push(
      x0, -0.5, z0, nx0, 0, nz0, u0, 1,
      x1,  0.5, z1, nx1, 0, nz1, u1, 0,
      x1, -0.5, z1, nx1, 0, nz1, u1, 1,
      x0, -0.5, z0, nx0, 0, nz0, u0, 1,
      x0,  0.5, z0, nx0, 0, nz0, u0, 0,
      x1,  0.5, z1, nx1, 0, nz1, u1, 0
    );
    // Top cap
    verts.push(
      0, 0.5, 0, 0, 1, 0, 0.5, 0.5,
      x1, 0.5, z1, 0, 1, 0, 0.5 + x1, 0.5 + z1,
      x0, 0.5, z0, 0, 1, 0, 0.5 + x0, 0.5 + z0
    );
  }
  return new Float32Array(verts);
}

function createPlaneGeometry(uTile = 1, vTile = 1) {
  return new Float32Array([
    -0.5, 0,  0.5, 0, 1, 0, 0, vTile,
     0.5, 0,  0.5, 0, 1, 0, uTile, vTile,
     0.5, 0, -0.5, 0, 1, 0, uTile, 0,
    -0.5, 0,  0.5, 0, 1, 0, 0, vTile,
     0.5, 0, -0.5, 0, 1, 0, uTile, 0,
    -0.5, 0, -0.5, 0, 1, 0, 0, 0,
  ]);
}

export class HorrorEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!this.gl) {
      throw new Error('WebGL2 is required to run Experiment: Nox.');
    }
    this.gl.enable(this.gl.DEPTH_TEST);
    this.gl.enable(this.gl.CULL_FACE);
    this.gl.enable(this.gl.BLEND);
    this.gl.blendFunc(this.gl.SRC_ALPHA, this.gl.ONE_MINUS_SRC_ALPHA);

    this.program = this._createProgram(VS_SOURCE, FS_SOURCE);
    this.u = this._getUniforms();
    this.meshes = {
      box: this._uploadMesh(createBoxGeometry(1, 1)),
      cylinder: this._uploadMesh(createCylinderGeometry(14)),
      floorPlane: this._uploadMesh(createPlaneGeometry(24, 24)),
    };
    this.staticBatches = [];
    this.lights = [];
    this.resize();
  }

  _compile(type, src) {
    const gl = this.gl;
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  _createProgram(vs, fs) {
    const gl = this.gl;
    const p = gl.createProgram();
    gl.attachShader(p, this._compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, this._compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p));
    }
    return p;
  }

  _getUniforms() {
    const gl = this.gl;
    const names = [
      'uProj', 'uView', 'uModel', 'uNormalMat',
      'uTex', 'uTint', 'uEmissive', 'uAlpha', 'uSpecPower',
      'uCamPos', 'uFlashPos', 'uFlashDir', 'uFlashIntensity',
      'uFlashInnerCos', 'uFlashOuterCos', 'uFlashRange',
      'uFogColor', 'uAmbientColor', 'uFogDensity', 'uNoxLevel', 'uTime',
      'uScanOrigin', 'uScanRadius', 'uScanAlpha',
      'uNumLights', 'uLightPos', 'uLightColor', 'uLightRadius'
    ];
    const loc = {};
    for (const n of names) loc[n] = gl.getUniformLocation(this.program, n);
    return loc;
  }

  _uploadMesh(data) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = 8 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 24);
    gl.bindVertexArray(null);
    return { vao, count: data.length / 8 };
  }

  // Batch static level geometry by texture for blazing 60fps performance
  buildStaticBatch(boxes, textureName) {
    const base = createBoxGeometry(1, 1);
    const floats = new Float32Array(boxes.length * base.length);
    let offset = 0;
    for (const b of boxes) {
      for (let i = 0; i < base.length; i += 8) {
        floats[offset++] = base[i] * b.sx + b.x;
        floats[offset++] = base[i + 1] * b.sy + b.y;
        floats[offset++] = base[i + 2] * b.sz + b.z;
        floats[offset++] = base[i + 3];
        floats[offset++] = base[i + 4];
        floats[offset++] = base[i + 5];
        floats[offset++] = base[i + 6] * (b.uScale || 1);
        floats[offset++] = base[i + 7] * (b.vScale || 1);
      }
    }
    const mesh = this._uploadMesh(floats);
    this.staticBatches.push({ mesh, textureName });
  }

  clearStaticBatches() {
    this.staticBatches = [];
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.aspect = this.canvas.width / Math.max(1, this.canvas.height);
  }

  beginFrame(state) {
    const gl = this.gl;
    this.resize();
    const fogCol = state.fogColor || [0.015, 0.022, 0.018];
    const bgR = fogCol[0] * 0.8 + state.noxLevel * 0.06;
    const bgG = fogCol[1] * 0.8 + state.noxLevel * 0.12;
    const bgB = fogCol[2] * 0.8 + state.noxLevel * 0.02;
    gl.clearColor(bgR, bgG, bgB, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(this.program);

    const proj = mat4Perspective(state.fov || 1.18, this.aspect, 0.08, 65.0);
    const view = mat4LookAt(state.camPos, state.camTarget, [0, 1, 0]);
    gl.uniformMatrix4fv(this.u.uProj, false, proj);
    gl.uniformMatrix4fv(this.u.uView, false, view);

    gl.uniform3fv(this.u.uCamPos, state.camPos);
    gl.uniform3fv(this.u.uFlashPos, state.flashPos);
    gl.uniform3fv(this.u.uFlashDir, state.flashDir);
    gl.uniform1f(this.u.uFlashIntensity, state.flashIntensity);
    gl.uniform1f(this.u.uFlashInnerCos, Math.cos(state.flashInnerAngle || 0.22));
    gl.uniform1f(this.u.uFlashOuterCos, Math.cos(state.flashOuterAngle || 0.48));
    gl.uniform1f(this.u.uFlashRange, state.flashRange || 20.0);

    gl.uniform3fv(this.u.uFogColor, state.fogColor || [0.015, 0.022, 0.018]);
    gl.uniform3fv(this.u.uAmbientColor, state.ambientColor || [0.032, 0.042, 0.036]);
    gl.uniform1f(this.u.uFogDensity, state.fogDensity || 0.075);
    gl.uniform1f(this.u.uNoxLevel, state.noxLevel || 0.0);
    gl.uniform1f(this.u.uTime, state.time || 0);

    gl.uniform3fv(this.u.uScanOrigin, state.scanOrigin || [0, 0, 0]);
    gl.uniform1f(this.u.uScanRadius, state.scanRadius || 0);
    gl.uniform1f(this.u.uScanAlpha, state.scanAlpha || 0);

    // Pack point lights (max 16 closest to player)
    const lights = state.lights || [];
    const sorted = lights
      .map((l) => ({
        l,
        d2:
          (l.pos[0] - state.camPos[0]) ** 2 +
          (l.pos[1] - state.camPos[1]) ** 2 +
          (l.pos[2] - state.camPos[2]) ** 2,
      }))
      .sort((a, b) => a.d2 - b.d2)
      .slice(0, 16);

    const posArr = new Float32Array(16 * 3);
    const colArr = new Float32Array(16 * 3);
    const radArr = new Float32Array(16);
    for (let i = 0; i < sorted.length; i++) {
      const l = sorted[i].l;
      posArr[i * 3] = l.pos[0];
      posArr[i * 3 + 1] = l.pos[1];
      posArr[i * 3 + 2] = l.pos[2];
      colArr[i * 3] = l.color[0];
      colArr[i * 3 + 1] = l.color[1];
      colArr[i * 3 + 2] = l.color[2];
      radArr[i] = l.radius;
    }
    gl.uniform1i(this.u.uNumLights, sorted.length);
    gl.uniform3fv(this.u.uLightPos, posArr);
    gl.uniform3fv(this.u.uLightColor, colArr);
    gl.uniform1fv(this.u.uLightRadius, radArr);

    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(this.u.uTex, 0);
  }

  drawMesh(mesh, texture, modelMat, opts = {}) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniformMatrix4fv(this.u.uModel, false, modelMat);
    gl.uniformMatrix3fv(this.u.uNormalMat, false, normalMatFromModel(modelMat));
    gl.uniform3fv(this.u.uTint, opts.tint || [1, 1, 1]);
    gl.uniform3fv(this.u.uEmissive, opts.emissive || [0, 0, 0]);
    gl.uniform1f(this.u.uAlpha, opts.alpha !== undefined ? opts.alpha : 1.0);
    gl.uniform1f(this.u.uSpecPower, opts.specPower || 28.0);

    if (opts.noCull) gl.disable(gl.CULL_FACE);
    if (opts.noDepthWrite) gl.depthMask(false);

    gl.bindVertexArray(mesh.vao);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);

    if (opts.noDepthWrite) gl.depthMask(true);
    if (opts.noCull) gl.enable(gl.CULL_FACE);
  }

  drawStaticBatches(textures) {
    const ident = mat4Identity();
    for (const b of this.staticBatches) {
      this.drawMesh(b.mesh, textures[b.textureName], ident, { specPower: 32.0 });
    }
  }

  // Helper to draw articulated 3D Apex Legends character models
  drawLegendModel(textures, type, x, y, z, yaw, walkPhase, extra = {}) {
    const white = textures.white;
    const death = extra.deathProgress || 0;
    const hitFlash = extra.hitFlash || 0;
    const empStun = extra.empStun || 0;
    const blind = extra.blind || 0;
    const aliveScale = Math.max(0, 1 - death);

    const bob = death > 0 ? 0 : Math.abs(Math.sin(walkPhase)) * 0.08;
    const swing = death > 0 ? 0 : Math.sin(walkPhase) * 0.35;
    const jitterX = empStun > 0 ? (Math.random() - 0.5) * 0.09 : 0;
    const jitterZ = empStun > 0 ? (Math.random() - 0.5) * 0.09 : 0;

    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const alpha = extra.alpha !== undefined ? extra.alpha : 1.0;

    // Collapse backward onto the floor when killed
    const fallAngle = death * (Math.PI * 0.48);
    const cf = Math.cos(fallAngle);
    const sf = Math.sin(fallAngle);

    // Local-to-world placement helper
    const part = (mesh, lx, ly, lz, sx, sy, sz, tint, emissive = [0, 0, 0], rx = 0, rz = 0) => {
      // Rotate local (ly, lz) around X for collapse animation
      const lyR = ly * cf + lz * sf;
      const lzR = -ly * sf + lz * cf;

      const wx = x + jitterX + lx * c + lzR * s;
      const wz = z + jitterZ - lx * s + lzR * c;
      const wy = Math.max(0.11, y + lyR + bob - death * 0.06);

      // Blend hit flash, EMP shock, or dim emissives on death
      let em0 = emissive[0] * aliveScale;
      let em1 = emissive[1] * aliveScale;
      let em2 = emissive[2] * aliveScale;
      if (hitFlash > 0) {
        const f = hitFlash * 2.2;
        em0 += 1.0 * f;
        em1 += 0.25 * f;
        em2 += 0.15 * f;
      }
      if (empStun > 0) {
        const arc = 0.45 + 0.55 * Math.random();
        em0 += 0.12 * arc;
        em1 += 0.65 * arc;
        em2 += 1.15 * arc;
      } else if (blind > 0) {
        em0 += 0.45;
        em1 += 0.42;
        em2 += 0.28;
      }

      const m = mat4TRS(wx, wy, wz, rx - fallAngle, yaw, rz, sx, sy, sz);
      this.drawMesh(mesh, white, m, { tint, emissive: [em0, em1, em2], alpha, specPower: 18 });
    };

    if (type === 'caustic') {
      // Broad trenchcoat & bulky bio-hazard scientist
      part(this.meshes.box, -0.22, 0.42, 0, 0.24, 0.84, 0.28, [0.16, 0.2, 0.14], [0, 0, 0], swing * 0.4);
      part(this.meshes.box,  0.22, 0.42, 0, 0.24, 0.84, 0.28, [0.16, 0.2, 0.14], [0, 0, 0], -swing * 0.4);
      // Heavy coat torso
      part(this.meshes.box, 0, 1.24, 0, 0.78, 0.92, 0.46, [0.22, 0.26, 0.18]);
      // Shoulder pads
      part(this.meshes.box, -0.48, 1.54, 0, 0.24, 0.26, 0.38, [0.35, 0.32, 0.12]);
      part(this.meshes.box,  0.48, 1.54, 0, 0.24, 0.26, 0.38, [0.35, 0.32, 0.12]);
      // Arms
      part(this.meshes.box, -0.5, 1.12, 0.12, 0.2, 0.72, 0.22, [0.18, 0.21, 0.16], [0, 0, 0], -0.4 + swing * 0.5);
      part(this.meshes.box,  0.5, 1.12, 0.18, 0.2, 0.72, 0.22, [0.18, 0.21, 0.16], [0, 0, 0], -0.7 - swing * 0.5);
      // Glowing Nox canister in right hand
      part(this.meshes.cylinder, 0.52, 0.92, 0.46, 0.2, 0.38, 0.2, [0.3, 0.6, 0.1], [0.45, 0.95, 0.1]);
      // Chest respirator canisters
      part(this.meshes.cylinder, -0.15, 1.32, 0.26, 0.14, 0.26, 0.14, [0.2, 0.35, 0.12], [0.18, 0.45, 0.05]);
      part(this.meshes.cylinder,  0.15, 1.32, 0.26, 0.14, 0.26, 0.14, [0.2, 0.35, 0.12], [0.18, 0.45, 0.05]);
      // Head & Gas Mask
      part(this.meshes.box, 0, 1.9, 0.02, 0.42, 0.44, 0.42, [0.18, 0.19, 0.17]);
      part(this.meshes.cylinder, 0, 1.8, 0.24, 0.24, 0.18, 0.22, [0.12, 0.14, 0.12]);
      // Glowing eerie yellow-green goggles
      part(this.meshes.box, -0.1, 1.94, 0.24, 0.12, 0.08, 0.05, [1, 1, 0.5], [0.95, 1.0, 0.15]);
      part(this.meshes.box,  0.1, 1.94, 0.24, 0.12, 0.08, 0.05, [1, 1, 0.5], [0.95, 1.0, 0.15]);
    } else if (type === 'revenant') {
      // Tall, gaunt, twitchy simulacrum assassin
      const twitch = death > 0 ? 0 : Math.sin(walkPhase * 3.7) * 0.12;
      // Thin metallic legs
      part(this.meshes.box, -0.16, 0.5, 0, 0.12, 1.0, 0.14, [0.28, 0.27, 0.26], [0, 0, 0], swing * 0.7);
      part(this.meshes.box,  0.16, 0.5, 0, 0.12, 1.0, 0.14, [0.28, 0.27, 0.26], [0, 0, 0], -swing * 0.7);
      // Skeletal chassis & red loincloth/scarf
      part(this.meshes.box, 0, 1.34, 0, 0.44, 0.76, 0.24, [0.3, 0.29, 0.28]);
      part(this.meshes.box, 0, 0.92, 0.14, 0.24, 0.56, 0.06, [0.65, 0.09, 0.08]);
      part(this.meshes.box, 0, 1.68, 0.04, 0.52, 0.16, 0.3, [0.62, 0.08, 0.08]);
      // Long razor arms reaching forward
      part(this.meshes.box, -0.34, 1.32, 0.24, 0.1, 0.88, 0.1, [0.32, 0.3, 0.28], [0, 0, 0], -1.0 + swing * 0.5);
      part(this.meshes.box,  0.34, 1.32, 0.24, 0.1, 0.88, 0.1, [0.32, 0.3, 0.28], [0, 0, 0], -1.0 - swing * 0.5);
      // Glowing blade-hand accent
      part(this.meshes.box, -0.34, 1.18, 0.68, 0.05, 0.06, 0.34, [0.9, 0.2, 0.1], [0.8, 0.1, 0.05]);
      part(this.meshes.box,  0.34, 1.18, 0.68, 0.05, 0.06, 0.34, [0.9, 0.2, 0.1], [0.8, 0.1, 0.05]);
      // Death-mask skull head + red bandana hood
      part(this.meshes.box, 0, 2.02, 0.06, 0.3, 0.38, 0.32, [0.78, 0.75, 0.7], [0, 0, 0], 0, twitch);
      part(this.meshes.box, 0, 2.18, 0.02, 0.36, 0.14, 0.36, [0.65, 0.08, 0.07], [0, 0, 0], 0, twitch);
      // Piercing crimson eyes
      part(this.meshes.box, -0.07, 2.04, 0.23, 0.08, 0.05, 0.04, [1, 0.2, 0.2], [1.6, 0.08, 0.05]);
      part(this.meshes.box,  0.07, 2.04, 0.23, 0.08, 0.05, 0.04, [1, 0.2, 0.2], [1.6, 0.08, 0.05]);
    } else if (type === 'bloodhound') {
      // Tactical hunter with wide-brimmed helm & glowing red Beast-of-the-Hunt visor
      part(this.meshes.box, -0.18, 0.44, 0, 0.19, 0.88, 0.22, [0.2, 0.16, 0.14], [0, 0, 0], swing * 0.6);
      part(this.meshes.box,  0.18, 0.44, 0, 0.19, 0.88, 0.22, [0.2, 0.16, 0.14], [0, 0, 0], -swing * 0.6);
      // Cloak & tactical armor
      part(this.meshes.box, 0, 1.24, 0, 0.58, 0.84, 0.36, [0.34, 0.12, 0.1]);
      part(this.meshes.box, -0.38, 1.54, 0, 0.2, 0.22, 0.32, [0.16, 0.16, 0.18]);
      part(this.meshes.box,  0.38, 1.54, 0, 0.2, 0.22, 0.32, [0.16, 0.16, 0.18]);
      // Arms
      part(this.meshes.box, -0.4, 1.15, 0.12, 0.16, 0.68, 0.18, [0.22, 0.18, 0.16], [0, 0, 0], -0.4 + swing * 0.5);
      part(this.meshes.box,  0.4, 1.15, 0.12, 0.16, 0.68, 0.18, [0.22, 0.18, 0.16], [0, 0, 0], -0.6 - swing * 0.5);
      // Raven axe glow in hand
      part(this.meshes.box, 0.42, 1.0, 0.46, 0.08, 0.42, 0.16, [0.8, 0.15, 0.1], [0.9, 0.12, 0.05]);
      // Iconic wide-brimmed hunter helmet
      part(this.meshes.box, 0, 1.84, 0.02, 0.38, 0.38, 0.38, [0.2, 0.19, 0.18]);
      part(this.meshes.cylinder, 0, 2.02, 0.02, 0.72, 0.07, 0.72, [0.16, 0.13, 0.12]);
      // Glowing crimson hunter goggles + pulse
      const glow = extra.hunting ? 2.0 : 1.2;
      part(this.meshes.box, -0.09, 1.86, 0.22, 0.11, 0.08, 0.05, [1, 0.2, 0.1], [glow, 0.12, 0.06]);
      part(this.meshes.box,  0.09, 1.86, 0.22, 0.11, 0.08, 0.05, [1, 0.2, 0.1], [glow, 0.12, 0.06]);
    } else if (type === 'wattson') {
      // Corrupted Electric Phantom Wattson
      part(this.meshes.box, 0, 1.15, 0, 0.48, 1.1, 0.32, [0.18, 0.34, 0.46], [0.06, 0.24, 0.42]);
      // Insulated hood + pylon pack on back
      part(this.meshes.box, 0, 1.84, 0, 0.36, 0.38, 0.36, [0.2, 0.38, 0.52], [0.08, 0.25, 0.42]);
      part(this.meshes.cylinder, 0, 1.4, -0.26, 0.18, 0.72, 0.18, [0.25, 0.55, 0.75], [0.2, 0.75, 1.2]);
      // Blinding cyan eyes
      part(this.meshes.box, -0.08, 1.86, 0.19, 0.08, 0.06, 0.04, [0.7, 0.98, 1], [0.5, 1.5, 2.0]);
      part(this.meshes.box,  0.08, 1.86, 0.19, 0.08, 0.06, 0.04, [0.7, 0.98, 1], [0.5, 1.5, 2.0]);
    }

    // Crackling electric stun arcs around EMP-stunned Legends
    if (empStun > 0 && death <= 0) {
      for (let i = 0; i < 3; i++) {
        const ang = (walkPhase * 5 + i * 2.1) % (Math.PI * 2);
        const ax = Math.cos(ang) * 0.46;
        const az = Math.sin(ang) * 0.46;
        const ay = 0.8 + i * 0.42;
        part(this.meshes.box, ax, ay, az, 0.06, 0.24, 0.06, [0.6, 0.95, 1.0], [0.4, 1.4, 2.0], ang, ang * 0.7);
      }
    }
  }

  // First-person 3D Wingman Heavy Revolver viewmodel rendered in foreground
  drawWingmanViewmodel(textures, camPos, yaw, pitch, opts = {}) {
    const gl = this.gl;
    gl.clear(gl.DEPTH_BUFFER_BIT);

    const white = textures.white;
    const recoil = opts.recoil || 0;
    const muzzleFlash = opts.muzzleFlash || 0;
    const swayX = opts.swayX || 0;
    const swayY = opts.swayY || 0;
    const ammo = opts.ammo || 0;

    // Camera basis vectors (right, up, forward)
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    const rx = cy, ry = 0, rz = sy;
    const ux = -sy * sp, uy = cp, uz = cy * sp;
    const fx = sy * cp, fy = sp, fz = -cy * cp;

    // Base hand position in camera space (+right, +up, +forward)
    const baseR = 0.26 + swayX;
    const baseU = -0.22 + swayY + recoil * 0.05;
    const baseF = 0.48 - recoil * 0.09;

    const gunPitch = pitch + recoil * 0.44;
    const gunYaw = -yaw;

    // Place a local gun part (lx=right, ly=up, lz=forward from grip pivot)
    const gp = Math.cos(gunPitch), gsp = Math.sin(gunPitch);
    const gFx = sy * gp, gFy = gsp, gFz = -cy * gp;
    const gUx = -sy * gsp, gUy = gp, gUz = cy * gsp;

    const originX = camPos[0] + rx * baseR + ux * baseU + fx * baseF;
    const originY = camPos[1] + ry * baseR + uy * baseU + fy * baseF;
    const originZ = camPos[2] + rz * baseR + uz * baseU + fz * baseF;

    const gPart = (mesh, lx, ly, lz, sx, syS, sz, tint, emissive = [0, 0, 0], localRx = 0, localRz = 0) => {
      const wx = originX + rx * lx + gUx * ly + gFx * lz;
      const wy = originY + ry * lx + gUy * ly + gFy * lz;
      const wz = originZ + rz * lx + gUz * ly + gFz * lz;
      const m = mat4TRS(wx, wy, wz, gunPitch + localRx, gunYaw, localRz, sx, syS, sz);
      this.drawMesh(mesh, white, m, { tint, emissive, specPower: 48 });
    };

    // Tactical gloved hand & angled revolver grip
    gPart(this.meshes.box, 0, -0.09, -0.03, 0.052, 0.13, 0.068, [0.13, 0.14, 0.15], [0.02, 0.02, 0.02], -0.28);
    // Heavy angular Wingman lower frame
    gPart(this.meshes.box, 0, 0.0, 0.07, 0.056, 0.072, 0.26, [0.18, 0.2, 0.22], [0.03, 0.035, 0.04]);
    // Iconic tall Wingman upper barrel shroud
    gPart(this.meshes.box, 0, 0.048, 0.11, 0.046, 0.052, 0.30, [0.27, 0.29, 0.31], [0.04, 0.045, 0.05]);
    // Heavy outer muzzle compensator
    gPart(this.meshes.box, 0, 0.032, 0.255, 0.052, 0.075, 0.055, [0.14, 0.15, 0.16], [0.02, 0.02, 0.02]);
    // Signature Apex Wingman revolving cylinder
    gPart(this.meshes.cylinder, 0, 0.015, 0.045, 0.076, 0.095, 0.076, [0.34, 0.32, 0.28], [0.05, 0.045, 0.035], Math.PI / 2, recoil * 1.4);
    // Red-gold Apex side stripe accent
    gPart(this.meshes.box, -0.026, 0.048, 0.12, 0.008, 0.016, 0.20, [0.95, 0.3, 0.15], [0.45, 0.12, 0.05]);
    // Glowing tritium iron sights (rear posts + front blade)
    gPart(this.meshes.box, -0.014, 0.082, -0.02, 0.008, 0.014, 0.014, [0.6, 1.0, 0.3], [0.45, 0.95, 0.18]);
    gPart(this.meshes.box,  0.014, 0.082, -0.02, 0.008, 0.014, 0.014, [0.6, 1.0, 0.3], [0.45, 0.95, 0.18]);
    gPart(this.meshes.box,  0.0,   0.084,  0.24, 0.008, 0.018, 0.014, [1.0, 0.35, 0.15], [1.1, 0.28, 0.1]);

    // Ammo status LED indicator on rear receiver
    const ledCol =
      ammo <= 0
        ? [0.2, 0.04, 0.04]
        : ammo === 1
        ? [1.2, 0.18, 0.1]
        : [0.35, 1.0, 0.25];
    gPart(this.meshes.box, 0, 0.062, -0.042, 0.026, 0.012, 0.008, [1, 1, 1], ledCol);

    // Muzzle flash burst on shot!
    if (muzzleFlash > 0) {
      const s = 0.08 + muzzleFlash * 0.22;
      gPart(this.meshes.box, 0, 0.042, 0.31, s, s * 0.45, s * 0.9, [1.0, 0.85, 0.35], [2.4, 1.6, 0.5], 0, muzzleFlash * 6);
      gPart(this.meshes.box, 0, 0.042, 0.31, s * 0.45, s, s * 0.9, [1.0, 0.92, 0.55], [2.4, 1.8, 0.7], 0, muzzleFlash * 6);
    }
  }
}
