// HUD: crew and cargo panel, wind rose, and the parchment chart.
export function updatePanels(state) {
  const p = state.player;
  setText('ui-crew', String(p.crew));
  setText('ui-cargo', `Rum ×${p.cargo}`);
  setText('ui-gold', String(p.gold));
  setText('ui-point', state.point.name);
  setText('ui-speed', `${p.speed.toFixed(1)} kn`);
  setText('ui-objective', state.objective);
  const hull = document.getElementById('ui-hull');
  hull.style.width = `${Math.max(0, p.hull)}%`;
  hull.style.background = p.hull > 45 ? 'linear-gradient(90deg,#7fd08a,#cfe87a)' : 'linear-gradient(90deg,#d08a7f,#e8c97a)';
  document.getElementById('ui-sails').style.width = `${p.sail * 100}%`;
  drawWindRose(state);
  drawChart(state);
}
function setText(id, text) { document.getElementById(id).textContent = text; }

function drawWindRose(state) {
  const g = document.getElementById('windrose').getContext('2d');
  g.clearRect(0, 0, 92, 92);
  g.strokeStyle = '#c9a45c'; g.lineWidth = 2;
  g.beginPath(); g.arc(46, 46, 40, 0, 7); g.stroke();
  const a = state.wind.dir - state.player.heading;
  g.strokeStyle = '#7fd0e8'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(46 - Math.sin(a) * 30, 46 + Math.cos(a) * 30);
  g.lineTo(46 + Math.sin(a) * 30, 46 - Math.cos(a) * 30); g.stroke();
  g.fillStyle = '#ffd98a';
  g.beginPath(); g.moveTo(46, 30); g.lineTo(52, 52); g.lineTo(40, 52); g.closePath(); g.fill();
}

function drawChart(state) {
  const g = document.getElementById('chart').getContext('2d');
  const S = 196, scale = S / 1100;
  g.fillStyle = '#e8d5a8'; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(138,106,52,0.35)';
  for (let i = 1; i < 6; i++) {
    g.beginPath(); g.moveTo((S / 6) * i, 0); g.lineTo((S / 6) * i, S); g.stroke();
    g.beginPath(); g.moveTo(0, (S / 6) * i); g.lineTo(S, (S / 6) * i); g.stroke();
  }
  const px = (x) => S / 2 + x * scale, pz = (z) => S / 2 + z * scale;
  for (const isl of state.islands) {
    g.fillStyle = isl.port ? '#8a6a34' : '#7a9a4a';
    g.beginPath(); g.arc(px(isl.x), pz(isl.z), 9, 0, 7); g.fill();
    g.fillStyle = '#4a3410'; g.font = '10px Georgia';
    g.fillText(isl.name, px(isl.x) + 11, pz(isl.z) + 3);
  }
  for (const e of state.enemies) {
    if (!e.alive) continue;
    g.fillStyle = '#b03024';
    g.fillRect(px(e.x) - 3, pz(e.z) - 3, 6, 6);
  }
  g.save();
  g.translate(px(state.player.x), pz(state.player.z));
  g.rotate(state.player.heading);
  g.fillStyle = '#20303c';
  g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill();
  g.restore();
}

let bannerTimer = 0;
export function showBanner(text) {
  const b = document.getElementById('banner');
  b.textContent = text; b.style.opacity = 1;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { b.style.opacity = 0; }, 2400);
}
let toastTimer = 0;
export function showToast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; t.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.style.opacity = 0; }, 2600);
}
