// Striker Valley — ball and player physics. One clear job: move the ball,
// dribble it, pass it, shoot it, bounce it off the woodwork and decide goals.

import { PITCH, TUNE } from './config.js';

export function createBall() {
  return {
    x: PITCH.W / 2, y: PITCH.H / 2,
    vx: 0, vy: 0,
    z: 0, vz: 0,          // height above the turf; shots rise, gravity lands them
    owner: null,          // the player dribbling it, or null when loose
    lastTouch: 'home',
    looseTimer: 0,
  };
}

export function createPlayer(team, slot, index) {
  const fx = team.attacksRight ? slot.x : 1 - slot.x;
  return {
    team, role: slot.role, num: slot.num, index,
    homeX: PITCH.MARGIN + fx * (PITCH.W - 2 * PITCH.MARGIN),
    homeY: PITCH.MARGIN + slot.y * (PITCH.H - 2 * PITCH.MARGIN),
    x: 0, y: 0, vx: 0, vy: 0,
    face: team.attacksRight ? 0 : Math.PI,   // radians; 0 = right
    stamina: TUNE.staminaMax,
    sprinting: false,
    tackleAt: -10,        // last steal attempt, seconds
    controlled: false,
    flash: 0,             // white ring timer after a tackle
  };
}

export function placeAtHome(player) {
  player.x = player.homeX;
  player.y = player.homeY;
  player.vx = 0; player.vy = 0;
  player.face = player.team.attacksRight ? 0 : Math.PI;
}

/** Goal mouth as a y-range on each end line. */
export function goalMouth() {
  const cy = PITCH.H / 2;
  return { top: cy - PITCH.GOAL_W / 2, bottom: cy + PITCH.GOAL_W / 2, cy };
}

function inMouth(y) {
  const m = goalMouth();
  return y > m.top && y < m.bottom;
}

/**
 * Step the ball one frame. Returns 'home' | 'away' when a goal is scored,
 * 'post' when the woodwork is hit, else null. Walls keep the ball in play
 * everywhere except through an open goal mouth.
 */
export function stepBall(ball, dt, now, onPost) {
  if (ball.owner) {
    // Dribble: the ball rides just ahead of its carrier, in facing direction.
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.face) * TUNE.dribbleDist;
    ball.y = o.y + Math.sin(o.face) * TUNE.dribbleDist;
    ball.vx = o.vx; ball.vy = o.vy;
    ball.z = 0; ball.vz = 0;
    return null;
  }

  ball.looseTimer += dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const f = Math.pow(TUNE.friction, dt * 60);
  ball.vx *= f; ball.vy *= f;
  if (Math.hypot(ball.vx, ball.vy) < TUNE.ballStop) { ball.vx = 0; ball.vy = 0; }

  // Height: shots rise and fall back to the turf.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= TUNE.gravity * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }

  const L = PITCH.MARGIN, R = PITCH.W - PITCH.MARGIN;
  const T = PITCH.MARGIN, B = PITCH.H - PITCH.MARGIN;
  const r = TUNE.ballRadius;
  const m = goalMouth();

  // Woodwork: the two posts of each goal are small circles the ball bounces off.
  for (const gx of [L, R]) {
    for (const gy of [m.top, m.bottom]) {
      const dx = ball.x - gx, dy = ball.y - gy;
      const d = Math.hypot(dx, dy);
      if (d < r + 4 && d > 0.01) {
        const nx = dx / d, ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.7; ball.vy *= 0.7;
          if (onPost) onPost();
        }
        ball.x = gx + nx * (r + 4);
        ball.y = gy + ny * (r + 4);
      }
    }
  }

  // End lines: through the mouth is a goal, otherwise the ball bounces back.
  if (ball.x < L - r) {
    if (inMouth(ball.y)) return 'away';   // ball crossed the home (left) line
    ball.x = L - r; ball.vx = Math.abs(ball.vx) * 0.8;
  } else if (ball.x > R + r) {
    if (inMouth(ball.y)) return 'home';   // ball crossed the away (right) line
    ball.x = R + r; ball.vx = -Math.abs(ball.vx) * 0.8;
  }
  if (ball.y < T - r) { ball.y = T - r; ball.vy = Math.abs(ball.vy) * 0.8; }
  if (ball.y > B + r) { ball.y = B + r; ball.vy = -Math.abs(ball.vy) * 0.8; }
  return null;
}

