// dbg(...) logs only when a run is not known to be correct.
import run, { dbg } from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import { lines } from "#lib"

const parseInput = (rawInput: string) => {
  return lines(rawInput)
}

const getInstr = (pattern: string) => {
  // cut the pattern into chunks of prefixes and test if it works.
  // the ? don't matter since either it "collapses" or its "free".
  for (let length = 1; length <= pattern.length; length++) {
    let valid = true

    for (let p = 0; p < length && valid; p++) {
      let required: string | undefined

      // loop over i+n*pattern length
      for (let i = p; i < pattern.length; i += length) {
        const char = pattern[i]
        
        if (char === "?") continue
        if (required && required !== char) {
          valid = false
          break
        }
        
        required = char
      }
    }

    if (valid) return length
  }

  return 0
}

const part1 = (rawInput: string) => {
  const input = parseInput(rawInput)
  dbg(input)

  let score = 0;
  input.forEach((pattern) => {
    score += getInstr(pattern)
  })
  return score
}

const part2 = (rawInput: string) => {
  const pattern = parseInput(rawInput).join("")
  dbg(pattern)

  return getInstr(pattern)
}

run({
  part1: {
    tests: [
      {
        input: `
        rgbrgbrgbr
        `,
        expected: 3,
      },
      {
        input: `
        ??bg?v??
        `,
        expected: 4,
      },
      {
        input: `
        ??b?????
        `,
        expected: 1,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
        rro??
        ?g
        ?g???
        ??r?????
        ??g?
        ??
        yy?v?o
        ???v
        b?g??
        ?y??v?or
        ????r?o
        ??
        ?????
        ?r??v?r
`,
        expected: 16,
      },
    ],
    solution: part2,
  },
  onlyTests: false,
})
