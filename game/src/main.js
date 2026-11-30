// Tidebound Corsair: game loop with fixed-timestep sailing, cannon combat and trading.
import { Renderer, mat4Perspective, mat4LookAt, mat4Multiply, mat4Model } from './renderer.js';
import { buildSea, buildIsland, buildPort, buildShip, buildSails, buildTreasure, buildBall, buildArc } from './world.js';
import { STEP, makeShip, stepShip, fireBroadside, stepBall, steerToward } from './sailing.js';
import { updatePanels, showBanner, showToast } from './hud.js';
import { cannonSound, splashSound, coinSound, seaLoop } from './audio.js';

const canvas = document.getElementById('sea');
const renderer = new Renderer(canvas);
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const ISLANDS = [
  { x: -260, z: -320, name: 'Port Sable', port: true, palms: [[8, 4], [-10, 6], [4, -12]] },
  { x: 240, z: -180, name: 'Gullrock', palms: [[6, 8], [-8, -6]] },
  { x: 120, z: 300, name: 'Palmshade', palms: [[10, 2], [-6, 10], [0, -10], [12, -8]] },
  { x: -340, z: 180, name: 'Wreck Reef', palms: [[5, 5]] },
  { x: 380, z: 240, name: 'Saltspire', palms: [[-7, 3], [9, -5]] },
  { x: -80, z: -40, name: 'Turtle Cay', palms: [[4, 6], [-9, -2]] },
];

function freshState() {
  return {
    player: makeShip(0, 120, 2.6),
    enemies: [makeShip(90, -60, 3.6, { ai: true, hull: 80 }), makeShip(-160, -240, 1.2, { ai: true, hull: 90 })],
    balls: [], treasures: [{ x: 132, z: 292, taken: false }, { x: -332, z: 172, taken: false }],
    wind: { dir: 2.2, strength: 1 }, point: { name: 'Beam reach', factor: 1 },
    islands: ISLANDS, objective: 'Reach Port Sable — press E to dock',
    started: false, wave: 1, time: 0, sunk: 0,
  };
}
let state = freshState();
const keys = {};
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Enter' && !state.started) { state.started = true; seaLoop(); document.getElementById('title-card').style.display = 'none'; showBanner('FAIR WINDS, CAPTAIN'); }
  if (e.code === 'KeyR') { state = freshState(); state.started = true; document.getElementById('title-card').style.display = 'none'; showBanner('BACK TO SEA'); }
  if (e.code === 'Space') { e.preventDefault(); tryFire(); }
  if (e.code === 'KeyE') tryDock();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('mousedown', () => { if (state.started) tryFire(); });

function nearestEnemy() {
  let best = null, bd = 1e9;
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.x - state.player.x, e.z - state.player.z);
    if (d < bd) { bd = d; best = e; }
  }
  return { enemy: best, dist: bd };
}

function tryFire() {
  const p = state.player;
  if (!state.started || p.reload > 0) return;
  const { enemy } = nearestEnemy();
  let side = 1;
  if (enemy) {
    const rel = Math.atan2(enemy.x - p.x, enemy.z - p.z) - p.heading;
    side = Math.sin(rel) >= 0 ? 1 : -1;
  }
  state.balls.push(...fireBroadside(p, side));
  cannonSound();
}

function tryDock() {
  const p = state.player;
  for (const isl of ISLANDS) {
    if (!isl.port) continue;
    if (Math.hypot(isl.x - p.x, isl.z - p.z) < 70) {
      const sold = p.cargo * 18;
      p.gold += sold; p.cargo = 0;
      if (p.gold >= 60 && p.crew < 16) { p.gold -= 60; p.crew += 2; }
      p.hull = Math.min(100, p.hull + 30);
      p.cargo = 6;
      showToast(`Docked at ${isl.name}: sold rum +${sold} gold, crew ${p.crew}, hull repaired`);
      coinSound();
      state.objective = 'Hunt corsairs and gather treasure';
      return;
    }
  }
  showToast('No port in reach — sail to Port Sable');
}

