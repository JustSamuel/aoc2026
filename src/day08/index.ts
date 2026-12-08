// dbg(...) logs only when a run is not known to be correct.
import run, { dbg } from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import { ints } from "#lib"

const parseInput = (rawInput: string) => {
  const seed = rawInput.match(/Seed:\s*(\S+)/)![1]
  const [start, length] = ints(rawInput)
  return { seed, start, length }
}

const part1 = (rawInput: string) => {
  const { seed, start, length } = parseInput(rawInput)
  let s = seed
  dbg(s)

  for (let n = 1; s.length < start - 1 + length; n++) {
    dbg(s, s.slice(n - 1, 2 * n - 1), n - 1, 2 * n - 1)
    s += [...s.slice(n - 1, 2 * n - 1)].reverse().join("")
  }

  return s.slice(start - 1, start - 1 + length)
}

const part2 = (rawInput: string) => {
  const { seed, start, length } = parseInput(rawInput)
  const L = seed.length
  const first = start + 100000000000000 - 1

  const lengthAfter = (step: number) => {
    dbg(step, L + (step * (step + 1)) / 2)
    return L + (step * (step + 1)) / 2
  }

  // binary search
  const search = (index: number) => {
    let low = 1
    let high = 100000000000000
    while (low < high) {
      const mid = Math.floor((low + high) / 2)
      if (lengthAfter(mid) > index) high = mid
      else low = mid + 1
    }
    return low
  }

  const from = (index: number) => {
    const step = search(index)
    const offsetInBlock = index - lengthAfter(step - 1)
    const lastSliceIndex = 2 * step - 2
    return lastSliceIndex - offsetInBlock
  }

  const letterAt = (index: number) => {
    while (index >= seed.length) index = from(index)
    return seed[index]
  }

  let password = ""
  for (let i = 0; i < length; i++) {
    password += letterAt(first + i)
  }
  return password
}

run({
  part1: {
    tests: [
      {
        input: `
        Seed: abcde
        Password start: 60
        Password length: 8
`,
        expected: "dceacbed",
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
        Seed: abcde
        Password start: 60
        Password length: 8
`,
        expected: "edebcaac",
      },
    ],
    solution: part2,
  },
  onlyTests: false,
})
