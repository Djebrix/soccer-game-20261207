[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Djebrix/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Djebrix/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Striker Valley — Make the best soccer game

A complete, original 5-a-side arcade soccer game that plays offline in a
desktop browser from static files. No network requests, no libraries, no
build step: open `game/index.html` (or serve `game/` with any static server)
and play.

**Azure FC** (blue, you) vs **Crimson Rovers** (red, AI) in a 2-minute match
on a full marked pitch with two goals, a scoreboard and a clock.

## How to play

| Control | Action |
| --- | --- |
| WASD / Arrow keys | Move the highlighted player |
| X or K | Pass to the best teammate in your direction |
| Space, J, or mouse click | Shoot — toward the goal, or toward the clicked spot |
| Shift | Sprint (drains stamina, shown under the scoreboard) |
| Q | Switch to another teammate |
| M | Mute / unmute sound |
| R | Restart after full time |
| Enter / click | Start from the title screen |

The nearest Azure outfield player to the ball is controlled automatically;
possession switches control to whoever can reach the ball. Teammates hold
formation, make supporting runs and press when you lose the ball. The
opposition presses your carrier, marks your runners and shoots when it gets
a sight of goal. Goalkeepers guard their line and rush loose balls.

A goal triggers a celebration banner, a crowd roar and a kickoff reset.
When the clock hits 00:00 the full-time whistle blows and the result screen
shows the score, shots and a restart prompt.

## Feel

- Passes travel with a lead on the receiver; shots rise off the turf with a
  shadow that shrinks as the ball climbs, and rattle the woodwork.
- Stamina matters: sprinting drains it, walking it back restores it, and an
  exhausted player cannot sprint.
- Synthesised sound only (Web Audio, no audio files): whistle, kick thump,
  crowd cheer and a click. Nothing is fetched from the network.

## Layout

- `game/index.html` — page, canvas, HUD shell
- `game/src/config.js` — pitch, teams, formations, tuning
- `game/src/input.js` — keyboard + mouse state
- `game/src/audio.js` — synthesised whistle, kick and crowd
- `game/src/physics.js` — ball and player movement, tackles, goals
- `game/src/ai.js` — teammate support runs and opponent pressing
- `game/src/render.js` — pitch, players, ball, scoreboard, screens
- `game/src/game.js` — match state machine, goals, clock, stats
- `game/src/main.js` — bootstrap, loop, screenshot modes
- `main.ts` — make.fun hand-in program (copies `game/` + `screenshots/`,
  writes `dossier.json` via `vendor/makefun-game.ts`)
- `screenshots/` — 4 real renders of the game (title, play, goal, full time)

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or open `game/index.html` directly from disk.

## Hand in (make.fun)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Entry for make.fun bounty `best-soccer-game-20261207-1600`
([competition page](https://make.fun/bounty/best-soccer-game-20261207-1600)).
