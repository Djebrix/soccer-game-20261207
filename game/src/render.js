// Striker Valley — all drawing. One clear job: turn match state into the
// picture: striped pitch, markings, goals, stands, players, ball, scoreboard
// and the title / goal / full-time screens.

import { PITCH, TEAMS, TUNE, CROWD_COLORS } from './config.js';
import { goalMouth } from './physics.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Crowd dots are fixed per seat, so the stands never shimmer between frames.
const crowdRand = mulberry32(20261207);
const CROWD = [];
for (let side = 0; side < 2; side++) {
  for (let i = 0; i < 260; i++) {
    CROWD.push({
      x: PITCH.MARGIN + 8 + crowdRand() * (PITCH.W - 2 * PITCH.MARGIN - 16),
      y: side === 0 ? 8 + crowdRand() * 26 : PITCH.H - 34 + crowdRand() * 26,
      c: CROWD_COLORS[Math.floor(crowdRand() * CROWD_COLORS.length)],
      r: 2 + crowdRand() * 2.2,
      ph: crowdRand() * Math.PI * 2,
    });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawPitch(ctx, time, excitement) {
  // Grass apron and mowing stripes.
  ctx.fillStyle = '#2e7d32';
  ctx.fillRect(0, 0, PITCH.W, PITCH.H);
  const stripeW = (PITCH.W - 2 * PITCH.MARGIN) / 10;
  for (let i = 0; i < 10; i++) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = '#358838';
    ctx.fillRect(PITCH.MARGIN + i * stripeW, PITCH.MARGIN, stripeW, PITCH.H - 2 * PITCH.MARGIN);
  }

  // Stands: dark banks with crowd dots that bounce when the crowd is excited.
  ctx.fillStyle = '#12351d';
  ctx.fillRect(0, 0, PITCH.W, PITCH.MARGIN - 4);
  ctx.fillRect(0, PITCH.H - PITCH.MARGIN + 4, PITCH.W, PITCH.MARGIN - 4);
  for (const d of CROWD) {
    const bounce = excitement > 0 ? Math.abs(Math.sin(time * 9 + d.ph)) * excitement * 6 : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - bounce, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Touchlines, halfway line, centre circle and spot.
  ctx.strokeStyle = PITCH.LINE;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.MARGIN, PITCH.MARGIN, PITCH.W - 2 * PITCH.MARGIN, PITCH.H - 2 * PITCH.MARGIN);
  ctx.beginPath();
  ctx.moveTo(PITCH.W / 2, PITCH.MARGIN);
  ctx.lineTo(PITCH.W / 2, PITCH.H - PITCH.MARGIN);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.W / 2, PITCH.H / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PITCH.LINE;
  ctx.beginPath();
  ctx.arc(PITCH.W / 2, PITCH.H / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.MARGIN : PITCH.W - PITCH.MARGIN;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, PITCH.H / 2 - 110, dir * 110, 220);
    ctx.strokeRect(x0, PITCH.H / 2 - 62, dir * 52, 124);
    ctx.beginPath();
    ctx.arc(x0 + dir * 74, PITCH.H / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 74, PITCH.H / 2, 58, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }

  // Goals: white frames standing off the end lines, nets behind them.
  const m = goalMouth();
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.MARGIN : PITCH.W - PITCH.MARGIN;
    const dir = side === 0 ? -1 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx + (dir < 0 ? -PITCH.GOAL_DEPTH : 0), m.top, PITCH.GOAL_DEPTH, m.bottom - m.top);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, m.top);
    ctx.lineTo(gx + dir * PITCH.GOAL_DEPTH, m.top);
    ctx.lineTo(gx + dir * PITCH.GOAL_DEPTH, m.bottom);
    ctx.lineTo(gx, m.bottom);
    ctx.stroke();
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let y = m.top + 12; y < m.bottom; y += 14) {
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + dir * PITCH.GOAL_DEPTH, y); ctx.stroke();
    }
    for (let x = 6; x < PITCH.GOAL_DEPTH; x += 10) {
      ctx.beginPath(); ctx.moveTo(gx + dir * x, m.top); ctx.lineTo(gx + dir * x, m.bottom); ctx.stroke();
    }
  }
}

