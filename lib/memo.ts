/**
 * Caches results by arguments. The default key is JSON of the arguments,
 * so pass `key` when arguments are large or not JSON-friendly.
 *
 *   const count = memo((stone: number, blinks: number): number => ...)
 */
export const memo = <A extends unknown[], R>(
  fn: (...args: A) => R,
  key: (...args: A) => string = (...args) => JSON.stringify(args),
) => {
  const cache = new Map<string, R>()

  const wrapped = (...args: A): R => {
    const k = key(...args)
    if (cache.has(k)) return cache.get(k)!
    const result = fn(...args)
    cache.set(k, result)
    return result
  }

  wrapped.cache = cache
  return wrapped
}
