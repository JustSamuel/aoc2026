import {
  bfs,
  dijkstra,
  type SearchOptions,
  type SearchResult,
} from "./search.ts"

/** A weighted, directed edge: `[from, to, cost]` with cost defaulting to 1. */
export type Edge<N> = readonly [from: N, to: N, cost?: number]

export type GraphOptions<N> = {
  /** Identity of a node. Default: String(node). */
  key?: (node: N) => string
  /** When false, each edge is added in both directions. Default: true. */
  directed?: boolean
}

/**
 * A small adjacency-list graph: add nodes and edges, then run a search.
 *
 * Nodes are identified by a string key, so tuples and objects work too. The
 * default key is `String(node)`, which is right for strings and numbers; pass
 * `key` for anything else (`key` from this lib for Points, `JSON.stringify`
 * for objects).
 *
 *   const g = new Graph<string>()
 *   g.addEdge("a", "b").addUndirectedEdge("b", "c", 5)
 *   g.distance("a", "c")      // 6
 *
 * Edges are directed. Use `addUndirectedEdge` when traversal goes both ways.
 */
export class Graph<N = string> {
  #key: (node: N) => string
  #nodes = new Map<string, N>()
  #adj = new Map<string, Map<string, number>>()

  constructor(key: (node: N) => string = String) {
    this.#key = key
  }

  /** Builds a graph from edges, adding every endpoint as a node. */
  static fromEdges<N = string>(
    edges: Iterable<Edge<N>>,
    { key = String, directed = true }: GraphOptions<N> = {},
  ) {
    const graph = new Graph<N>(key)
    for (const [from, to, cost = 1] of edges) {
      if (directed) graph.addEdge(from, to, cost)
      else graph.addUndirectedEdge(from, to, cost)
    }
    return graph
  }

  /** Number of nodes. */
  get size() {
    return this.#nodes.size
  }

  /** Number of directed edges (an undirected edge counts once per direction). */
  get edgeCount() {
    let total = 0
    for (const out of this.#adj.values()) total += out.size
    return total
  }

  /** The key used to identify a node. */
  key(node: N) {
    return this.#key(node)
  }

  /** Adds a node if new. Returns the graph, so calls chain. */
  addNode(node: N) {
    const k = this.#key(node)
    if (!this.#nodes.has(k)) {
      this.#nodes.set(k, node)
      this.#adj.set(k, new Map())
    }
    return this
  }

  addNodes(nodes: Iterable<N>) {
    for (const node of nodes) this.addNode(node)
    return this
  }

  has(node: N) {
    return this.#nodes.has(this.#key(node))
  }

  /** The node registered under a key, or undefined. */
  get(k: string): N | undefined {
    return this.#nodes.get(k)
  }

  /** Every node, in insertion order. */
  nodes(): N[] {
    return [...this.#nodes.values()]
  }

  /** Adds a directed edge from -> to, adding either node if missing. */
  addEdge(from: N, to: N, cost = 1) {
    this.addNode(from)
    this.addNode(to)
    this.#adj.get(this.#key(from))!.set(this.#key(to), cost)
    return this
  }

  /** Adds a directed edge from -> each of `to`. */
  addEdges(from: N, to: Iterable<N>, cost = 1) {
    for (const node of to) this.addEdge(from, node, cost)
    return this
  }

  /** Adds a -> b and b -> a, so traversal goes both ways. */
  addUndirectedEdge(a: N, b: N, cost = 1) {
    return this.addEdge(a, b, cost).addEdge(b, a, cost)
  }

  addUndirectedEdges(a: N, to: Iterable<N>, cost = 1) {
    for (const node of to) this.addUndirectedEdge(a, node, cost)
    return this
  }

  /** Outgoing edges as [node, cost], ready for dijkstra. */
  neighbors(node: N): [N, number][] {
    const out = this.#adj.get(this.#key(node))
    if (!out) return []
    return [...out].map(([k, cost]) => [this.#nodes.get(k)!, cost])
  }

  /** Outgoing neighbour nodes, ready for bfs. */
  adjacent(node: N): N[] {
    return this.neighbors(node).map(([n]) => n)
  }

  /** The cost of the direct edge from -> to, or undefined when absent. */
  cost(from: N, to: N): number | undefined {
    return this.#adj.get(this.#key(from))?.get(this.#key(to))
  }

  /** Incoming edges as [node, cost]. */
  incoming(node: N): [N, number][] {
    const k = this.#key(node)
    const out: [N, number][] = []
    for (const [fromK, edges] of this.#adj) {
      const cost = edges.get(k)
      if (cost !== undefined) out.push([this.#nodes.get(fromK)!, cost])
    }
    return out
  }

  /** Every edge as [from, to, cost]. */
  edges(): [N, N, number][] {
    const out: [N, N, number][] = []
    for (const [fromK, edges] of this.#adj) {
      for (const [toK, cost] of edges) {
        out.push([this.#nodes.get(fromK)!, this.#nodes.get(toK)!, cost])
      }
    }
    return out
  }

  /** Breadth-first search from `start`, treating every edge as cost 1. */
  bfs(start: N, opts: SearchOptions<N> = {}): SearchResult<N> {
    return bfs(start, (n) => this.adjacent(n), { key: this.#key, ...opts })
  }

  /** Dijkstra from `start`, honouring edge costs. */
  dijkstra(start: N, opts: SearchOptions<N> = {}): SearchResult<N> {
    return dijkstra(start, (n) => this.neighbors(n), {
      key: this.#key,
      ...opts,
    })
  }

  #search(from: N, to: N) {
    const goal = (n: N) => this.#key(n) === this.#key(to)
    const edges = this.edges()
    const weighted = edges.some(([, , cost]) => cost !== 1)
    return weighted ? this.dijkstra(from, { goal }) : this.bfs(from, { goal })
  }

  /** The shortest path from -> to as a node list, or undefined when none. */
  shortestPath(from: N, to: N): N[] | undefined {
    const { found, path } = this.#search(from, to)
    return found ? path(found.node) : undefined
  }

  /** The cost of the shortest path from -> to, or undefined when unreachable. */
  distance(from: N, to: N): number | undefined {
    return this.#search(from, to).found?.dist
  }

  toString() {
    return this.nodes()
      .map((n) => {
        const out = this.neighbors(n)
          .map(([m, cost]) => (cost === 1 ? `${m}` : `${m}(${cost})`))
          .join(", ")
        return `${n} -> ${out}`
      })
      .join("\n")
  }
}