/** Move a player toward a target at up to `speed`, with acceleration. */
export function seek(player, tx, ty, speed, dt) {
  const dx = tx - player.x, dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) { player.vx *= 0.8; player.vy *= 0.8; return; }
  const wantX = (dx / d) * speed, wantY = (dy / d) * speed;
  player.vx += (wantX - player.vx) * Math.min(1, TUNE.accel * dt / speed);
  player.vy += (wantY - player.vy) * Math.min(1, TUNE.accel * dt / speed);
  player.face = Math.atan2(dy, dx);
}

/** Integrate a player's velocity, keeping them inside the pitch. */
export function stepPlayer(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const L = PITCH.MARGIN + TUNE.playerRadius;
  const R = PITCH.W - PITCH.MARGIN - TUNE.playerRadius;
  const T = PITCH.MARGIN + TUNE.playerRadius;
  const B = PITCH.H - PITCH.MARGIN - TUNE.playerRadius;
  player.x = Math.max(L, Math.min(R, player.x));
  player.y = Math.max(T, Math.min(B, player.y));
  if (player.flash > 0) player.flash -= dt;
}

/** Keep two players from overlapping: push them apart. */
export function separate(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = TUNE.playerRadius * 2 - 2;
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const nx = dx / d, ny = dy / d;
    a.x -= nx * push; a.y -= ny * push;
    b.x += nx * push; b.y += ny * push;
  }
}

/**
 * A loose ball is picked up by the nearest player inside pickup range.
 * Returns the player who took it, or null.
 */
export function tryPickup(ball, players) {
  if (ball.owner || ball.z > 26) return null;
  let best = null, bestD = 30;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best.team.key;
    ball.looseTimer = 0;
    best.face = Math.atan2(ball.y - best.y, ball.x - best.x);
  }
  return best;
}

/**
 * A defender close to the carrier tries a tackle. Returns true on a steal.
 * Limited by a per-player cooldown so challenges stay fair.
 */
export function tryTackle(challenger, ball, now) {
  const carrier = ball.owner;
  if (!carrier || carrier.team === challenger.team) return false;
  if (now - challenger.tackleAt < TUNE.tackleCooldown) return false;
  const d = Math.hypot(challenger.x - carrier.x, challenger.y - carrier.y);
  if (d > TUNE.tackleRange + TUNE.playerRadius) return false;
  challenger.tackleAt = now;
  challenger.flash = 0.25;
  if (Math.random() < TUNE.stealChance) {
    ball.owner = challenger;
    ball.lastTouch = challenger.team.key;
    // The ball pops loose in front of the tackler, who collects it next frame.
    ball.owner = null;
    ball.x = challenger.x + Math.cos(challenger.face) * 18;
    ball.y = challenger.y + Math.sin(challenger.face) * 18;
    ball.vx = challenger.vx * 0.5; ball.vy = challenger.vy * 0.5;
    ball.looseTimer = 0;
    return true;
  }
  return false;
}

/** Pass to a teammate: the ball leaves the carrier toward the receiver's run. */
export function doPass(ball, passer, receiver) {
  const leadX = receiver.x + receiver.vx * TUNE.passLead;
  const leadY = receiver.y + receiver.vy * TUNE.passLead;
  const dx = leadX - ball.x, dy = leadY - ball.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  ball.owner = null;
  ball.vx = (dx / d) * TUNE.passSpeed;
  ball.vy = (dy / d) * TUNE.passSpeed;
  ball.z = 0; ball.vz = 0;
  ball.lastTouch = passer.team.key;
  ball.looseTimer = 0;
}

/** Shoot: a hard, rising ball toward a target point. */
export function doShoot(ball, shooter, tx, ty) {
  const dx = tx - ball.x, dy = ty - ball.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  ball.owner = null;
  ball.vx = (dx / d) * TUNE.shootSpeed;
  ball.vy = (dy / d) * TUNE.shootSpeed;
  ball.vz = TUNE.shootLift * (0.8 + Math.random() * 0.4);
  ball.z = 2;
  ball.lastTouch = shooter.team.key;
  ball.looseTimer = 0;
}
