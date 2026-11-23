/** Splits into lines, dropping a trailing empty line. */
export const lines = (input: string) => input.replace(/\n$/, "").split("\n")

/** Splits into blocks separated by blank lines. */
export const blocks = (input: string) => input.trim().split(/\n\s*\n/)

/** All integers in the text, including negative ones. */
export const ints = (text: string) => (text.match(/-?\d+/g) ?? []).map(Number)

/** All digits in the text as numbers. */
export const digits = (text: string) => (text.match(/\d/g) ?? []).map(Number)

/** A 2D array of characters (or mapped values), one row per line. */
export const chars = <T = string>(
  input: string,
  map: (ch: string) => T = (ch) => ch as T,
) => lines(input).map((line) => [...line].map(map))
