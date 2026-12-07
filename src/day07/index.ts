import run from "#runner"
import { add, sub, lines, runPython, type Point } from "#lib"

type Rule =
  | { id: string; kind: "at"; point: Point }
  | { id: string; kind: "offset"; from: string; delta: Point }
  | { id: string; kind: "between"; a: string; b: string }

const parseInput = (rawInput: string): Rule[] =>
  lines(rawInput).map((line) => {
    const [id, relation] = line.split(" is ")
    let m: RegExpMatchArray | null

    if ((m = relation.match(/^at (-?\d+),(-?\d+)$/)))
      return { id, kind: "at", point: [Number(m[1]), Number(m[2])] }

    if ((m = relation.match(/^([+-]?\d+),([+-]?\d+) from ([A-Z]+)$/)))
      return {
        id,
        kind: "offset",
        from: m[3],
        delta: [Number(m[1]), Number(m[2])],
      }

    m = relation.match(/^between ([A-Z]+) and ([A-Z]+)$/)!
    return { id, kind: "between", a: m[1], b: m[2] }
  })

const midpoint = (a: Point, b: Point): Point => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
]
const mirror = (point: Point, centre: Point): Point => [
  2 * centre[0] - point[0],
  2 * centre[1] - point[1],
]

const derive = (
  rule: Rule,
  positions: Map<string, Point>,
): [string, Point][] => {
  if (rule.kind === "at") return [[rule.id, rule.point]]

  const self = positions.get(rule.id)

  if (rule.kind === "offset") {
    const from = positions.get(rule.from)
    if (from) return [[rule.id, add(from, rule.delta)]]
    if (self) return [[rule.from, sub(self, rule.delta)]]
    return []
  }

  const a = positions.get(rule.a)
  const b = positions.get(rule.b)
  if (a && b) return [[rule.id, midpoint(a, b)]]
  if (self && a) return [[rule.b, mirror(a, self)]]
  if (self && b) return [[rule.a, mirror(b, self)]]
  return []
}

const part1 = (rawInput: string) => {
  const rules = parseInput(rawInput)
  const positions = new Map<string, Point>()

  for (let changed = true; changed;) {
    changed = false
    for (const rule of rules)
      for (const [id, point] of derive(rule, positions))
        if (!positions.has(id)) {
          positions.set(id, point)
          changed = true
        }
  }

  return positions.get("SHOVEL")!.join()
}

const part2 = (rawInput: string) =>
  runPython<string>(new URL("index.py", import.meta.url), parseInput(rawInput))

run({
  part1: {
    tests: [
      {
        input: `
        A is at 10606,13707
        B is +17,-161 from A
        C is -91,+60 from D
        E is at 10379,13888
        G is +0,-0 from H
        SHOVEL is between F and C
        F is at 9960,13817
        D is between E and B
        `,
        expected: "10185,13797",
      },
    ],
    solution: part1,
  },
  part2: {
    solution: part2,
  },
  onlyTests: false,
})
