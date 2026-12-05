import run from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import { lines } from "#lib"

const parseInput = (rawInput: string) => {
  return rawInput.trim().split(" ")
}

const press = (value: number, button: string): number => {
  if (button === "[oct]") return parseInt(value.toString(8))
  if (button === "[bksp]") return parseInt(value.toString().slice(0, -1)) || 0

  const operation = button.slice(1, -1)
  if (button.startsWith("[*")) return value * parseInt(operation.slice(1))
  if (button.startsWith("[/")) return Math.floor(value / parseInt(operation.slice(1)))
  if (operation.includes("->")) {
    const [from, to] = operation.split("->")
    return parseInt(value.toString().replaceAll(from, to))
  }
  return value * 10 + parseInt(operation)
}

const presses = (buttons: string[], maxPresses = Infinity) => {
  const values = new Set<number>([0])

  const dfs = (value: number, left: number) => {
    if (left === 0) return

    for (const button of buttons) {
      const nextValue = press(value, button)
      if (nextValue.toString().length > 4 || values.has(nextValue)) continue
      values.add(nextValue)
      dfs(nextValue, left - 1)
    }
  }

  dfs(0, maxPresses)
  return values
}

const part1 = (rawInput: string) => {
  const input = parseInput(rawInput)
  const values = presses(input, 3)
  return values.values().reduce((sum, value) => sum + value, 0)
}

const part2 = (rawInput: string) => {
  const input = parseInput(rawInput)
  const values = presses(input)
  return values.values().reduce((sum, value) => sum + value, 0)
}

run({
  part1: {
    tests: [
      {
        input: `
        [9] [*9] [/2] [1->9] [oct] [bksp]
        `,
        expected: 4268,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      {
        input: `
        [9] [*9] [/2] [1->9] [oct] [bksp]
        `,
        expected: 35332647,
      },
    ],
    solution: part2,
  },
  onlyTests: false,
})
