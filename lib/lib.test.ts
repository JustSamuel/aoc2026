import { styleText } from "node:util"
import { test } from "node:test"
import assert from "node:assert/strict"
import {
  DIRS8,
  DOWN,
  Grid,
  MinHeap,
  RIGHT,
  UP,
  add,
  bfs,
  blocks,
  chars,
  counter,
  digits,
  dijkstra,
  gcd,
  ints,
  key,
  lcm,
  lines,
  manhattan,
  memo,
  mod,
  product,
  range,
  sum,
  turnLeft,
  turnRight,
  unkey,
  type Point,
} from "./index.ts"

test("parse", () => {
  assert.deepEqual(lines("a\nb\n"), ["a", "b"])
  assert.deepEqual(blocks("a\nb\n\nc\n"), ["a\nb", "c"])
  assert.deepEqual(ints("x=-3, y=12 to 4-5"), [-3, 12, 4, -5])
  assert.deepEqual(digits("a1b23"), [1, 2, 3])
  assert.deepEqual(chars("12\n34", Number), [
    [1, 2],
    [3, 4],
  ])
})

test("math", () => {
  assert.equal(sum([1, 2, 3]), 6)
  assert.equal(product([2, 3, 4]), 24)
  assert.equal(gcd(12, -18), 6)
  assert.equal(lcm(4, 6, 10), 60)
  assert.equal(mod(-1, 5), 4)
  assert.deepEqual(range(3), [0, 1, 2])
  assert.deepEqual(range(2, 5), [2, 3, 4])
  assert.deepEqual(range(5, 0, -2), [5, 3, 1])
  assert.deepEqual(
    [...counter("abca")],
    [
      ["a", 2],
      ["b", 1],
      ["c", 1],
    ],
  )
})

test("points and directions", () => {
  assert.deepEqual(add([1, 1], RIGHT, 3), [4, 1])
  assert.deepEqual(turnRight(UP), RIGHT)
  assert.deepEqual(turnLeft(RIGHT), UP)
  assert.deepEqual(turnRight(RIGHT), DOWN)
  assert.ok(!Object.is(turnLeft(UP)[1], -0))
  assert.equal(manhattan([0, 0], [3, -4]), 7)
  assert.deepEqual(unkey(key([3, -4])), [3, -4])
})

test("grid", () => {
  const g = Grid.parse("#.S\n...\n.E#")
  assert.equal(g.width, 3)
  assert.equal(g.height, 3)
  assert.deepEqual(g.find("S"), [2, 0])
  assert.deepEqual(g.findAll("#"), [
    [0, 0],
    [2, 2],
  ])
  assert.equal(g.get([5, 5]), undefined)
  assert.deepEqual(g.neighbors([0, 0]), [
    [1, 0],
    [0, 1],
  ])
  assert.equal(g.neighbors([1, 1], DIRS8).length, 8)
  assert.equal(g.rotate().toString(), ". . #\nE . .\n# . S")
  assert.equal(g.transpose().toString(), "# . .\n. . E\nS . #")

  const copy = g.clone()
  copy.set([0, 0], "@")
  assert.equal(g.get([0, 0]), "#")
  assert.equal(Grid.filled(2, 1, 0).toString(), "0 0")
})

test("grid toString pads columns and marks cells", () => {
  const g = new Grid([
    [1, 100],
    [20, 3],
  ])
  assert.equal(g.toString(), " 1 100\n20   3")

  const marked = g.toString(String, (v) => (v > 50 ? "red" : undefined))
  assert.equal(marked, " 1 " + styleText("red", "100") + "\n20   3")
})

test("heap pops in priority order", () => {
  const heap = new MinHeap<string>()
  for (const [item, p] of [
    ["c", 3],
    ["a", 1],
    ["d", 4],
    ["b", 2],
  ] as const)
    heap.push(item, p)
  const out: string[] = []
  while (heap.size) out.push(heap.pop()!.item)
  assert.deepEqual(out, ["a", "b", "c", "d"])
  assert.equal(heap.pop(), undefined)
})

const maze = Grid.parse(
  `
S.#.
..#.
....
#..E
`.trim(),
)
const open = (p: Point) => maze.neighbors(p).filter((n) => maze.get(n) !== "#")

test("bfs finds the shortest path in a maze", () => {
  const start = maze.find("S")!
  const end = maze.find("E")!
  const { found, path, dist } = bfs(start, open, {
    key,
    goal: (p) => key(p) === key(end),
  })

  assert.equal(found?.dist, 6)
  assert.equal(path(found!.node).length, 7)
  assert.deepEqual(path(found!.node)[0], start)
  assert.ok(dist.size > 1)
})

test("bfs without a goal reaches every open cell", () => {
  const { dist } = bfs(maze.find("S")!, open, { key })
  assert.equal(dist.size, maze.findAll((v) => v !== "#").length)
})

test("dijkstra prefers the cheaper longer route", () => {
  const edges: Record<string, [string, number][]> = {
    a: [
      ["b", 10],
      ["c", 1],
    ],
    c: [["d", 1]],
    d: [["b", 1]],
    b: [],
  }
  const { found, path } = dijkstra("a", (n) => edges[n], {
    goal: (n) => n === "b",
  })
  assert.equal(found?.dist, 3)
  assert.deepEqual(path("b"), ["a", "c", "d", "b"])
})

test("memo caches by arguments", () => {
  let calls = 0
  const fib = memo((n: number): number => {
    calls++
    return n < 2 ? n : fib(n - 1) + fib(n - 2)
  })
  assert.equal(fib(80), 23416728348467685)
  assert.equal(calls, 81)
})
