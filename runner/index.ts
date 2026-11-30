import fs from "node:fs"
import path from "node:path"
import { readConfig, saveConfig, type PartState } from "./config.ts"
import { dropDbg, flushDbg, setLogFile, startCapture } from "./dbg.ts"
import { autoSend } from "./send.ts"
import { dedent, paint, toFixed } from "./util.ts"

export { dbg } from "./dbg.ts"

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
  /** Stop at the first failing test, also across parts. Default: true. */
  failFast?: boolean
}

/** Answers are sent as text, so 6 and "6" are the same answer. */
export const sameAnswer = (result: Answer, expected: Answer) =>
  String(result) === String(expected)

/** Returns true when every test passes. */
const runTests = async (
  part: Part,
  num: 1 | 2,
  trim: boolean,
  failFast: boolean,
) => {
  let allPassed = true

  for (const [i, { name, input, expected }] of (part.tests ?? []).entries()) {
    const label = `Part ${num}, test ${i + 1}${name ? `, ${name}` : ""}`

    startCapture(false, label)
    let result: Answer
    try {
      result = await part.solution(trim ? dedent(input) : input)
    } catch (error) {
      flushDbg()
      console.log(paint("red", `✘ ${label}`))
      throw error
    }

    if (sameAnswer(result, expected)) {
      dropDbg()
      console.log(paint("green", `✔ ${label}`))
    } else {
      flushDbg()
      console.log(paint("red", `✘ ${label}`))
      console.log("\n  Result:  ", result)
      console.log("  Expected:", expected, "\n")
      allPassed = false
      if (failFast) break
    }
  }

  return allPassed
}

/** `dbg` prints live until the part has an accepted answer to compare with. */
const runPart = async (
  part: Part,
  num: 1 | 2,
  input: string,
  accepted?: string,
) => {
  startCapture(accepted === undefined, `Part ${num}`)
  const t0 = performance.now()
  let result: Answer
  try {
    result = await part.solution(input)
  } catch (error) {
    flushDbg()
    throw error
  }
  const time = performance.now() - t0

  if (result !== undefined && String(result) === accepted) dropDbg()
  else flushDbg()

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

/**
 * Forgets the unsolved answers of the last run, so a failed, crashed or killed
 * run leaves nothing stale to send.
 */
const clearResults = (day: number) => {
  const config = readConfig()

  for (const part of Object.values(config.days[day - 1])) {
    if (!part.solved) Object.assign(part, { result: null, time: null })
  }

  saveConfig(config)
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

  const failFast = solutions.failFast ?? true

  setLogFile(path.join(path.dirname(entry), "output.log"))
  clearResults(day)

  const passed1 = solutions.part1
    ? await runTests(solutions.part1, 1, trim, failFast)
    : true
  const passed2 =
    solutions.part2 && !(failFast && !passed1)
      ? await runTests(solutions.part2, 2, trim, failFast)
      : true
  const testsPassed = passed1 && passed2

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
  const before = readConfig().days[day - 1]
  const accepted = ({ solved, accepted }: PartState) =>
    solved ? accepted : undefined

  const out1 =
    solutions.part1 &&
    (await runPart(solutions.part1, 1, input, accepted(before.part1)))
  const out2 =
    solutions.part2 &&
    (await runPart(solutions.part2, 2, input, accepted(before.part2)))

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
