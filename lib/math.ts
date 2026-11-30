export const sum = (values: Iterable<number>) => {
  let total = 0
  for (const v of values) total += v
  return total
}

export const product = (values: Iterable<number>) => {
  let total = 1
  for (const v of values) total *= v
  return total
}

export const gcd = (a: number, b: number): number => {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}

export const lcm = (...values: number[]) =>
  values.reduce((a, b) => (a / gcd(a, b)) * b)

/** Modulo that is never negative: mod(-1, 5) === 4. */
export const mod = (n: number, m: number) => ((n % m) + m) % m

/** range(3) -> 0,1,2. range(2, 5) -> 2,3,4. range(5, 0, -2) -> 5,3,1. */
export const range = (start: number, end?: number, step = 1) => {
  if (end === undefined) [start, end] = [0, start]
  const out: number[] = []
  for (let i = start; step > 0 ? i < end : i > end; i += step) out.push(i)
  return out
}

/** Yields every ordering of the values. 7 items is 5040 permutations. */
export function* perms<T>(values: Iterable<T>): Generator<T[]> {
  const arr = [...values]
  if (arr.length <= 1) {
    yield arr
    return
  }
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)]
    for (const p of perms(rest)) yield [arr[i], ...p]
  }
}

/** Counts how often each value occurs. */
export const counter = <T>(values: Iterable<T>) => {
  const counts = new Map<T, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  return counts
}

/**
 * A counter's [value, count] entries as an array, sorted by count, highest
 * first by default. Change the sort with `compare`, e.g. by value instead:
 * sortedEntries(c, (a, b) => (a[0] < b[0] ? -1 : 1)).
 */
export const sortedEntries = <T>(
  counts: ReadonlyMap<T, number>,
  compare: (a: [T, number], b: [T, number]) => number = (a, b) => b[1] - a[1],
) => [...counts].sort(compare)
