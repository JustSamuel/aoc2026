// dbg(...) logs only when a run is not known to be correct.
import run from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import { chars, Grid, key, type Point } from "#lib"

const parseInput = (rawInput: string) => {
  return new Grid(chars(rawInput))
}

const countSquares = (points: Point[], rotated: boolean) => {
  const trees = new Set(points.map(key))
  let count = 0

  for (const [x1, y1] of points) {
    for (const [x2, y2] of points) {
      // side vector
      const dx = x2 - x1
      const dy = y2 - y1

      // Square must have a size
      if (dx === 0 && dy === 0) continue
      
      // only count axis alligned squares for p1
      if (!rotated && dx !== 0 && dy !== 0) continue

      // check of the other 2 corners exist
      if (
        trees.has(key([x1 - dy, y1 + dx])) &&
        trees.has(key([x2 - dy, y2 + dx]))
      ) {
        count++
      }
    }
  }

  return count / 4
}

const part1 = (rawInput: string) => {
  const input = parseInput(rawInput)
  return countSquares(input.findAll("#"), false)
}

const part2 = (rawInput: string) => {
  const input = parseInput(rawInput)
  return countSquares(input.findAll("#"), true)
}

run({
  part1: {
    tests: [
      {
        input: `
        #...#
        .....
        .....
        .....
        #...#`,
        expected: 1,
      },
      {
        input: `
        #..#
        .##.
        .##.
        #..#`,
        expected: 2,
      },
      {
        input: `
        #.#.#
        .....
        #.#.#
        .....
        #.#.#`,
        expected: 5,
      },
      {
        input: `
        #####
        #####
        #####
        #####
        #####`,
        expected: 30,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
        #...#
        .....
        .....
        .....
        #...#`,
        expected: 1,
      },
      {
        input: `
        ..#..
        .....
        #...#
        .....
        ..#..`,
        expected: 1,
      },
      {
        input: `
        #..#..#
        .......
        .......
        #..#..#
        .......
        .......
        #..#..#`,
        expected: 6,
      },
      {
        input: `
        #.###
        .##.#
        ##.##
        .#.#.
        .##.#`,
        expected: 5,
      },
      {
        input: `
        #####
        #####
        #####
        #####
        #####`,
        expected: 50,
      },
    ],
    solution: part2,
  },
  onlyTests: false,
})
