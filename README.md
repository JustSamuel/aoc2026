[![AoC](https://badgen.net/badge/AoC/2026/blue)](https://adventofcode.com/2026)
[![Node](https://badgen.net/badge/Node/v24+/blue)](https://nodejs.org/en/download/)
![Language](https://badgen.net/badge/Language/TypeScript/blue)

# 🎄 Advent of Code 2026 🎄

## Solutions

<!--SOLUTIONS-->

[![Day 01](https://badgen.net/badge/01/%E2%98%85%E2%98%85/green)](src/day01)
[![Day 02](https://badgen.net/badge/02/%E2%98%85%E2%98%85/green)](src/day02)
[![Day 03](https://badgen.net/badge/03/%E2%98%85%E2%98%85/green)](src/day03)
[![Day 04](https://badgen.net/badge/04/%E2%98%85%E2%98%85/green)](src/day04)
[![Day 05](https://badgen.net/badge/05/%E2%98%85%E2%98%85/green)](src/day05)
[![Day 06](https://badgen.net/badge/06/%E2%98%85%E2%98%85/green)](src/day06)
[![Day 07](https://badgen.net/badge/07/%E2%98%85%E2%98%85/green)](src/day07)
[![Day 08](https://badgen.net/badge/08/%E2%98%85%E2%98%85/green)](src/day08)
[![Day 09](https://badgen.net/badge/09/%E2%98%85%E2%98%85/green)](src/day09)
[![Day 10](https://badgen.net/badge/10/%E2%98%85%E2%98%85/green)](src/day10)
[![Day 11](https://badgen.net/badge/11/%E2%98%85%E2%98%85/green)](src/day11)
[![Day 12](https://badgen.net/badge/12/%E2%98%85%E2%98%85/green)](src/day12)

<!--/SOLUTIONS-->

_Click a badge to open that day._

## Setup

```bash
pnpm install
cp .env.example .env   # then fill in AOC_SESSION_KEY and AOC_USER_AGENT
```

## Solving a day

```bash
pnpm start 1
```

This creates `src/day01` from `src/template`, fetches the input, runs the solution and reruns it on every save. If a test fails the real input is skipped (set `runInputOnFailure: true` to run it anyway). After a run where all tests pass, a new answer is submitted automatically (multiline answers and the wait after a wrong answer are respected). In the prompt, type `s` to send answers by hand, `k` to stop a stuck run, `h` for help.

Start a day before it unlocks (midnight US Eastern) and the runner counts down, fetches the input the moment it is out, and runs your solution.

Node 24 runs the TypeScript directly, so there is no build step. Run `pnpm typecheck` to type-check and `pnpm test` to test the runner.

Shared helpers (parsing, math, `Grid`, BFS/Dijkstra, `MinHeap`, `memo`) live in [`lib/`](lib) and are imported as `#lib`.

The runner lives in [`runner/`](runner). It is a trimmed rewrite of [aocrunner](https://github.com/caderek/aocrunner) for the 12-day event (24 stars). Day 12 has a single puzzle; its second star comes with all the others.

## Results

<!--RESULTS-->

| Day | Part 1 | Part 2 | Both |
| --: | -----: | -----: | ---: |
| 01 | 0.648 ms | 0.362 ms | 1.01 ms |
| 02 | 0.041 ms | 0.218 ms | 0.259 ms |
| 03 | 25.742 ms | 112.395 ms | 138.137 ms |
| 04 | 0.777 ms | 0.255 ms | 1.032 ms |
| 05 | 0.013 ms | 6.476 ms | 6.488 ms |
| 06 | 5.811 ms | 3.998 ms | 9.809 ms |
| 07 | 2.372 ms | 1079.477 ms | 1081.849 ms |
| 08 | 0.647 ms | 2.646 ms | 3.293 ms |
| 09 | 106.119 ms | 27948.155 ms | 28054.274 ms |
| 10 | 21.838 ms | 1761.676 ms | 1783.513 ms |
| 11 | 0.079 ms | 208.38 ms | 208.459 ms |
| 12 | 429.683 ms | - | 429.683 ms |

**Stars:** 24/24 · **Total time:** 31717.807 ms

<!--/RESULTS-->
