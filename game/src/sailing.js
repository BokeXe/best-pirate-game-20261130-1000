// Sailing simulation: fixed-timestep ship physics, wind points of sail, cannon ballistics.
export const STEP = 1 / 120;

export function makeShip(x, z, heading, opts = {}) {
  return {
    x, z, heading, speed: 0, sail: 0.6, hull: opts.hull ?? 100,
    crew: opts.crew ?? 8, cargo: opts.cargo ?? 4, gold: opts.gold ?? 120,
    reload: 0, alive: true, ai: opts.ai ?? false, phase: Math.random() * 6.28,
  };
}

export function pointOfSail(ship, windDir) {
  let rel = Math.abs(((ship.heading - windDir) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
  if (rel < 0.5) return { name: 'In irons', factor: 0.08 };
  if (rel < 1.0) return { name: 'Close hauled', factor: 0.55 };
  if (rel < 1.8) return { name: 'Beam reach', factor: 1.0 };
  if (rel < 2.5) return { name: 'Broad reach', factor: 0.92 };
  return { name: 'Running', factor: 0.78 };
}

export function stepShip(ship, input, wind, dt) {
  const point = pointOfSail(ship, wind.dir);
  const cargoDrag = 1 - Math.min(0.35, ship.cargo * 0.012);
  const crewFactor = 0.7 + Math.min(0.5, ship.crew * 0.02);
  const target = 16 * ship.sail * point.factor * cargoDrag * crewFactor * wind.strength;
  ship.speed += (target - ship.speed) * Math.min(1, dt * 0.55);
  const helmAuthority = 0.35 + Math.min(0.65, ship.speed / 10);
  ship.heading += input.rudder * dt * 0.85 * helmAuthority;
  ship.sail = Math.max(0, Math.min(1, ship.sail + input.trim * dt * 0.5));
  ship.x += Math.sin(ship.heading) * ship.speed * dt;
  ship.z += Math.cos(ship.heading) * ship.speed * dt;
  ship.reload = Math.max(0, ship.reload - dt);
  return point;
}

export function fireBroadside(ship, side) {
  const balls = [];
  const dir = ship.heading + side * Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    balls.push({
      x: ship.x + Math.sin(dir) * 3, y: 3.2, z: ship.z + Math.cos(dir) * 3,
      vx: Math.sin(dir) * 46 + Math.sin(ship.heading) * ship.speed * 0.4,
      vy: 11 + i * 0.7, vz: Math.cos(dir) * 46 + Math.cos(ship.heading) * ship.speed * 0.4,
      from: ship,
    });
  }
  ship.reload = 3.2;
  return balls;
}

export function stepBall(ball, dt) {
  ball.vy -= 22 * dt;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt;
  return ball.y > -0.5;
}

export function steerToward(ship, tx, tz, dt, avoid) {
  let want = Math.atan2(tx - ship.x, tz - ship.z);
  if (avoid) {
    const d = Math.hypot(avoid.x - ship.x, avoid.z - ship.z);
    if (d < 70) want += (ship.x < avoid.x ? -0.7 : 0.7) * (1 - d / 70);
  }
  let diff = ((want - ship.heading) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  return Math.max(-1, Math.min(1, diff * 1.6));
}
