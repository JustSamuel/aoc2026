/**
 * Shared helpers for your solutions.
 *
 * Node runs the .ts files directly, so imports use the .ts extension:
 *
 *   import { sum } from "../utils/index.ts"
 */

export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
