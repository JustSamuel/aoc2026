// dbg(...) logs only when a run is not known to be correct.
import run, { dbg } from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import { counter, lines } from "#lib"

const parseInput = (rawInput: string) => {
  return lines(rawInput)[0]
}

const CYCLE = "roygbv"
const COLORS = CYCLE.length

const part1 = (rawInput: string) => {
  const input = parseInput(rawInput)
  let pos = 0
  let distance = 0

  for (const c of input) {
    const target = CYCLE.indexOf(c)

    let step
    if (target === pos) step = 6
    else step = (target - pos + COLORS) % COLORS

    distance += step
    pos = target
  }

  return distance
}

const part2 = (rawInput: string) => {
  const input = parseInput(rawInput)
  let pos = 0
  let distance = 0

  const counts = counter(input)

  for (let i = 0; i < input.length; i++) {
    let step = 0
    let color = CYCLE[pos]

    for (let offset = 1; offset <= COLORS; offset++) {
      const c = CYCLE[(pos + offset) % COLORS]
      if (counts.get(c)) {
        step = offset
        color = c
      }
    }

    distance += step
    counts.set(color, counts.get(color)! - 1)
    pos = (pos + step) % COLORS
  }

  return distance
}

run({
  part1: {
    tests: [
      {
        input: `
roygbv
        `,
        expected: 11,
      },
      {
        input: `
vbgyor
        `,
        expected: 30,
      },
      {
        input: `
vvvvvv
        `,
        expected: 35,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
rybryb
        `,
        expected: 32,
      },
      {
        input: `
vrvbvg
        `,
        expected: 33,
      },
      {
        input: `
groovyyoyo
        `,
        expected: 55,
      },
      {
        input: `
roygbvroygbvroygbv
        `,
        expected: 103,
      },
    ],
    solution: part2,
  },
  onlyTests: false,
})
