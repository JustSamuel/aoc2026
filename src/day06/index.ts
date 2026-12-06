// dbg(...) logs only when a run is not known to be correct.
import run from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import { bounds, Graph, lines, type Edge, type Point } from "#lib"

const parseInput = (rawInput: string) => {
  const edges: Edge<number>[] = []

  for (const line of lines(rawInput)) {
    const [id, connected] = line.split("-")
    const from = Number(id)
    for (const to of connected.split(",")) edges.push([from, Number(to)])
  }

  return Graph.fromEdges(edges, { directed: false })
}

//
// 4--9--2
// |  |  |
// 1--6--5
// |  |  |
// 3--8--7
const layout = (graph: Graph<number>) => {
  const corners = graph.nodes().filter((n) => graph.adjacent(n).length === 2)
  const n = Math.sqrt(graph.nodes().length)
  const a = corners[0]

  // BFS distance from a node
  const distFrom = (start: number) => {
    const { dist } = graph.bfs(start)
    return (node: number) => dist.get(String(node))!
  }

  const dA = distFrom(a)
  // an adjacent corner, at distance N-1 from A.
  const dC = distFrom(corners.find((c) => dA(c) === n - 1)!)

  const at = new Map<number, Point>()
  for (const node of graph.nodes()) {
    // column is the distance of a minus the distance of c, plus n-1, divided by 2
    const col = (dA(node) - dC(node) + n - 1) / 2
    // row is the distance of a minus the column
    const row = dA(node) - col
    
    at.set(node, [col, row])
  }
  return at
}

const part1 = (rawInput: string) => {
  const at = layout(parseInput(rawInput))

  // the node sitting at the centre cell.
  const { minX, minY, maxX, maxY } = bounds(at.values())
  const midX = (minX + maxX) / 2
  const midY = (minY + maxY) / 2
  return [...at].find(([, [x, y]]) => x === midX && y === midY)?.[0]
}

const part2 = (rawInput: string) => {
  const at = layout(parseInput(rawInput))
  const n = Math.max(...[...at.values()].map(([x, y]) => Math.max(x, y))) + 1

  const transforms: ((p: Point) => Point)[] = [
    ([x, y]) => [x, y],
    ([x, y]) => [n - 1 - x, y],
    ([x, y]) => [x, n - 1 - y],
    ([x, y]) => [n - 1 - x, n - 1 - y],
    ([x, y]) => [y, x],
    ([x, y]) => [n - 1 - y, x],
    ([x, y]) => [y, n - 1 - x],
    ([x, y]) => [n - 1 - y, n - 1 - x],
  ]

  for (const t of transforms) {
    const [px, py] = t(at.get(1)!)

    const place = (id: number): Point => {
      const [x, y] = t(at.get(id)!)
      return [x + 47 - px, y + 30 - py]
    }

    if (place(2).join() === "29,59" && place(3).join() === "56,35")
      return place(2026).join(",")
  }
}

run({
  part1: {
    tests: [
      {
        input: `
        7-8
        6-9,8
        1-4,6
        5-7,6,2
        9-2,4
        3-1
        8-3`,
        expected: 6,
      },
    ],
    solution: part1,
  },
  part2: {
    solution: part2,
  },
  onlyTests: false,
})
