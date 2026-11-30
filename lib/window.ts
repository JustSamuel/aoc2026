/** The element type: a character for a string, an item for an array. */
type Element<T> = T extends string
  ? string
  : T extends readonly (infer E)[]
    ? E
    : never

/** The slice type: a string stays a string, an array becomes an array. */
type Slice<T> = T extends string ? string : Element<T>[]

/** What a window callback sees for the current position. */
export type Window<N, S = N[]> = {
  /** First index of the window. */
  start: number
  /** Last index of the window, exclusive (start + size). */
  stop: number
  /** Index of the newest element, equal to start + size - 1. */
  index: number
  /**
   * The elements in the window, oldest to newest. This is a string when the
   * input is a string, and an array when the input is an array.
   */
  items: S
  /** The element just added. */
  current: N
  /** The element that just left, or undefined for the first window. */
  dropped: N | undefined
}

/**
 * Walks a sliding window of `size` over `input` and returns the start index of
 * the first window whose `check` passes, or undefined if none do.
 *
 * The callback sees the window. Returning `true` stops and returns the window's
 * `start`. Returning any number (0 and -1 included) stops and returns that
 * number, so don't return a count or `indexOf` result to mean yes or no.
 *
 *   // index of the first run of 4 characters that are all different
 *   slidingWindow(input, 4, (w) => new Set(w.items).size === 4)
 *   // -> start index of the marker
 *
 *   // first 4-char window that spells a known word, return its 1-based end
 *   slidingWindow(input, 4, (w) => words.has(w.items) && w.stop)
 *
 * Only full windows are visited. The first one has nothing `dropped`, then each
 * later step drops the oldest element.
 *
 *   slidingWindow("abcd", 2, (w) => { console.log(w.items, w.start, w.stop) })
 *   // ab 0 2 | bc 1 3 | cd 2 4
 */
export const slidingWindow = <T extends string | readonly unknown[]>(
  input: T,
  size: number,
  check: (window: Window<Element<T>, Slice<T>>) => boolean | number | void,
): number | undefined => {
  if (!Number.isInteger(size) || size < 1) {
    throw new RangeError("window size must be a positive integer")
  }
  if (size > input.length) return undefined

  for (let i = size - 1; i < input.length; i++) {
    const start = i - size + 1
    const result = check({
      start,
      stop: i + 1,
      index: i,
      items: input.slice(start, i + 1),
      current: input[i],
      dropped: start > 0 ? input[start - 1] : undefined,
    } as Window<Element<T>, Slice<T>>)

    if (typeof result === "number") return result
    if (result) return start
  }

  return undefined
}

/**
 * Like slidingWindow, but calls `run` for every full window and collects the
 * results instead of stopping at the first match.
 *
 *   slidingWindowMap("aab", 2, (w) => new Set(w.items).size)  // -> [1, 2]
 */
export const slidingWindowMap = <T extends string | readonly unknown[], R>(
  input: T,
  size: number,
  run: (window: Window<Element<T>, Slice<T>>) => R,
): R[] => {
  const out: R[] = []
  slidingWindow(input, size, (window) => {
    out.push(run(window))
  })
  return out
}
