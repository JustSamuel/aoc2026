// dbg(...) logs only when a run is not known to be correct.
import run, { dbg } from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import { add, bfs, blocks, dijkstra, DIRS4, Grid, key, memo, unkey, type Point } from "#lib"

const parseInput = (rawInput: string) =>
  blocks(rawInput).map((block) => {
    const grid = Grid.parse(block)
    const walls = new Set(grid.findAll("#").map(key))
    const robots = new Set(grid.findAll("@").map(key))
    const shelters = new Set(grid.findAll("S").map(key))
    return { grid, walls, robots, shelters }
  })

type Region = ReturnType<typeof parseInput>[number]

const solve = ({ grid, robots, shelters }: Region) => {
  const open = (p: Point) => grid.neighbors(p).filter((n) => grid.get(n) !== "#")
  const dists = [...robots].map((robot) => bfs(unkey(robot), open).dist)

  const best = memo((i: number, free: string[]): number => {
    if (i === dists.length) {
      return 0
    }

    const options = free.map((shelter) => {
      const steps = dists[i].get(shelter) ?? Infinity
      const rest = free.filter((s) => s !== shelter)
      return steps + best(i + 1, rest)
    })
    return Math.min(...options)
  })

  return best(0, [...shelters])
}

const part1 = (rawInput: string) => {
  const regions = parseInput(rawInput)
  for (const { grid } of regions) {
    dbg(grid.toString())
  }
  dbg(regions.map(solve))
  let result = 1
  for (const r of regions) {
    result *= solve(r)
  }
  return result
}

const solve2 = ({ grid, robots, shelters }: Region) => { 

  const step = (state: string[], d: Point) => {
    const ahead = ([x, y]: Point) => x * d[0] + y * d[1]
    const frontFirst = state.map(unkey).sort((a, b) => ahead(b) - ahead(a))
    const occupied = new Set<string>()

    for (const p of frontFirst) {
      const n = add(p, d)
      const blocked = grid.get(n) === '#' || occupied.has(key(n))
      occupied.add(key(blocked ? p : n))
    }
    return [...occupied].sort()
  }

  const open = (p: Point) => grid.neighbors(p).filter((n) => grid.get(n) !== "#")
  const toShelter = new Map<string, number>()

  for (const s of shelters) {
    for (const [cell, d] of bfs(unkey(s), open).dist) {
      toShelter.set(cell, Math.min(d, toShelter.get(cell) ?? Infinity))
    }
  }

  const left = (state: string[]) => Math.max(...state.map((r) => toShelter.get(r)!))
  
  const next = (state: string[]) =>
    DIRS4.map((d): [string[], number] => {
      const to = step(state, d)
      return [to, 1 + left(to) - left(state)]
    })

  const start = [...robots].sort()
  const goal = (state: string[]) => state.every((r) => shelters.has(r))

  return dijkstra(start, next, { goal }).found!.dist + left(start)
}

const part2 = (rawInput: string) => {
  const regions = parseInput(rawInput)
  let score = 1;
  for (const r of regions) {
    score *= solve2(r)
  }
  return score
}

run({
  part1: {
    tests: [
      {
        input: `
        ###################
        #@#...#@....#@....#
        #.#.#.#.###.#.#####
        #...#.#.#.#.#.#...#
        #.#####.#.#.#.#.#.#
        #....S#...#S#...#S#
        ###################`,
        expected: 28,
      },
      {
        input: `
        ###################
        #@#...#@....#@....#
        #.#.#.#.###.#.#####
        #...#.#.#.#.#.#...#
        #.#####.#.#.#.#.#.#
        #....S#...#S#...#S#
        ###################

        #########################
        #@..#.#@....#@..#.#@....#
        #.###.#.#####.#.#.#####.#
        #.....#.#...#.#.#.#.#...#
        #####.#.#.###.###.#.#.###
        #....S#....S#....S#....S#
        #########################

        #########################
        #@..#...#@....#.#@......#
        #.#.#.#.#.#####.#.#.#####
        #.#...#.#.#.....#.#.....#
        #.#######.#.###.#.#####.#
        #...#...#.#...#.#.#...#.#
        #.#.#.###.###.#.#.###.#.#
        #.#....S#.....#S#...#..S#
        #########################
        `,
        expected: 48384,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
        ###################
        #@#...#@....#@....#
        #.#.#.#.###.#.#####
        #...#.#.#.#.#.#...#
        #.#####.#.#.#.#.#.#
        #....S#...#S#...#S#
        ###################
        `,
        expected: 21,
      },
      {
        input: `
        #########################
        #@..#...#@....#.#@......#
        #.#.#.#.#.#####.#.#.#####
        #.#...#.#.#.....#.#.....#
        #.#######.#.###.#.#####.#
        #...#...#.#...#.#.#...#.#
        #.#.#.###.###.#.#.###.#.#
        #.#....S#.....#S#...#..S#
        #########################
        `,
        expected: 34,
      },
    ],
    solution: part2,
  },
  onlyTests: false,
})
