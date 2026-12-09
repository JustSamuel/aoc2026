import { collectFinalStar, submitAnswer } from "./api.ts"
import { updateConfig, type Config } from "./config.ts"
import { updateReadme } from "./readme.ts"
import { formatDuration, paint } from "./util.ts"

export type SendOptions = {
  auto?: boolean
  promptAnswer?: () => Promise<string>
}

/**
 * The last day has one puzzle: its second star is a form the site shows once
 * enough stars are collected. Nothing is typed, and it is never sent twice.
 */
const sendFinalStar = async (config: Config, day: number) => {
  if (!config.days[day - 1].part1.solved) {
    console.log(paint("yellow", "Part 1 is not solved yet, skipping part 2."))
    return false
  }

  console.log(paint("gray", `Collecting the final star of day ${day}...`))

  process.send?.("submitting")
  try {
    const status = await collectFinalStar(config.year, day)
    if (status !== "solved") return false

    console.log(paint(["bold", "green"], "Final star collected!"))
    updateConfig(config, (c) => {
      Object.assign(c.days[day - 1].part2, {
        solved: true,
        accepted: "final star",
        result: "final star",
      })
      delete c.blockedUntil
    })
    updateReadme()
    return true
  } finally {
    process.send?.("idle")
  }
}

export const sendPart = async (
  config: Config,
  day: number,
  part: 1 | 2,
  options: SendOptions = {},
): Promise<boolean> => {
  const dayState = config.days[day - 1]
  const state = part === 1 ? dayState.part1 : dayState.part2
  const lastDay = config.days.length

  if (state.solved) {
    if (!options.auto) console.log(paint("green", "Already solved."))
    return true
  }

  if (part === 2 && day === lastDay) return sendFinalStar(config, day)

  if (part === 2 && !dayState.part1.solved) {
    console.log(paint("yellow", "Part 1 is not solved yet, skipping part 2."))
    return false
  }

  if (state.result === null || state.result === "") {
    if (!options.auto || state.result === "") {
      console.log(paint("yellow", "No answer, skipping."))
    }
    return false
  }

  if (state.attempts.includes(state.result)) {
    console.log(paint("yellow", "You already tried this answer, skipping."))
    return false
  }

  const remaining = (config.blockedUntil ?? 0) - Date.now()
  if (remaining > 0) {
    console.log(paint("red", `You have to wait ${formatDuration(remaining)}.`))
    return false
  }
  if (config.blockedUntil !== undefined) {
    updateConfig(config, (c) => delete c.blockedUntil)
  }

  let answer = state.result

  if (answer.includes("\n")) {
    if (!options.promptAnswer) {
      console.log(
        paint(
          "yellow",
          "Multiline answer: read it above and press s to type the real answer.",
        ),
      )
      return false
    }

    console.log(
      paint(
        "yellow",
        "The answer is multiline art. Read it and type the real answer.",
      ),
    )
    answer = (await options.promptAnswer()).trim()
    if (answer === "") {
      console.log(paint("yellow", "Skipping."))
      return false
    }
    if (state.attempts.includes(answer)) {
      console.log(paint("yellow", "You already tried this answer, skipping."))
      return false
    }
  }

  if (options.auto) {
    console.log(paint("gray", `Submitting part ${part}...`))
  }

  process.send?.("submitting")
  try {
    const { status, waitMs } = await submitAnswer(
      config.year,
      day,
      part,
      answer,
    )

    const partOf = (c: Config) => c.days[day - 1][`part${part}`]
    const output = state.result

    if (status === "solved") {
      updateConfig(config, (c) => {
        Object.assign(partOf(c), {
          solved: true,
          accepted: output,
          result: answer,
        })
        delete c.blockedUntil
      })
      updateReadme()
      return true
    }

    if (status === "wrong" || waitMs > 0) {
      const blockedUntil = Date.now() + waitMs
      updateConfig(config, (c) => {
        const { attempts } = partOf(c)
        if (status === "wrong" && !attempts.includes(answer)) {
          attempts.push(answer)
        }
        if (waitMs > 0) c.blockedUntil = blockedUntil
      })
    }

    return false
  } finally {
    process.send?.("idle")
  }
}

/**
 * Submits the parts that are unsolved and have an untried answer: part 1 first, then part 2
 * once part 1 is solved. Multiline answers, the cooldown and answers that
 * were already tried are skipped by `sendPart`.
 */
export const autoSend = async (
  config: Config,
  day: number,
  changed: { 1: boolean; 2: boolean },
) => {
  const dayState = config.days[day - 1]

  const solved1 = changed[1]
    ? await sendPart(config, day, 1, { auto: true })
    : dayState.part1.solved

  // The last day has no answer to compare, so its free star follows part 1
  // the moment part 1 is accepted, and only then.
  const isLast = day === config.days.length
  const sendPart2 = isLast ? changed[1] : changed[2]

  if (solved1 && sendPart2) {
    await sendPart(config, day, 2, { auto: true })
  }
}
