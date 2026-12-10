// dbg(...) logs only when a run is not known to be correct.
import run, { dbg } from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import { lines } from "#lib"

const parseInput = (rawInput: string) => {
  return lines(rawInput)
}

const part1 = (rawInput: string) => {
  const input = parseInput(rawInput)
  dbg(input)
  return
}

const part2 = (rawInput: string) => {
  const input = parseInput(rawInput)

  return
}

run({
  part1: {
    tests: [
      {
        input: `

        `,
        expected: "",
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      // {
      //   input: ``,
      //   expected: "",
      // },
    ],
    solution: part2,
  },
  onlyTests: false,
})
