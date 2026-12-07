// Striker Valley — the match itself. One clear job: the state machine
// (title → kickoff → play → goal → kickoff … → end), control switching,
// stamina, the clock and the match statistics.

import { PITCH, TEAMS, FORMATION, MATCH_SECONDS, GOAL_CELEBRATE_MS, KICKOFF_FREEZE_MS, TUNE } from './config.js';
import { createBall, createPlayer, placeAtHome, stepBall, stepPlayer, separate, tryPickup, tryTackle, doPass, doShoot, goalMouth } from './physics.js';
import { steerAI, choosePassReceiver } from './ai.js';

export class Match {
  constructor(sound) {
    this.sound = sound;
    this.players = [];
    for (const team of [TEAMS.home, TEAMS.away]) {
      FORMATION.forEach((slot, i) => {
        const p = createPlayer(team, slot, i);
        placeAtHome(p);
        this.players.push(p);
      });
    }
    this.ball = createBall();
    this.phase = 'title';       // title | kickoff | play | goal | end
    this.score = { home: 0, away: 0 };
    this.timeLeft = MATCH_SECONDS;
    this.now = 0;               // match seconds elapsed (drives cooldowns)
    this.lastScorer = null;
    this.phaseAt = 0;
    this.controlled = null;
    this.kickoffTeam = 'home';
    this.crowdExcitement = 0;
    this.stats = {
      shots: { home: 0, away: 0 },
      possessionTicks: { home: 0, away: 0 },
      possessionPct: { home: 50, away: 50 },
    };
    this._pickControlled();
  }

