// WebGL renderer: supersampled backing store, procedural canvas textures, fog and sun lighting.
export class Renderer {
  constructor(canvas) {
    this.gl = canvas.getContext('webgl', { antialias: true });
    this.canvas = canvas;
    this.supersample = 2;
    this.resize();
    addEventListener('resize', () => this.resize());
    this.program = this.makeProgram();
    this.textures = { wood: this.makeTexture('wood'), sail: this.makeTexture('sail'), sand: this.makeTexture('sand') };
    this.meshes = new Map();
  }

  resize() {
    const w = Math.min(2560, innerWidth * this.supersample);
    const h = Math.min(1600, innerHeight * this.supersample);
    this.canvas.width = w; this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
  }

  makeProgram() {
    const gl = this.gl;
    const vs = `attribute vec3 p; attribute vec3 n; attribute vec2 uv; attribute vec3 c;
      uniform mat4 mvp; uniform mat4 model; uniform float time; uniform float wave;
      varying vec3 vN; varying vec2 vUv; varying vec3 vC; varying float vFog;
      void main(){ vec3 pos = p;
        if (wave > 0.5) { pos.y += sin(pos.x*0.08 + time*1.3)*0.35 + cos(pos.z*0.06 + time*0.9)*0.3; }
        vec4 wp = model * vec4(pos,1.0);
        vN = mat3(model) * n; vUv = uv; vC = c;
        vec4 clip = mvp * wp; vFog = clip.w;
        gl_Position = clip; }`;
    const fs = `precision mediump float;
      varying vec3 vN; varying vec2 vUv; varying vec3 vC; varying float vFog;
      uniform sampler2D tex; uniform float useTex; uniform vec3 sunDir; uniform vec3 fogColor;
      void main(){ vec3 base = vC;
        if (useTex > 0.5) base *= texture2D(tex, vUv).rgb * 1.6;
        float diff = max(dot(normalize(vN), normalize(sunDir)), 0.0);
        vec3 col = base * (0.38 + 0.75 * diff);
        float f = clamp((vFog - 60.0) / 420.0, 0.0, 1.0);
        gl_FragColor = vec4(mix(col, fogColor, f * 0.85), 1.0); }`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr); gl.useProgram(pr);
    this.loc = {};
    for (const name of ['p', 'n', 'uv', 'c']) this.loc[name] = gl.getAttribLocation(pr, name);
    for (const name of ['mvp', 'model', 'time', 'wave', 'tex', 'useTex', 'sunDir', 'fogColor']) this.loc[name] = gl.getUniformLocation(pr, name);
    gl.enable(gl.DEPTH_TEST);
    return pr;
  }

  makeTexture(kind) {
    const gl = this.gl;
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const g = cv.getContext('2d');
    if (kind === 'wood') {
      g.fillStyle = '#8a5a30'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) { g.fillStyle = y % 64 ? '#7c4f28' : '#96683a'; g.fillRect(0, y, 256, 30); }
      g.fillStyle = 'rgba(40,20,5,0.5)';
      for (let i = 0; i < 300; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 8, 2);
    } else if (kind === 'sail') {
      g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(190,170,130,0.6)';
      for (let x = 0; x < 256; x += 42) g.fillRect(x, 0, 3, 256);
      g.fillStyle = '#20303c'; g.beginPath(); g.arc(128, 110, 34, 0, 7); g.fill();
      g.fillStyle = '#f4ecd8'; g.fillRect(112, 150, 32, 10);
    } else {
      g.fillStyle = '#e6cf96'; g.fillRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(170,140,80,0.5)';
      for (let i = 0; i < 500; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  mesh(key, build) {
    if (!this.meshes.has(key)) {
      const data = build();
      const gl = this.gl;
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      this.meshes.set(key, { buf, count: data.length / 11 });
    }
    return this.meshes.get(key);
  }

  draw(mesh, model, mvp, opts = {}) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    const stride = 44;
    gl.enableVertexAttribArray(this.loc.p); gl.vertexAttribPointer(this.loc.p, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.loc.n); gl.vertexAttribPointer(this.loc.n, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(this.loc.uv); gl.vertexAttribPointer(this.loc.uv, 2, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(this.loc.c); gl.vertexAttribPointer(this.loc.c, 3, gl.FLOAT, false, stride, 32);
    gl.uniformMatrix4fv(this.loc.model, false, model);
    gl.uniformMatrix4fv(this.loc.mvp, false, mvp);
    gl.uniform1f(this.loc.wave, opts.wave ? 1 : 0);
    gl.uniform1f(this.loc.useTex, opts.tex ? 1 : 0);
    if (opts.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.textures[opts.tex]); gl.uniform1i(this.loc.tex, 0); }
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  frame(time, fogColor) {
    const gl = this.gl;
    gl.clearColor(fogColor[0], fogColor[1], fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(this.loc.time, time);
    gl.uniform3f(this.loc.sunDir, -0.45, 0.8, 0.35);
    gl.uniform3f(this.loc.fogColor, fogColor[0], fogColor[1], fogColor[2]);
  }
}

export function mat4Identity() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); }
export function mat4Multiply(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
export function mat4Perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), o = new Float32Array(16);
  o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far);
  return o;
}
export function mat4LookAt(eye, target, up) {
  const z = norm3(sub3(eye, target)), x = norm3(cross3(up, z)), y = cross3(z, x);
  const o = mat4Identity();
  o[0] = x[0]; o[4] = x[1]; o[8] = x[2];
  o[1] = y[0]; o[5] = y[1]; o[9] = y[2];
  o[2] = z[0]; o[6] = z[1]; o[10] = z[2];
  o[12] = -dot3(x, eye); o[13] = -dot3(y, eye); o[14] = -dot3(z, eye);
  return o;
}
export function mat4Model(x, y, z, yaw, pitch = 0, roll = 0, s = 1) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const o = mat4Identity();
  o[0] = cy * cr * s; o[1] = sp * sr * s; o[2] = -sy * cr * s;
  o[4] = -cy * sr * s; o[5] = cp * cr * s; o[6] = sy * sr * s;
  o[8] = sy * cp * s; o[9] = -sp * s; o[10] = cy * cp * s;
  o[12] = x; o[13] = y; o[14] = z;
  return o;
}
function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm3(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
