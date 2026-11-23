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