  _pickControlled() {
    // Control passes to the home outfield player nearest the ball.
    const candidates = this.players.filter((p) => p.team === TEAMS.home && p.role !== 'GK');
    let best = null, bestD = Infinity;
    for (const p of candidates) {
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    for (const p of this.players) p.controlled = false;
    if (best) { best.controlled = true; this.controlled = best; }
  }

  _kickoff(teamKey) {
    for (const p of this.players) placeAtHome(p);
    this.ball = createBall();
    this.ball.x = PITCH.W / 2;
    this.ball.y = PITCH.H / 2;
    // The kicking-off forward starts on the ball.
    const fw = this.players.find((p) => p.team.key === teamKey && p.role === 'FW');
    if (fw) {
      fw.x = PITCH.W / 2 - (TEAMS[teamKey].attacksRight ? 30 : -30);
      fw.y = PITCH.H / 2;
      this.ball.owner = fw;
      this.ball.lastTouch = teamKey;
    }
    this.kickoffTeam = teamKey;
    this._pickControlled();
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.timeLeft = MATCH_SECONDS;
    this.stats = {
      shots: { home: 0, away: 0 },
      possessionTicks: { home: 0, away: 0 },
      possessionPct: { home: 50, away: 50 },
    };
    this._kickoff('home');
    this.phase = 'kickoff';
    this.phaseAt = this.now;
    this.sound.whistle(1);
  }

  _goal(teamKey) {
    this.score[teamKey]++;
    this.lastScorer = teamKey;
    this.phase = 'goal';
    this.phaseAt = this.now;
    this.crowdExcitement = 1;
    this.sound.cheer();
    this.sound.whistle(1);
  }

  _fullTime() {
    this.phase = 'end';
    this.phaseAt = this.now;
    const total = Math.max(1, this.stats.possessionTicks.home + this.stats.possessionTicks.away);
    this.stats.possessionPct.home = Math.round((this.stats.possessionTicks.home / total) * 100);
    this.stats.possessionPct.away = 100 - this.stats.possessionPct.home;
    this.sound.whistle(3);
  }

  /** The controlled player shoots: toward the goal, or toward a mouse click. */
  _playerShoot(target) {
    const c = this.controlled;
    if (!c || this.ball.owner !== c) return;
    let tx, ty;
    if (target) { tx = target.x; ty = target.y; }
    else {
      const gx = c.team.attacksRight ? PITCH.W - PITCH.MARGIN : PITCH.MARGIN;
      const m = goalMouth();
      tx = gx;
      ty = m.cy + (Math.random() - 0.5) * (m.bottom - m.top) * 0.6;
    }
    doShoot(this.ball, c, tx, ty);
    this.stats.shots[c.team.key]++;
    this.sound.kick(1);
  }

  _playerPass(moveDir) {
    const c = this.controlled;
    if (!c || this.ball.owner !== c) return;
    const mates = this.players.filter((p) => p.team === c.team);
    const dir = moveDir.x !== 0 || moveDir.y !== 0
      ? moveDir
      : { x: c.team.attacksRight ? 1 : -1, y: 0 };
    const recv = choosePassReceiver(c, mates, dir);
    if (recv) {
      doPass(this.ball, c, recv);
      this.sound.pass();
    }
  }

  update(dt, input) {
    this.now += dt;
    if (this.crowdExcitement > 0) this.crowdExcitement = Math.max(0, this.crowdExcitement - dt * 0.4);

    // --- screens that wait on the player ---
    if (this.phase === 'title') {
      if (input.wasPressed('Enter', ' ') || input.takeClick()) {
        this.sound.ensure();
        this.sound.click();
        this.startMatch();
      }
      return;
    }
    if (this.phase === 'end') {
      if (input.wasPressed('r', 'R', 'Enter', ' ') || input.takeClick()) {
        this.sound.click();
        this.startMatch();
      }
      return;
    }

    // --- goal celebration, then the other team's kickoff ---
    if (this.phase === 'goal') {
      stepBall(this.ball, dt, this.now);
      if ((this.now - this.phaseAt) * 1000 >= GOAL_CELEBRATE_MS) {
        this._kickoff(this.lastScorer === 'home' ? 'away' : 'home');
        this.phase = 'kickoff';
        this.phaseAt = this.now;
      }
      return;
    }

    // --- kickoff freeze: players hold, then play resumes ---
    if (this.phase === 'kickoff') {
      if ((this.now - this.phaseAt) * 1000 >= KICKOFF_FREEZE_MS) this.phase = 'play';
      else return;
    }

    // --- play ---
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this._fullTime();
      return;
    }

    if (input.wasPressed('m', 'M')) this.sound.toggleMute();

    // Possession stat: whoever holds the ball owns this tick.
    if (this.ball.owner) this.stats.possessionTicks[this.ball.owner.team.key]++;

    // Control: if the ball changed hands to a home player, switch to them.
    if (this.ball.owner && this.ball.owner.team === TEAMS.home && this.ball.owner.role !== 'GK' && this.ball.owner !== this.controlled) {
      this._pickControlled();
    }
    if (input.wasPressed('q', 'Q')) {
      const mates = this.players.filter((p) => p.team === TEAMS.home && p.role !== 'GK' && p !== this.controlled);
      mates.sort((a, b) => Math.hypot(a.x - this.ball.x, a.y - this.ball.y) - Math.hypot(b.x - this.ball.x, b.y - this.ball.y));
      if (mates[0]) {
        for (const p of this.players) p.controlled = false;
        mates[0].controlled = true;
        this.controlled = mates[0];
      }
    }

    // --- the controlled player ---
    const c = this.controlled;
    if (c) {
      const mv = input.moveVector();
      const wantSprint = input.down('Shift');
      const canSprint = c.stamina > TUNE.staminaMinSprint || (c.sprinting && c.stamina > 0);
      c.sprinting = wantSprint && canSprint && (mv.x !== 0 || mv.y !== 0);
      if (c.sprinting) c.stamina = Math.max(0, c.stamina - TUNE.staminaDrain * dt);
      else c.stamina = Math.min(TUNE.staminaMax, c.stamina + TUNE.staminaRegen * dt);
      const speed = c.sprinting ? TUNE.sprintSpeed : TUNE.walkSpeed;
      if (mv.x !== 0 || mv.y !== 0) {
        c.vx += (mv.x * speed - c.vx) * Math.min(1, 14 * dt);
        c.vy += (mv.y * speed - c.vy) * Math.min(1, 14 * dt);
        c.face = Math.atan2(mv.y, mv.x);
      } else {
        c.vx *= Math.pow(0.0001, dt);
        c.vy *= Math.pow(0.0001, dt);
      }
      if (input.wasPressed('x', 'X', 'k', 'K')) this._playerPass(mv);
      if (input.wasPressed(' ', 'j', 'J')) this._playerShoot(null);
      const click = input.takeClick();
      if (click) {
        // Clicks are canvas pixels; main.js converts them to pitch coords first.
        this._playerShoot(click.pitch || null);
      }
    }

    // --- everyone else: AI ---
    for (const p of this.players) {
      if (p === c) continue;
      const action = steerAI(p, this.ball, this.players, c, this.now);
      if (action === 'shoot') {
        this.stats.shots[p.team.key]++;
        this.sound.kick(0.9);
      } else if (action === 'pass') {
        this.sound.pass();
      }
    }

    // --- physics ---
    for (const p of this.players) stepPlayer(p, dt);
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) separate(this.players[i], this.players[j]);
    }
    const goal = stepBall(this.ball, dt, this.now, () => this.sound.post());
    if (goal) { this._goal(goal); return; }
    tryPickup(this.ball, this.players);
    // Tackles: any defender close to the carrier may challenge.
    if (this.ball.owner) {
      for (const p of this.players) {
        if (p.team !== this.ball.owner.team && tryTackle(p, this.ball, this.now)) break;
      }
    }
    // If the ball is loose and slow near a goalkeeper, the keeper claims it.
    if (!this.ball.owner && Math.hypot(this.ball.vx, this.ball.vy) < 40) {
      tryPickup(this.ball, this.players);
    }
  }
}
