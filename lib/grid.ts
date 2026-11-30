import { styleText } from "node:util"
import { lines } from "./parse.ts"

type Style = Parameters<typeof styleText>[0]

/** [x, y], with y growing downwards like the puzzle text. */
export type Point = readonly [x: number, y: number]

export const UP: Point = [0, -1]
export const RIGHT: Point = [1, 0]
export const DOWN: Point = [0, 1]
export const LEFT: Point = [-1, 0]

/** Clockwise, starting up. */
export const DIRS4: readonly Point[] = [UP, RIGHT, DOWN, LEFT]

/** Clockwise, starting up, including diagonals. */
export const DIRS8: readonly Point[] = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
]

/** Arrow and letter characters used in puzzles for directions. */
export const DIR_CHARS: Record<string, Point> = {
  "^": UP,
  ">": RIGHT,
  v: DOWN,
  "<": LEFT,
  U: UP,
  R: RIGHT,
  D: DOWN,
  L: LEFT,
  N: UP,
  E: RIGHT,
  S: DOWN,
  W: LEFT,
}

export const add = ([x, y]: Point, [dx, dy]: Point, times = 1): Point => [
  x + dx * times,
  y + dy * times,
]

export const sub = ([x1, y1]: Point, [x2, y2]: Point): Point => [
  x1 - x2,
  y1 - y2,
]

// `0 - n` instead of `-n` so turning never produces -0.
export const turnRight = ([x, y]: Point): Point => [0 - y, x]
export const turnLeft = ([x, y]: Point): Point => [y, 0 - x]

export const manhattan = ([x1, y1]: Point, [x2, y2]: Point) =>
  Math.abs(x1 - x2) + Math.abs(y1 - y2)

/** A string key for Sets and Maps: "x,y". */
export const key = ([x, y]: Point) => `${x},${y}`
export const unkey = (k: string): Point => {
  const [x, y] = k.split(",").map(Number)
  return [x, y]
}

export class Grid<T = string> {
  cells: T[][]

  constructor(cells: T[][]) {
    this.cells = cells
  }

  /** Parses a block of text; `map` converts each character. */
  static parse<T = string>(
    input: string,
    map: (ch: string, p: Point) => T = (ch) => ch as T,
  ) {
    return new Grid(
      lines(input).map((line, y) => [...line].map((ch, x) => map(ch, [x, y]))),
    )
  }

  static filled<T>(width: number, height: number, value: T) {
    return new Grid(
      Array.from({ length: height }, () => Array<T>(width).fill(value)),
    )
  }

  /**
   * Builds a grid from a set of points, cropped to their bounding box.
   * Each point is stamped with `value`; everything else is `blank`.
   * Coordinates are shifted so the smallest x and y present become (0, 0).
   *
   * Use it for dot maps (folded paper, visited cells, ...):
   *
   *   Grid.fromPoints(points, { value: "#" }).toString()
   */
  static fromPoints<T = string>(
    points: Iterable<Point>,
    {
      value = "#" as unknown as T,
      blank = " " as unknown as T,
    }: { value?: T; blank?: T } = {},
  ): Grid<T> {
    const ps = [...points]
    if (ps.length === 0) return new Grid<T>([])

    const xs = ps.map(([x]) => x)
    const ys = ps.map(([, y]) => y)
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    const grid = Grid.filled(
      Math.max(...xs) - minX + 1,
      Math.max(...ys) - minY + 1,
      blank,
    )
    for (const [x, y] of ps) grid.set([x - minX, y - minY], value)
    return grid
  }

  get width() {
    return this.cells[0]?.length ?? 0
  }

  get height() {
    return this.cells.length
  }

  has([x, y]: Point) {
    return y >= 0 && y < this.height && x >= 0 && x < this.width
  }

  /** The value at p, or undefined when p is outside the grid. */
  get([x, y]: Point): T | undefined {
    return this.cells[y]?.[x]
  }

  set([x, y]: Point, value: T) {
    this.cells[y][x] = value
  }

  /** Neighbours of p that are inside the grid. */
  neighbors(p: Point, dirs: readonly Point[] = DIRS4) {
    return dirs.map((d) => add(p, d)).filter((n) => this.has(n))
  }

  /** Every [point, value], row by row. */
  *entries(): Generator<[Point, T]> {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        yield [[x, y], this.cells[y][x]]
      }
    }
  }

  /** Points holding `value`, or matching a predicate. */
  findAll(value: T | ((v: T, p: Point) => boolean)) {
    const matches =
      typeof value === "function"
        ? (value as (v: T, p: Point) => boolean)
        : (v: T) => v === value

    return [...this.entries()].filter(([p, v]) => matches(v, p)).map(([p]) => p)
  }

  /** The first point holding `value`, or matching a predicate. */
  find(value: T | ((v: T, p: Point) => boolean)): Point | undefined {
    return this.findAll(value)[0]
  }

  map<U>(fn: (v: T, p: Point) => U) {
    return new Grid(
      this.cells.map((row, y) => row.map((v, x) => fn(v, [x, y]))),
    )
  }

  clone() {
    return this.map((v) => v)
  }

  /** Rows become columns. */
  transpose() {
    return new Grid(
      Array.from({ length: this.width }, (_, x) =>
        Array.from({ length: this.height }, (_, y) => this.cells[y][x]),
      ),
    )
  }

  /** 90 degrees clockwise. */
  rotate() {
    const t = this.transpose()
    t.cells.forEach((row) => row.reverse())
    return t
  }

  /**
   * Cells separated by a space, every column padded to its widest cell
   * (numbers right-aligned, the rest left-aligned).
   *
   * `mark` returns a style for cells to highlight, e.g.
   * `(v) => v > 9 ? "red" : undefined` or `["bold", "green"]`.
   */
  toString(
    show: (v: T) => string = String,
    mark?: (v: T, p: Point) => Style | undefined,
  ) {
    const shown = this.cells.map((row) => row.map((v) => show(v)))
    const widths = Array.from({ length: this.width }, (_, x) =>
      Math.max(...shown.map((row) => (row[x] ?? "").length)),
    )

    return this.cells
      .map((row, y) =>
        row
          .map((v, x) => {
            const text = shown[y][x]
            const padded =
              typeof v === "number"
                ? text.padStart(widths[x])
                : text.padEnd(widths[x])
            const style = mark?.(v, [x, y])
            return style ? styleText(style, padded) : padded
          })
          .join(" ")
          .trimEnd(),
      )
      .join("\n")
  }
}

/** The bounding box of a set of points: minX, minY, maxX, maxY. */
export const bounds = (points: Iterable<Point>) => {
  const ps = [...points]
  const xs = ps.map(([x]) => x)
  const ys = ps.map(([, y]) => y)
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  }
}

/**
 * Renders a set of points as a compact text grid, cropped to their bounding
 * box. Points become `on`, gaps become `off`, and rows are joined with no
 * separator — ideal for reading folded-paper letters:
 *
 *   console.error(showPoints(points))
 */
export const showPoints = (
  points: Iterable<Point>,
  { on = "#", off = ".", pad = 0 } = {},
) => {
  const ps = [...points]
  if (ps.length === 0) return ""
  const { minX, minY, maxX, maxY } = bounds(ps)
  const width = maxX - minX + 1 + pad * 2
  const height = maxY - minY + 1 + pad * 2
  const rows = Array.from({ length: height }, () => Array(width).fill(off))
  for (const [x, y] of ps) rows[y - minY + pad][x - minX + pad] = on
  return rows.map((row) => row.join("")).join("\n")
}