function drawPlayer(ctx, p, time) {
  const team = p.team;
  const isGK = p.role === 'GK';
  // Drop shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 4, TUNE.playerRadius, TUNE.playerRadius * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: kit circle with a trim ring.
  ctx.fillStyle = isGK ? '#f5c518' : team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, TUNE.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facing tick: a short nose showing which way the player runs.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.face) * (TUNE.playerRadius + 4), p.y + Math.sin(p.face) * (TUNE.playerRadius + 4));
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Controlled player: pulsing ring + stamina arc + a YOU tag.
  if (p.controlled) {
    const pulse = 3 + Math.sin(time * 6) * 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, TUNE.playerRadius + 5 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('YOU', p.x, p.y + TUNE.playerRadius + 12);
    ctx.strokeStyle = p.stamina < 25 ? '#ff5252' : '#7CFC00';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, TUNE.playerRadius + 10, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
  if (p.flash > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, TUNE.playerRadius + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z;
  const scale = 1 + lift / 420;
  // Shadow stays on the turf and shrinks as the ball climbs.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, TUNE.ballRadius * (1.1 - Math.min(0.5, lift / 500)), TUNE.ballRadius * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, TUNE.ballRadius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Classic pentagon patches, rotated by travel so the ball reads at speed.
  const rot = (ball.x * 0.05 + ball.y * 0.03) % (Math.PI * 2);
  ctx.fillStyle = '#222222';
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * TUNE.ballRadius * 0.55 * scale, by + Math.sin(a) * TUNE.ballRadius * 0.55 * scale, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function fmtClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, match) {
  const w = 340, h = 46;
  const x = (PITCH.W - w) / 2, y = 6;
  ctx.fillStyle = 'rgba(8,20,12,0.88)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillText('AZU', x + 42, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`${match.score.home}  -  ${match.score.away}`, x + w / 2 - 28, y + h / 2);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('CRI', x + w - 42, y + h / 2);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(fmtClock(match.timeLeft), x + w / 2 + 62, y + h / 2);
  // Stamina bar for the controlled player, under the board.
  const c = match.controlled;
  if (c && match.phase === 'play') {
    const bw = 180, bx = (PITCH.W - bw) / 2, by = y + h + 6;
    ctx.fillStyle = 'rgba(8,20,12,0.8)';
    roundRect(ctx, bx - 4, by - 4, bw + 8, 14, 5);
    ctx.fill();
    ctx.fillStyle = c.stamina < 25 ? '#ff5252' : '#7CFC00';
    roundRect(ctx, bx, by, bw * (c.stamina / 100), 6, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '10px sans-serif';
    ctx.fillText('SPRINT', bx + bw + 12, by + 3);
  }
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(5,15,9,0.72)';
  ctx.fillRect(0, 0, PITCH.W, PITCH.H);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent || '#ffffff';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(title, PITCH.W / 2, PITCH.H / 2 - 40);
  ctx.fillStyle = '#e8f5e9';
  ctx.font = '20px sans-serif';
  lines.forEach((ln, i) => ctx.fillText(ln, PITCH.W / 2, PITCH.H / 2 + 8 + i * 30));
}

export function drawTitle(ctx, match) {
  overlay(ctx, 'STRIKER VALLEY', [
    'Azure FC  vs  Crimson Rovers  —  5-a-side, 2 minutes',
    'WASD / Arrows — move     X — pass     Space / Click — shoot',
    'Shift — sprint     Q — switch player     M — mute',
    '',
    'Press ENTER or click to kick off',
  ], '#ffd23e');
  ctx.fillStyle = '#9cc3f5';
  ctx.font = '15px sans-serif';
  ctx.fillText('An original arcade soccer game — no real clubs, no real players.', PITCH.W / 2, PITCH.H - 30);
}

export function drawGoalBanner(ctx, match) {
  const team = match.lastScorer;
  const name = team === 'home' ? 'AZURE FC' : 'CRIMSON ROVERS';
  const color = team === 'home' ? '#7ec8ff' : '#ff9a9a';
  ctx.fillStyle = 'rgba(5,15,9,0.45)';
  ctx.fillRect(0, PITCH.H / 2 - 70, PITCH.W, 140);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('GOAL!', PITCH.W / 2, PITCH.H / 2 + 4);
  ctx.fillStyle = color;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${name}  —  ${match.score.home} : ${match.score.away}`, PITCH.W / 2, PITCH.H / 2 + 48);
}

export function drawEndScreen(ctx, match) {
  const home = match.score.home, away = match.score.away;
  const result = home > away ? 'AZURE FC WIN!' : home < away ? 'CRIMSON ROVERS WIN' : 'DRAW';
  const accent = home > away ? '#7ec8ff' : home < away ? '#ff9a9a' : '#ffd23e';
  overlay(ctx, 'FULL TIME', [
    `${result}     ${home}  -  ${away}`,
    `Shots   Azure ${match.stats.shots.home}  —  Crimson ${match.stats.shots.away}`,
    `Possession   Azure ${match.stats.possessionPct.home}%  —  Crimson ${match.stats.possessionPct.away}%`,
    '',
    'Press R or click to play again',
  ], accent);
}

/** Draw one frame of the match: pitch, players, ball, board and any screen. */
export function render(ctx, match, time) {
  const excitement = match.phase === 'goal' ? 1 : match.crowdExcitement || 0;
  drawPitch(ctx, time, excitement);
  for (const p of match.players) drawPlayer(ctx, p, time);
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);
  if (match.phase === 'title') drawTitle(ctx, match);
  else if (match.phase === 'goal') drawGoalBanner(ctx, match);
  else if (match.phase === 'end') drawEndScreen(ctx, match);
  else if (match.phase === 'kickoff') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('KICK OFF', PITCH.W / 2, PITCH.H / 2 - 120);
  }
}
