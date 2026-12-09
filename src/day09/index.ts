// dbg(...) logs only when a run is not known to be correct.
import run, { dbg } from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import {
  add,
  bfs,
  chars,
  DIRS4,
  DOWN,
  Grid,
  LEFT,
  RIGHT,
  sum,
  UP,
  type Point,
} from "#lib"

const parseInput = (rawInput: string) => {
  return new Grid(chars(rawInput))
}

const constraints: Record<string, Point[]> = {
  "|": [UP, DOWN],
  "-": [LEFT, RIGHT],
  F: [DOWN, RIGHT],
  "7": [DOWN, LEFT],
  L: [UP, RIGHT],
  J: [UP, LEFT],
}

const time: Record<string, number> = {
  "|": 2,
  "-": 3,
  F: 5,
  "7": 7,
  L: 11,
  J: 13,
}

const totalTime = (g: Grid) => {
  return sum(
    g
      .findAll((v) => v in time)
      .map(([x, y]) => time[g.get([x, y])!] * (1 + y + 1000 * x)),
  )
}

const findFit = (g: Grid, p: Point) => {
  return Object.keys(constraints).filter((shape) =>
    DIRS4.every((d) => {
      const n = add(p, d)
      const v = g.get(n)
      if (v === ".") return true

      const neighborLinksBack =
        constraints[v!]?.some((e) => add(n, e).join() === p.join()) ?? false
      return constraints[shape].includes(d) === neighborLinksBack
    }),
  )
}

const deduce = (g: Grid) => {
  let placed = 0
  let changed = true

  while (changed) {
    changed = false

    for (const p of g.findAll(".")) {
      const fits = findFit(g, p)

      if (!fits.length) {
        dbg("deduce dead end at", p, "after placing", placed)
        return false
      }

      if (fits.length === 1) {
        g.set(p, fits[0])
        placed++
        changed = true
      }
    }
  }

  dbg("deduce placed", placed, " unresolved", g.findAll(".").length)
  return true
}

const part1 = (rawInput: string) => {
  const input = parseInput(rawInput)
  deduce(input)
  dbg(input.toString())
  return totalTime(input)
}

const next = (g: Grid) => (p: Point) => {
  return (constraints[g.get(p)!] ?? [])
    .map((d) => add(p, d))
    .filter((n) =>
      constraints[g.get(n)!]?.some((d) => add(n, d).join() === p.join()),
    )
}

const connected = (g: Grid) => {
  const traces = g.findAll((v) => v in constraints)
  const reached = bfs(traces[0], next(g)).dist.size
  dbg("connected reached", reached, "of", traces.length)
  return reached === traces.length
}

const pointsAt = (g: Grid, p: Point, q: Point) => {
  return (
    g.get(p) === "." ||
    constraints[g.get(p)!]?.some((d) => add(p, d).join() === q.join())
  )
}

const maybe = (g: Grid) => {
  const traces = g.findAll((v) => v in constraints)
  const linked = (p: Point) =>
    g.neighbors(p).filter((n) => pointsAt(g, p, n) && pointsAt(g, n, p))

  const reached = bfs(traces[0], linked).dist
  const ok = traces.every((t) => reached.has(String(t)))
  if (!ok)
    dbg("maybe pruned,", reached.size, "of", traces.length, "traces reachable")
  return ok
}

const solve = (g: Grid): Grid | undefined => {
  if (!deduce(g) || !maybe(g)) return

  const p = g
    .findAll(".")
    .sort((a, b) => findFit(g, a).length - findFit(g, b).length)[0]

  if (!p) {
    const ok = connected(g)
    dbg("solve grid full, connected =", ok)
    return ok ? g : undefined
  }

  const fits = findFit(g, p)
  dbg("solve branching at", p, "over", fits)

  for (const decision of fits) {
    const c = g.clone()
    c.set(p, decision)

    const result = solve(c)
    if (result) return result

    dbg("solve backtrack from", p, "=", decision)
  }
}

const part2 = (rawInput: string) => {
  const input = parseInput(rawInput)
  const g = solve(input)!
  dbg(g.toString())
  return totalTime(g)
}

run({
  part1: {
    tests: [
      {
        input: `
        F-7
        |#|
        L-J
        `,
        expected: 50104,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
        F-7#F7
        L.....
        F..JF.
        L..7..
        F.....
        L-J#LJ`,
        expected: 662985,
      },
      {
        input: `
        F7F-.....7
        |||F..|L..
        ..||FJL-..
        ...LJF-..J
        L..7#L..-7
        F..JF-.F7|
        |F7#L..|||
        |||F...JLJ
        ||||..---7
        LJLJL----J`,
        expected: 2663193,
      },
    ],
    solution: part2,
  },
  onlyTests: false,
})
