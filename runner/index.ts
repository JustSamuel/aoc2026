import fs from "node:fs"
import path from "node:path"
import { readConfig, saveConfig } from "./config.ts"
import { autoSend } from "./send.ts"
import { dedent, paint, toFixed } from "./util.ts"

type Answer = string | number | bigint | void
type Solution = (input: string) => Answer | Promise<Answer>

type Test = {
  name?: string
  input: string
  expected: Answer
}

type Part = {
  solution: Solution
  tests?: Test[]
}

export type Solutions = {
  part1?: Part
  part2?: Part
  /** Dedent test inputs written as indented template literals. Default: true. */
  trimTestInputs?: boolean
  /** Run tests only and skip the real input. */
  onlyTests?: boolean
  /** Run the real input even when a test fails. Default: false. */
  runInputOnFailure?: boolean
}

/** Answers are sent as text, so 6 and "6" are the same answer. */
export const sameAnswer = (result: Answer, expected: Answer) =>
  String(result) === String(expected)

/** Returns true when every test passes. */
const runTests = async (part: Part, num: 1 | 2, trim: boolean) => {
  let allPassed = true

  for (const [i, { name, input, expected }] of (part.tests ?? []).entries()) {
    const result = await part.solution(trim ? dedent(input) : input)
    const label = `Part ${num}, test ${i + 1}${name ? `, ${name}` : ""}`

    if (sameAnswer(result, expected)) {
      console.log(paint("green", `✔ ${label}`))
    } else {
      console.log(paint("red", `✘ ${label}`))
      console.log("\n  Result:  ", result)
      console.log("  Expected:", expected, "\n")
      allPassed = false
    }
  }

  return allPassed
}

const runPart = async (part: Part, num: 1 | 2, input: string) => {
  const t0 = performance.now()
  const result = await part.solution(input)
  const time = performance.now() - t0

  if (!["string", "number", "bigint", "undefined"].includes(typeof result)) {
    console.log(
      paint(
        "yellow",
        `Part ${num} should return a string, number or bigint, got`,
      ),
      paint("red", typeof result),
    )
  }

  console.log(`\nPart ${num} ${paint("gray", `(${toFixed(time)}ms)`)}:`)

  if (typeof result === "string" && result.includes("\n")) {
    console.log(result)
  } else {
    console.dir(result)
  }

  return { result: result === undefined ? null : String(result), time }
}

/** Runs the solutions of the day whose `dayXX/index.ts` calls this. */
const run = async (solutions: Solutions, inputFile?: string) => {
  const entry = inputFile ?? process.argv[1]
  const dayMatch = entry.match(/day(\d\d)/)

  if (!dayMatch) {
    console.log(
      paint(
        "red",
        'Could not detect the day. Name the folder "dayXX", e.g. day01.',
      ),
    )
    return
  }

  const day = Number(dayMatch[1])
  const trim = solutions.trimTestInputs ?? true

  const testsPassed = [
    solutions.part1 ? await runTests(solutions.part1, 1, trim) : true,
    solutions.part2 ? await runTests(solutions.part2, 2, trim) : true,
  ].every(Boolean)

  if (solutions.onlyTests) return

  if (!testsPassed && !solutions.runInputOnFailure) {
    console.log(paint("yellow", "\nTests failed, skipping the real input."))
    return
  }

  const file = inputFile ?? path.join(path.dirname(entry), "input.txt")

  if (!fs.existsSync(file) || fs.statSync(file).size === 0) {
    console.log(
      paint(
        "yellow",
        `\nNo input yet (${path.relative(process.cwd(), file)}).`,
      ),
    )
    return
  }

  const input = fs.readFileSync(file, "utf8")
  const out1 = solutions.part1 && (await runPart(solutions.part1, 1, input))
  const out2 = solutions.part2 && (await runPart(solutions.part2, 2, input))

  const total = (out1?.time ?? 0) + (out2?.time ?? 0)
  console.log(paint("gray", `\nTotal: ${toFixed(total)}ms`))

  const config = readConfig()
  const state = config.days[day - 1]

  const changed = { 1: false, 2: false }

  for (const [n, part, out] of [
    [1, state.part1, out1],
    [2, state.part2, out2],
  ] as const) {
    const result = out?.result ?? null
    changed[n] =
      result !== null && !part.solved && !part.attempts.includes(result)
    part.result = result
    part.time = out?.result == null ? null : out.time
  }

  saveConfig(config)

  // Only the dev runner opts in, so running a day by hand never submits.
  if (process.env.AOC_AUTOSUBMIT !== "1") return

  if (!testsPassed) {
    if (changed[1] || changed[2]) {
      console.log(paint("yellow", "\nTests failed, not submitting."))
    }
    return
  }

  // A part without tests is never submitted on its own, only with `s`.
  for (const n of [1, 2] as const) {
    const tests = solutions[`part${n}`]?.tests ?? []
    if (changed[n] && tests.length === 0) {
      changed[n] = false
      console.log(
        paint("gray", `\nPart ${n} has no tests, send it with s when ready.`),
      )
    }
  }

  await autoSend(config, day, changed)
}

export default run
