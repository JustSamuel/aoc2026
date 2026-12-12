// dbg(...) logs only when a run is not known to be correct.
import run, { dbg } from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import { lines } from "#lib"

const parseInput = (rawInput: string) =>
  lines(rawInput).map((line) => {
    const [, add, sub, op, limit] = line.match(
      /(?:\+ (-?\d+)|(-?\d+) - acc)(?: if acc ([<>]) (-?\d+))?/,
    )!
    return {
      negate: sub !== undefined,
      x: Number(add ?? sub),
      op,
      limit: Number(limit),
    }
  })

type Instruction = ReturnType<typeof parseInput>[number]

const step = (acc: number, { negate, x, op, limit }: Instruction) => {
  if (op === "<" && acc >= limit) return acc
  if (op === ">" && acc <= limit) return acc
  return negate ? x - acc : x + acc
}

const part1 = (rawInput: string) => {
  const program = parseInput(rawInput)
  const result = program.reduce(step, 2026)
  dbg(result)
  return result
}

// Inclusive on both ends, empty when lo > hi
type Range = [lo: number, hi: number]

const intersect = ([a, b]: Range, [c, d]: Range): Range => [
  Math.max(a, c),
  Math.min(b, d),
]

const merge = (ranges: Range[]) => {
  const merged: Range[] = []
  for (const [lo, hi] of ranges.sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1)
    if (last && lo <= last[1] + 1) last[1] = Math.max(last[1], hi)
    else merged.push([lo, hi])
  }
  return merged
}

const stepBack = (after: Range[], { negate, x, op, limit }: Instruction) => {
  const runs: Range =
    op === "<"
      ? [-Infinity, limit - 1]
      : op === ">"
        ? [limit + 1, Infinity]
        : [-Infinity, Infinity]
  const skips: Range[] =
    op === "<" ? [[limit, Infinity]] : op === ">" ? [[-Infinity, limit]] : []

  const before = after.flatMap((range) => {
    const [lo, hi] = range
    const undone: Range = negate ? [x - hi, x - lo] : [lo - x, hi - x]
    return [intersect(undone, runs), ...skips.map((s) => intersect(range, s))]
  })

  return merge(before.filter(([lo, hi]) => lo <= hi))
}

const part2 = (rawInput: string) => {
  const locations = parseInput(rawInput).reduceRight(stepBack, [[2026, 2026]])
  const count = locations.reduce((sum, [lo, hi]) => sum + hi - lo + 1, 0)
  dbg(count)
  return count
}

run({
  part1: {
    tests: [
      {
        input: `
        acc = acc + 48 if acc < 460
        acc = 1538 - acc
        acc = 2109 - acc if acc > 1055
        acc = acc + 513
        acc = acc + -8 if acc > 1554
        acc = 3937 - acc
        acc = 4773 - acc if acc > 2385
        acc = acc + 1 if acc > 2380
        acc = 4765 - acc if acc < 2382
        acc = acc + -1 if acc < 2384
        acc = 4769 - acc if acc < 2385
        acc = acc + -359
        `,
        expected: 3545,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
        acc = acc + 48 if acc < 460
        acc = 1538 - acc
        acc = 2109 - acc if acc > 1055
        acc = acc + 513
        acc = acc + -8 if acc > 1554
        acc = 3937 - acc
        acc = 4773 - acc if acc > 2385
        acc = acc + 1 if acc > 2380
        acc = 4765 - acc if acc < 2382
        acc = acc + -1 if acc < 2384
        acc = 4769 - acc if acc < 2385
        acc = acc + -359
        `,
        expected: 40,
      },
    ],
    solution: part2,
  },
  onlyTests: false,
})
