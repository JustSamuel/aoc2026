import { MinHeap } from "./heap.ts"

export type SearchOptions<N> = {
  /** Stop as soon as a node passes this check. */
  goal?: (node: N) => boolean
  /** Identity of a node for the visited set. Default: String(node). */
  key?: (node: N) => string
}

export type SearchResult<N> = {
  /** Distance to every reached node, by key. */
  dist: Map<string, number>
  /** The goal node and its distance, when a goal was given and reached. */
  found?: { node: N; dist: number }
  /** Rebuilds the path from the start to a reached node. */
  path: (to: N) => N[]
}

const pathBuilder =
  <N>(prev: Map<string, N>, key: (node: N) => string) =>
  (to: N) => {
    const path = [to]
    let k = key(to)
    while (prev.has(k)) {
      const p = prev.get(k)!
      path.push(p)
      k = key(p)
    }
    return path.reverse()
  }

/** Breadth-first search: shortest paths when every step costs 1. */
export const bfs = <N>(
  start: N,
  next: (node: N) => Iterable<N>,
  { goal, key = String }: SearchOptions<N> = {},
): SearchResult<N> => {
  const dist = new Map([[key(start), 0]])
  const prev = new Map<string, N>()
  const path = pathBuilder(prev, key)
  let queue = [start]

  for (let d = 0; queue.length > 0; d++) {
    const nextQueue: N[] = []

    for (const node of queue) {
      if (goal?.(node)) return { dist, found: { node, dist: d }, path }

      for (const n of next(node)) {
        const k = key(n)
        if (dist.has(k)) continue
        dist.set(k, d + 1)
        prev.set(k, node)
        nextQueue.push(n)
      }
    }

    queue = nextQueue
  }

  return { dist, path }
}

/** Dijkstra: shortest paths with non-negative step costs. */
export const dijkstra = <N>(
  start: N,
  next: (node: N) => Iterable<[node: N, cost: number]>,
  { goal, key = String }: SearchOptions<N> = {},
): SearchResult<N> => {
  const dist = new Map([[key(start), 0]])
  const prev = new Map<string, N>()
  const path = pathBuilder(prev, key)
  const heap = new MinHeap<N>()
  heap.push(start, 0)

  while (heap.size > 0) {
    const { item: node, priority: d } = heap.pop()!
    if (d > dist.get(key(node))!) continue
    if (goal?.(node)) return { dist, found: { node, dist: d }, path }

    for (const [n, cost] of next(node)) {
      const k = key(n)
      const nd = d + cost
      if (nd < (dist.get(k) ?? Infinity)) {
        dist.set(k, nd)
        prev.set(k, node)
        heap.push(n, nd)
      }
    }
  }

  return { dist, path }
}
