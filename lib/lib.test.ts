import { styleText } from "node:util"
import { test } from "node:test"
import assert from "node:assert/strict"
import {
  DIRS8,
  DOWN,
  Graph,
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
  perms,
  product,
  range,
  showPoints,
  sortedEntries,
  slidingWindow,
  slidingWindowMap,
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
  assert.equal([...perms("abc")].length, 6)
  assert.deepEqual(
    [...perms("ab")],
    [
      ["a", "b"],
      ["b", "a"],
    ],
  )
  assert.equal([...perms([])].length, 1)
  assert.deepEqual(
    [...counter("abca")],
    [
      ["a", 2],
      ["b", 1],
      ["c", 1],
    ],
  )

  const counts = counter("abacaa")
  assert.deepEqual(sortedEntries(counts), [
    ["a", 4],
    ["b", 1],
    ["c", 1],
  ])
  assert.deepEqual(sortedEntries(counts, (a, b) => a[1] - b[1])[0], ["b", 1])
  assert.deepEqual(
    sortedEntries(counts, (a, b) => b[0].localeCompare(a[0])),
    [
      ["c", 1],
      ["b", 1],
      ["a", 4],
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

test("showPoints renders a compact point map", () => {
  const points: Point[] = [
    [0, 0],
    [1, 0],
    [2, 0],
    [0, 1],
  ]
  assert.equal(showPoints(points), "###\n#..")
  assert.equal(showPoints(points, { on: "X", off: " " }), "XXX\nX  ")
  assert.equal(showPoints([]), "")
})

test("grid from points", () => {
  const g = Grid.fromPoints<number>(
    [
      [1, 1],
      [3, 2],
    ],
    { value: 1, blank: 0 },
  )
  assert.equal(g.width, 3)
  assert.equal(g.height, 2)
  assert.equal(g.get([0, 0]), 1)
  assert.equal(g.get([2, 1]), 1)
  assert.equal(g.get([1, 0]), 0)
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

test("graph adds nodes and edges and finds paths", () => {
  const g = new Graph<string>()
    .addNode("a")
    .addEdge("a", "b")
    .addUndirectedEdge("b", "c")
    .addEdges("d", ["a", "c"])

  assert.equal(g.size, 4)
  assert.equal(g.edgeCount, 5)
  assert.ok(g.has("a"))
  assert.ok(!g.has("z"))
  assert.deepEqual(g.adjacent("b"), ["c"])
  assert.deepEqual(g.neighbors("d"), [
    ["a", 1],
    ["c", 1],
  ])
  assert.equal(g.cost("a", "b"), 1)
  assert.equal(g.cost("b", "a"), undefined)
  assert.deepEqual(g.incoming("a"), [["d", 1]])
  assert.deepEqual(g.incoming("c"), [
    ["b", 1],
    ["d", 1],
  ])

  assert.deepEqual(g.shortestPath("a", "c"), ["a", "b", "c"])
  assert.equal(g.distance("a", "c"), 2)
  assert.equal(g.shortestPath("c", "a"), undefined)
  assert.equal(g.distance("c", "a"), undefined)
})

test("graph respects weighted edges", () => {
  const g = Graph.fromEdges<string>(
    [
      ["a", "b", 10],
      ["a", "c", 1],
      ["c", "d", 1],
      ["d", "b", 1],
    ],
    { directed: true },
  )

  assert.equal(g.distance("a", "b"), 3)
  assert.deepEqual(g.shortestPath("a", "b"), ["a", "c", "d", "b"])

  const undirected = Graph.fromEdges<string>(
    [
      ["a", "b"],
      ["b", "c"],
    ],
    { directed: false },
  )
  assert.equal(undirected.distance("c", "a"), 2)
  assert.equal(undirected.edgeCount, 4)
})

test("graph supports tuple nodes via key", () => {
  const g = new Graph<Point>(key)
  g.addEdge([0, 0], [1, 0])
  g.addEdge([1, 0], [1, 1])

  assert.deepEqual(g.shortestPath([0, 0], [1, 1]), [
    [0, 0],
    [1, 0],
    [1, 1],
  ])
  assert.equal(g.distance([0, 0], [1, 1]), 2)
})

test("slidingWindow finds the first matching window", () => {
  // Day 6 style: index of the first 4 chars that are all different.
  const marker = "mjqjpqmgbljsphdztnvjfqwrcgsmlb"
  assert.equal(
    slidingWindow(marker, 4, (w) => new Set(w.items).size === 4),
    3,
  )

  // No window matches.
  assert.equal(
    slidingWindow("aaaa", 4, () => false),
    undefined,
  )
  // Too short for even one window.
  assert.equal(
    slidingWindow("abc", 4, () => false),
    undefined,
  )
})

test("slidingWindow exposes start, stop, index, current and dropped", () => {
  const seen: string[] = []
  slidingWindow("abcdef", 3, (w) => {
    seen.push(`${w.items}@${w.start}-${w.stop}`)
  })
  assert.deepEqual(seen, ["abc@0-3", "bcd@1-4", "cde@2-5", "def@3-6"])

  const drops: (string | undefined)[] = []
  slidingWindow("abcd", 2, (w) => {
    drops.push(w.dropped)
  })
  assert.deepEqual(drops, [undefined, "a", "b"])

  let last
  slidingWindow("abcd", 2, (w) => {
    last = { index: w.index, current: w.current }
  })
  assert.deepEqual(last, { index: 3, current: "d" })
})

test("slidingWindow returns an index when check returns one", () => {
  // Return the 1-based end of the window instead of the start.
  assert.equal(
    slidingWindow("aabb", 4, (w) => w.start === 0 && w.stop),
    4,
  )
  assert.equal(
    slidingWindow("abab", 4, (w) => new Set(w.items).size === 1 && w.stop),
    undefined,
  )
})

test("slidingWindow works over arrays and keeps array windows", () => {
  assert.deepEqual(
    slidingWindowMap([10, 20, 30], 2, (w) => w.items),
    [
      [10, 20],
      [20, 30],
    ],
  )
})

test("slidingWindow rejects a bad size", () => {
  for (const size of [0, -1, 1.5, NaN]) {
    assert.throws(() => slidingWindow("abc", size, () => true), RangeError)
  }
})

test("slidingWindowMap collects every window result", () => {
  assert.deepEqual(
    slidingWindowMap("aab", 2, (w) => new Set(w.items).size),
    [1, 2],
  )
  assert.deepEqual(
    slidingWindowMap("abc", 5, (w) => w.start),
    [],
  )
})

test("slidingWindow types follow the input", () => {
  slidingWindowMap("ab", 2, (w) => {
    const items: string = w.items
    const current: string = w.current
    return [items, current]
  })
  const sums = slidingWindowMap([1, 2, 3], 2, (w) => {
    const current: number = w.current
    return w.items.reduce((a, b) => a + b, current)
  })
  assert.deepEqual(sums, [5, 8])
})

test("slidingWindowMap matches slicing by hand", () => {
  for (const input of ["", "a", "abcab", [1, 2, 3, 4]]) {
    for (let size = 1; size <= 6; size++) {
      const expected = []
      for (let i = 0; i + size <= input.length; i++) {
        expected.push(input.slice(i, i + size))
      }
      assert.deepEqual(
        slidingWindowMap(input, size, (w) => w.items),
        expected,
      )
    }
  }
})
