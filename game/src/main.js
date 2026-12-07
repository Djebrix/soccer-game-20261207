// Striker Valley — bootstrap and frame loop. One clear job: size the canvas,
// run the match at a fixed step, and render the deterministic screenshot
// states the maker uses for screenshots/ (?shot=title|play|goal|end).

import { PITCH, MATCH_SECONDS } from './config.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Match } from './game.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const input = new Input(canvas);
const sound = new Sound();
const match = new Match(sound);

let viewScale = 1;
let viewOX = 0, viewOY = 0;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  viewScale = Math.min(canvas.width / PITCH.W, canvas.height / PITCH.H);
  viewOX = (canvas.width - PITCH.W * viewScale) / 2;
  viewOY = (canvas.height - PITCH.H * viewScale) / 2;
}
window.addEventListener('resize', resize);
resize();

// Mouse clicks arrive in canvas pixels; convert to pitch coords for shooting.
const rawTakeClick = input.takeClick.bind(input);
input.takeClick = () => {
  const c = rawTakeClick();
  if (!c) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const px = c.x * dpr, py = c.y * dpr;
  c.pitch = { x: (px - viewOX) / viewScale, y: (py - viewOY) / viewScale };
  return c;
};

/** Put the match into a fixed, readable state for a screenshot render. */
function setupShot(kind) {
  const home = match.players.filter((p) => p.team.key === 'home');
  const away = match.players.filter((p) => p.team.key === 'away');
  const byRole = (list, role) => list.find((p) => p.role === role);
  const fwH = byRole(home, 'FW'), mfH = byRole(home, 'MF');
  const fwA = byRole(away, 'FW'), mfA = byRole(away, 'MF');
  const gkA = byRole(away, 'GK');

  if (kind === 'title') {
    match.phase = 'title';
    return;
  }
  if (kind === 'play') {
    // Mid-second-half: Azure lead 1-0, their forward dribbles at the box.
    match.score = { home: 1, away: 0 };
    match.timeLeft = 72.5;
    match.phase = 'play';
    match.ball.owner = fwH;
    match.ball.x = fwH.x + 26; match.ball.y = fwH.y;   // dribble position, ahead of the carrier
    match.ball.vx = 0; match.ball.vy = 0;
    fwH.x = 690; fwH.y = 330; fwH.face = 0;
    mfH.x = 560; mfH.y = 430;
    byRole(home, 'DF').x = 380; byRole(home, 'DF').y = 240;
    fwA.x = 640; fwA.y = 300;
    mfA.x = 600; mfA.y = 380;
    gkA.x = 880; gkA.y = 300;
    match.controlled = fwH;
    for (const p of match.players) p.controlled = p === fwH;
    return;
  }
  if (kind === 'goal') {
    // The moment after Azure's second goal: banner up, crowd roaring.
    match.score = { home: 2, away: 1 };
    match.timeLeft = 34.0;
    match.phase = 'goal';
    match.lastScorer = 'home';
    match.crowdExcitement = 1;
    match.ball.x = 930; match.ball.y = 300; match.ball.owner = null;
    match.ball.vx = 120; match.ball.vy = 0;
    fwH.x = 820; fwH.y = 300; fwH.face = 0;
    mfH.x = 700; mfH.y = 380;
    gkA.x = 905; gkA.y = 330;
    return;
  }
  if (kind === 'end') {
    // Full time: Azure win 3-2, stats filled in.
    match.score = { home: 3, away: 2 };
    match.timeLeft = 0;
    match.phase = 'end';
    match.stats.shots = { home: 11, away: 8 };
    match.stats.possessionPct = { home: 54, away: 46 };
    match.ball.x = 480; match.ball.y = 300; match.ball.owner = null;
    return;
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  setupShot(shot);
  // One deterministic frame: draw immediately, no loop, no audio.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1f14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(viewScale, 0, 0, viewScale, viewOX, viewOY);
  render(ctx, match, 1.2);
} else {
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += elapsed;
    while (acc >= STEP) {
      match.update(STEP, input);
      input.endFrame();
      acc -= STEP;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b1f14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(viewScale, 0, 0, viewScale, viewOX, viewOY);
    render(ctx, match, now / 1000);
    if (match.phase === 'play') {
      statusEl.textContent = `Azure ${match.score.home}, Crimson ${match.score.away}, ${Math.ceil(match.timeLeft)} seconds left`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
