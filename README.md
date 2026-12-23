# Scrabble — Word Game by Azmat Ali

A colorful, fully responsive Scrabble-style word game built with plain HTML, CSS, and JavaScript — no frameworks, no build tools, no server required.

![Scrabble board](scr1.png)

**Live demo:** https://azmataliakbar.github.io/scrabble-game-by-azmat-ali-akbar/

## Features

- 1 player vs computer, or 2 / 3 / 4 player hotseat
- Board sizes: 9×9, 11×11 (default) and 15×15
- Offline dictionary with ~359,000 English words
- Color-coded premium squares (DL, TL, DW, TW) with correct scoring
- Blank tiles, +50 bingo bonus, swap and pass actions
- Sound effects generated live with the Web Audio API
- Responsive layout from 270px-wide phones up to desktop
- Open Graph / social preview tags

## How to run

Open `index.html` in any modern browser. There is no install or build step.

## How to play

1. Choose the number of players (1 = you vs the computer) and a board size, then press **Start Game**.
2. On your turn, tap tiles in your rack, then tap empty squares to place them in a straight line (left-to-right or top-to-bottom).
3. Press **Play** to submit the word. Invalid placements are rejected.
4. The first word must cover the center star; every later word must touch at least one existing tile.
5. Use **Swap** to exchange your tiles (you lose the turn), or **Pass** to skip.

## Rules and scoring

**Letter values**

| Points | Letters |
|--------|---------|
| 1 | A E I O N R T L S U |
| 2 | D G |
| 3 | B C M P |
| 4 | F H V W Y |
| 5 | K |
| 8 | J X |
| 10 | Q Z |

**Premium squares** (applied only on the turn they are covered):

- **DL / TL** — double / triple the letter value
- **DW / TW** — double / triple the whole word value

**Other rules**

- **Bingo:** using all 7 tiles in one turn adds +50 points.
- **Blanks:** each blank tile is a wildcard (any letter) but scores 0 points.
- **End of game:** the game ends when the bag is empty and a player empties their rack, or after several consecutive passes. Each player subtracts the value of their remaining tiles; a player who emptied their rack gains the sum of all opponents' remaining tile values.

## Design and architecture

All logic lives in four files:

| File | Purpose |
|------|---------|
| `index.html` | Page structure, setup and game screens, overlays |
| `style.css` | Responsive, colorful board and tile styling |
| `script.js` | Game engine, validation, scoring, AI, UI, audio |
| `words.js` | Dictionary loaded as a `Set` for O(1) lookups |

Key modules inside `script.js`:

- **Board** — a 2D array of cells plus a premium-square map (`DL`/`TL`/`DW`/`TW`).
- **Tile bag** — the standard 100-tile English distribution, shuffled with the Fisher–Yates algorithm.
- **Validation** — `validateAndScore()` checks that a play is a single straight line, connects to existing tiles (or covers the center on the first move), has no gaps, and that every word formed is in the dictionary.
- **Scoring** — `scoreWord()` sums letter values, applies letter and word multipliers only on newly-covered premium squares, and adds the bingo bonus.
- **AI** — `findBestMove()` generates every word possible from the computer's rack (including blank wildcards), tries every legal placement, scores each with the same validator, and picks the highest-scoring move. It also tries one-letter extensions of existing words (hooks).
- **Audio** — short tones synthesized with the Web Audio API (no audio files).
- **UI** — the board and rack are re-rendered as CSS Grid; tap-to-place interaction is touch-friendly for mobile.

### Responsive design

The board uses `width: min(94vw, 560px)` with `aspect-ratio: 1`, so it scales to any screen. A resize handler sets a `--cell-px` custom property that sizes letters, scores, and premium labels proportionally. The scoreboard and turn indicator are pinned to the top, and the rack sits directly under the board so everything stays visible on small phones.

## Credit

Game designed and built by **Azmat Ali**.
