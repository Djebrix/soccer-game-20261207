// Striker Valley — pitch, teams, formations and tuning constants.
// One clear job: every number the rest of the game shares lives here.

export const PITCH = {
  W: 960,
  H: 600,
  MARGIN: 46,          // grass apron around the touchlines (stands sit outside)
  GOAL_W: 150,         // goal mouth height
  GOAL_DEPTH: 26,
  LINE: '#e8f5e9',
};

export const MATCH_SECONDS = 120;   // 2:00 on the clock
export const GOAL_CELEBRATE_MS = 2200;
export const KICKOFF_FREEZE_MS = 900;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Azure FC',
    short: 'AZU',
    kit: '#2f7fe0',
    kitDark: '#1d5cb3',
    trim: '#ffffff',
    socks: '#9cc3f5',
    attacksRight: true,
  },
  away: {
    key: 'away',
    name: 'Crimson Rovers',
    short: 'CRI',
    kit: '#d93a3a',
    kitDark: '#a82323',
    trim: '#ffd23e',
    socks: '#f2a0a0',
    attacksRight: false,
  },
};

// Formation slots as fractions of the pitch (x: 0 = own goal, 1 = enemy goal).
// 5-a-side: 1 goalkeeper, 2 defenders, 1 midfielder, 1 forward.
export const FORMATION = [
  { role: 'GK', x: 0.05, y: 0.50, num: 1 },
  { role: 'DF', x: 0.26, y: 0.28, num: 2 },
  { role: 'DF', x: 0.26, y: 0.72, num: 3 },
  { role: 'MF', x: 0.50, y: 0.50, num: 8 },
  { role: 'FW', x: 0.70, y: 0.50, num: 9 },
];

export const TUNE = {
  playerRadius: 13,
  ballRadius: 8,
  walkSpeed: 205,
  sprintSpeed: 305,
  aiSpeed: 195,
  gkSpeed: 225,
  accel: 1500,
  friction: 0.985,        // ball roll friction per frame at 60fps
  ballStop: 6,
  dribbleDist: 26,        // ball sits this far ahead of its carrier
  passSpeed: 520,
  passLead: 0.35,         // seconds of receiver velocity led into a pass
  shootSpeed: 640,
  shootLift: 260,         // vertical velocity of a shot (ball rises)
  gravity: 620,           // pulls the lifted ball back to the turf
  tackleRange: 24,
  tackleCooldown: 0.9,    // seconds between steals by the same player
  stealChance: 0.55,      // a challenge wins the ball this often
  staminaMax: 100,
  staminaDrain: 34,       // per second of sprinting
  staminaRegen: 16,       // per second while not sprinting
  staminaMinSprint: 12,   // need this much to start a sprint
  aiShootRange: 300,      // AI shoots inside this distance to goal
  aiShootChance: 0.9,     // per second in range with a lane
  aiPressDist: 260,
};

// Crowd dots drawn in the stands; colours are shirt colours of both sets of fans.
export const CROWD_COLORS = ['#2f7fe0', '#d93a3a', '#ffd23e', '#ffffff', '#7ec850', '#f2a0a0', '#9cc3f5'];