function step(dt) {
  state.time += dt;
  state.wind.dir = 2.2 + Math.sin(state.time * 0.05) * 0.7;
  state.wind.strength = 0.85 + 0.3 * Math.sin(state.time * 0.11 + 2);
  const p = state.player;
  const input = {
    rudder: (keys.KeyA ? -1 : 0) + (keys.KeyD ? 1 : 0),
    trim: (keys.KeyW ? 1 : 0) + (keys.KeyS ? -1 : 0),
  };
  state.point = stepShip(p, input, state.wind, dt);
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(p.x - e.x, p.z - e.z);
    const rudder = steerToward(e, p.x, p.z, dt, ISLANDS[0]);
    stepShip(e, { rudder, trim: 0.2 }, state.wind, dt);
    if (d < 120 && e.reload <= 0 && state.started) {
      const rel = Math.atan2(p.x - e.x, p.z - e.z) - e.heading;
      state.balls.push(...fireBroadside(e, Math.sin(rel) >= 0 ? 1 : -1));
      cannonSound();
    }
  }
  state.balls = state.balls.filter((b) => {
    const flying = stepBall(b, dt);
    if (!flying) { splashSound(); return false; }
    const targets = b.from === p ? state.enemies : [p];
    for (const t of targets) {
      if (t.alive && Math.hypot(b.x - t.x, b.z - t.z) < 9 && b.y < 9) {
        t.hull -= 14;
        if (t.hull <= 0 && t !== p) {
          t.alive = false; state.sunk++;
          p.gold += 90; coinSound();
          showBanner(`CORSAIR SUNK — ${state.sunk} DOWN`);
          state.enemies.push(makeShip(p.x + 320, p.z - 260, 3, { ai: true, hull: 80 + state.sunk * 15 }));
        }
        if (t === p && p.hull <= 0) { showBanner('THE SEA CLAIMS YOU — PRESS R'); state.started = false; }
        return false;
      }
    }
    return true;
  });
  for (const t of state.treasures) {
    if (!t.taken && Math.hypot(t.x - p.x, t.z - p.z) < 26) {
      t.taken = true; p.gold += 150; coinSound();
      showToast('Treasure hauled aboard: +150 gold');
    }
  }
  for (const isl of ISLANDS) {
    const d = Math.hypot(isl.x - p.x, isl.z - p.z);
    if (d < 30) { p.x += (p.x - isl.x) / d * 2; p.z += (p.z - isl.z) / d * 2; p.speed *= 0.6; }
  }
}

const meshes = {
  sea: renderer.mesh('sea', buildSea),
  island: renderer.mesh('island', () => buildIsland([[8, 4], [-10, 6], [4, -12], [12, -8]])),
  port: renderer.mesh('port', buildPort),
  ship: renderer.mesh('ship', () => buildShip([0.42, 0.26, 0.14], [0.96, 0.92, 0.82])),
  sails: renderer.mesh('sails', buildSails),
  enemy: renderer.mesh('enemy', () => buildShip([0.2, 0.18, 0.22], [0.55, 0.14, 0.12])),
  treasure: renderer.mesh('treasure', buildTreasure),
  ball: renderer.mesh('ball', buildBall),
  arc: renderer.mesh('arc', buildArc),
};

function drawShip(ship, mesh, viewProj, t) {
  const bob = Math.sin(t * 1.1 + ship.phase) * 0.35;
  const roll = Math.sin(t * 0.9 + ship.phase) * 0.03 + ship.speed * 0.0012;
  const model = mat4Model(ship.x, 0.4 + bob, ship.z, ship.heading, 0, roll);
  renderer.draw(mesh, model, viewProj, { tex: 'wood' });
  renderer.draw(meshes.sails, model, viewProj, { tex: 'sail' });
}

