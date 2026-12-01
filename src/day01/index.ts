// dbg(...) logs only when a run is not known to be correct.
import run, { dbg } from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import { counter, dijkstra, ints, lines, sortedEntries } from "#lib"

const parseInput = (rawInput: string) => {
  return ints(rawInput)
}

const part1 = (rawInput: string) => {
  const input = parseInput(rawInput)
  const c = counter(input)
  const s = sortedEntries(c)
  dbg(s)
  return s[0][0] * s[1][0] * s[2][0]
}

const part2 = (rawInput: string) => {
  const input = parseInput(rawInput)
  const c = counter(input)
  const s = sortedEntries(c).reverse()
  dbg(s)
  return s[0][0] * s[1][0] * s[2][0]
}

run({
  part1: {
    tests: [
      {
        input: `
        57
        57
        55
        57
        76
        78
        57
        45
        43
        78
        43
        76
        43
        78
        57
        45
        57
        76
        43
        43
        76`,
        expected: 186276,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
        57
        57
        55
        57
        76
        78
        57
        45
        43
        78
        43
        76
        43
        78
        57
        45
        57
        76
        43
        43
        76`,
        expected: 193050,
      },
    ],
    solution: part2,
  },
  onlyTests: false,
})
