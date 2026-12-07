// Striker Valley — team AI. One clear job: decide where every player who is
// not under the user's control runs, and what the AI carrier does with the ball.

import { PITCH, TUNE } from './config.js';
import { seek, doPass, doShoot, goalMouth } from './physics.js';

function goalTarget(team) {
  // The goal this team attacks.
  const gx = team.attacksRight ? PITCH.W - PITCH.MARGIN : PITCH.MARGIN;
  return { x: gx, y: PITCH.H / 2 };
}

function ownGoal(team) {
  const gx = team.attacksRight ? PITCH.MARGIN : PITCH.W - PITCH.MARGIN;
  return { x: gx, y: PITCH.H / 2 };
}

/** Formation spot for a player, shifted up the pitch by the ball's position. */
function formationSpot(p, ball) {
  const shift = (ball.x - PITCH.W / 2) / (PITCH.W / 2);   // -1 .. 1
  const lean = p.role === 'GK' ? 0.04 : p.role === 'DF' ? 0.18 : p.role === 'MF' ? 0.3 : 0.38;
  let x = p.homeX + shift * lean * (PITCH.W / 2) * 0.5;
  // Stay goal-side: never drift past the ball toward the enemy goal.
  const dir = p.team.attacksRight ? 1 : -1;
  const ballX = ball.x;
  if (dir > 0) x = Math.min(x, ballX + 60); else x = Math.max(x, ballX - 60);
  return { x, y: p.homeY + (ball.y - PITCH.H / 2) * 0.12 };
}

function nearestTo(players, x, y) {
  let best = null, bestD = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Best pass target for a carrier: open teammate roughly in direction `dir`. */
export function choosePassReceiver(carrier, teammates, dir) {
  let best = null, bestScore = -Infinity;
  for (const t of teammates) {
    if (t === carrier) continue;
    const dx = t.x - carrier.x, dy = t.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 40) continue;
    const align = (dx * dir.x + dy * dir.y) / d;   // 1 = straight ahead
    const forward = t.team.attacksRight ? dx : -dx;
    const score = align * 2 + Math.min(forward, 300) / 300 + (d < 380 ? 0.4 : 0);
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best;
}

/**
 * Steer one AI player for a frame. `all` is every player on the pitch,
 * `controlled` is the user's player (never steered here), `now` is match time.
 * Returns an action the carrier may take: 'pass' | 'shoot' | null.
 */
export function steerAI(p, ball, all, controlled, now) {
  const mates = all.filter((q) => q.team === p.team);
  const foes = all.filter((q) => q.team !== p.team);
  const hasBall = ball.owner === p;
  const mateHas = ball.owner && ball.owner.team === p.team;
  const foeHas = ball.owner && ball.owner.team !== p.team;
  const speed = p.role === 'GK' ? TUNE.gkSpeed : TUNE.aiSpeed;

  if (p.role === 'GK') {
    // Guard the line: track the ball's height, rush a loose ball nearby.
    const og = ownGoal(p.team);
    const dir = p.team.attacksRight ? -1 : 1;
    let tx = og.x + dir * 34;
    let ty = PITCH.H / 2 + (ball.y - PITCH.H / 2) * 0.55;
    ty = Math.max(PITCH.H / 2 - 95, Math.min(PITCH.H / 2 + 95, ty));
    if (!ball.owner && Math.hypot(ball.x - p.x, ball.y - p.y) < 190) { tx = ball.x; ty = ball.y; }
    seek(p, tx, ty, speed, 1 / 60);
    return null;
  }

  if (hasBall) {
    // Carry it up the pitch, away from the nearest presser.
    const gt = goalTarget(p.team);
    const presser = nearestTo(foes, p.x, p.y);
    const pressD = presser ? Math.hypot(presser.x - p.x, presser.y - p.y) : 999;
    const distGoal = Math.hypot(gt.x - p.x, gt.y - p.y);
    if (distGoal < TUNE.aiShootRange && Math.random() < TUNE.aiShootChance / 60) {
      const m = goalMouth();
      const aimY = m.cy + (Math.random() - 0.5) * (m.bottom - m.top) * 0.7;
      doShoot(ball, p, gt.x, aimY);
      return 'shoot';
    }
    if (pressD < 55 && Math.random() < 0.5 / 60) {
      const dir = { x: Math.sign(gt.x - p.x) || 1, y: (gt.y - p.y) / Math.max(1, Math.abs(gt.x - p.x)) };
      const recv = choosePassReceiver(p, mates, dir);
      if (recv) { doPass(ball, p, recv); return 'pass'; }
    }
    // Dribble toward goal, veering away from the presser.
    let tx = gt.x, ty = gt.y;
    if (presser && pressD < 90) {
      tx = p.x + (p.x - presser.x) * 0.8 + (gt.x - p.x) * 0.4;
      ty = p.y + (p.y - presser.y) * 0.8;
    }
    seek(p, tx, ty, speed * 0.92, 1 / 60);
    return null;
  }

  if (mateHas) {
    // Support: hold a passing lane up the pitch; the pass receiver runs to meet it.
    const carrier = ball.owner;
    if (ball.vx !== 0 || ball.vy !== 0) {
      // A pass is travelling: nearest mate runs to intercept it.
      const me = nearestTo(mates.filter((q) => q !== carrier), ball.x + ball.vx * 0.25, ball.y + ball.vy * 0.25);
      if (me === p) { seek(p, ball.x + ball.vx * 0.25, ball.y + ball.vy * 0.25, speed * 1.1, 1 / 60); return null; }
    }
    const spot = formationSpot(p, ball);
    // The forward pushes beyond the carrier; others stay goal-side for the recycle.
    const dir = p.team.attacksRight ? 1 : -1;
    if (p.role === 'FW') spot.x = carrier.x + dir * 130;
    seek(p, spot.x, spot.y, speed * 0.85, 1 / 60);
    return null;
  }

  if (foeHas) {
    // Press: nearest man hunts the carrier, the rest mark goal-side.
    const carrier = ball.owner;
    const me = nearestTo(mates, carrier.x, carrier.y);
    if (me === p) {
      seek(p, carrier.x, carrier.y, speed * 1.05, 1 / 60);
    } else {
      // Mark goal-side: hold shape between the carrier and our own goal.
      const spot = formationSpot(p, ball);
      const dir = p.team.attacksRight ? 1 : -1;
      const goalSideX = dir > 0 ? carrier.x - 50 : carrier.x + 50;
      spot.x = dir > 0 ? Math.min(spot.x, goalSideX) : Math.max(spot.x, goalSideX);
      seek(p, spot.x, spot.y, speed * 0.85, 1 / 60);
    }
    return null;
  }

  // Loose ball: nearest man chases, the rest hold shape.
  const me = nearestTo(mates, ball.x, ball.y);
  if (me === p) seek(p, ball.x, ball.y, speed * 1.1, 1 / 60);
  else {
    const spot = formationSpot(p, ball);
    seek(p, spot.x, spot.y, speed * 0.85, 1 / 60);
  }
  return null;
}