function render() {
  const p = state.player;
  const aspect = canvas.width / canvas.height;
  const proj = mat4Perspective(1.05, aspect, 0.5, 1400);
  let eye, target;
  if (shotMode === 'cover') {
    eye = [p.x - Math.sin(p.heading) * 38 + Math.cos(p.heading) * 26, 13, p.z - Math.cos(p.heading) * 38 - Math.sin(p.heading) * 26];
    target = [p.x + Math.sin(p.heading) * 34, 5, p.z + Math.cos(p.heading) * 34];
  } else if (shotMode === 'port') {
    eye = [p.x - 30, 22, p.z + 44]; target = [-260, 6, -320];
  } else if (shotMode === 'battle') {
    eye = [p.x - Math.cos(p.heading) * 52, 12, p.z + Math.sin(p.heading) * 52];
    target = [p.x + Math.cos(p.heading) * 30, 5, p.z - Math.sin(p.heading) * 30];
  } else {
    eye = [p.x - Math.sin(p.heading) * 40, 15, p.z - Math.cos(p.heading) * 40];
    target = [p.x + Math.sin(p.heading) * 26, 6, p.z + Math.cos(p.heading) * 26];
  }
  const viewProj = mat4Multiply(proj, mat4LookAt(eye, target, [0, 1, 0]));
  renderer.frame(state.time, [0.62, 0.78, 0.86]);
  renderer.draw(meshes.sea, mat4Model(p.x, 0, p.z, 0), viewProj, { wave: true });
  for (const isl of ISLANDS) {
    renderer.draw(meshes.island, mat4Model(isl.x, 0, isl.z, isl.x * 0.01), viewProj, { tex: 'sand' });
    if (isl.port) renderer.draw(meshes.port, mat4Model(isl.x, 4, isl.z + 18, 0.4), viewProj, { tex: 'wood' });
  }
  for (const t of state.treasures) if (!t.taken) renderer.draw(meshes.treasure, mat4Model(t.x, 5.5, t.z, state.time), viewProj, {});
  drawShip(p, meshes.ship, viewProj, state.time);
  for (const e of state.enemies) if (e.alive) drawShip(e, meshes.enemy, viewProj, state.time);
  for (const b of state.balls) renderer.draw(meshes.ball, mat4Model(b.x, b.y, b.z, 0), viewProj, {});
  const { enemy, dist } = nearestEnemy();
  if (enemy && dist < 190 && p.reload <= 0) {
    const rel = Math.atan2(enemy.x - p.x, enemy.z - p.z) - p.heading;
    const side = Math.sin(rel) >= 0 ? 1 : -1;
    const arcModel = mat4Model(p.x, 1.2, p.z, p.heading + side * Math.PI / 2 - Math.PI / 2);
    renderer.draw(meshes.arc, arcModel, viewProj, {});
  }
}

if (shotMode) {
  state.started = true;
  document.getElementById('title-card').style.display = shotMode === 'cover' ? 'none' : 'none';
  state.player.x = -120; state.player.z = -140; state.player.heading = 3.6; state.player.speed = 11;
  state.enemies[0].x = -40; state.enemies[0].z = -260; state.enemies[0].heading = 3.4;
  state.enemies[1].x = -230; state.enemies[1].z = -60;
  if (shotMode === 'battle') {
    state.enemies[0].x = state.player.x + Math.cos(state.player.heading) * 85;
    state.enemies[0].z = state.player.z - Math.sin(state.player.heading) * 85;
    state.enemies[0].heading = state.player.heading + 2.6;
    state.balls.push(...fireBroadside(state.player, 1));
    for (const b of state.balls) for (let i = 0; i < 55; i++) stepBall(b, STEP);
  }
  if (shotMode === 'port') { state.player.x = -210; state.player.z = -250; state.player.heading = 2.9; }
}

let acc = 0, last = performance.now();
function frame(now) {
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  while (acc >= STEP) { if (state.started || shotMode) step(STEP); acc -= STEP; }
  render();
  updatePanels(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
