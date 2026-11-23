import fs from "node:fs"
import { formatDuration, paint } from "./util.ts"

export type SubmitResult = {
  status: SubmitStatus
  waitMs: number
}

const apiUrl = () => process.env.AOC_API ?? "https://adventofcode.com"

const headers = (extra: Record<string, string> = {}) => ({
  cookie: `session=${process.env.AOC_SESSION_KEY ?? ""}`,
  "user-agent": process.env.AOC_USER_AGENT || "aoc-runner (personal use)",
  ...extra,
})

/** Puzzles unlock at midnight US Eastern (UTC-5). */
export const unlockTime = (year: number, day: number) =>
  Date.UTC(year, 11, day, 5)

const reportHttpError = (status: number, year: number, day: number) => {
  if (status === 400 || status === 500) {
    console.log(
      paint("red", "INVALID SESSION KEY\n\n") +
        "Check AOC_SESSION_KEY in .env. It is the 'session' cookie on\n" +
        "https://adventofcode.com. Restart the runner after changing it.\n",
    )
  } else if (status === 404) {
    const wait = unlockTime(year, day) - Date.now()
    console.log(
      paint(
        "yellow",
        wait > 0
          ? `PUZZLE NOT UNLOCKED YET (unlocks in ${formatDuration(wait)})`
          : "PUZZLE NOT FOUND",
      ),
    )
  } else {
    console.log(paint("red", `SERVER ERROR (HTTP ${status})`))
  }
}

/** Returns true when the input is on disk afterwards. */
export const fetchInput = async (
  year: number,
  day: number,
  path: string,
): Promise<boolean> => {
  if (fs.existsSync(path) && fs.statSync(path).size > 0) {
    console.log(paint("gray", `Input for day ${day} already fetched.`))
    return true
  }

  try {
    const res = await fetch(`${apiUrl()}/${year}/day/${day}/input`, {
      headers: headers(),
    })

    if (!res.ok) {
      reportHttpError(res.status, year, day)
      return false
    }

    fs.writeFileSync(path, (await res.text()).replace(/\n$/, ""))
    console.log(paint("green", `Input for day ${day} saved.`))
    return true
  } catch (e) {
    console.log(paint("red", "NETWORK ERROR"), e)
    return false
  }
}

export type SubmitStatus = "solved" | "wrong" | "error"

export const mainText = (html: string) =>
  (html.match(/<main>([\s\S]*?)<\/main>/)?.[1] ?? "")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\[.*?\]/g, "")
    .replace(/\s+/g, " ")
    .trim()

const WORDS = [
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
]
const UNIT_MS: Record<string, number> = { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }

/** Parses "4m 32s left to wait" or "wait one minute" into ms. */
export const parseWait = (info: string) => {
  const spelled = info.match(
    new RegExp(`(${WORDS.join("|")}) (second|minute|hour|day)`),
  )
  if (spelled) {
    return (WORDS.indexOf(spelled[1]) + 1) * UNIT_MS[spelled[2][0]]
  }

  const numeric = info.match(/\d+\s*[smhd]\b/g)
  if (numeric) {
    return numeric.reduce(
      (ms, chunk) =>
        ms + Number.parseInt(chunk) * UNIT_MS[chunk.trim().slice(-1)],
      0,
    )
  }

  return 0
}

export const submitAnswer = async (
  year: number,
  day: number,
  part: 1 | 2,
  answer: string,
): Promise<SubmitResult> => {
  if (!process.env.AOC_SESSION_KEY && !process.env.AOC_API) {
    console.log(
      paint("yellow", "Set AOC_SESSION_KEY in .env to submit answers."),
    )
    return { status: "error", waitMs: 0 }
  }

  let info: string
  try {
    const res = await fetch(`${apiUrl()}/${year}/day/${day}/answer`, {
      method: "POST",
      headers: headers({ "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ level: String(part), answer }),
    })

    if (!res.ok) {
      reportHttpError(res.status, year, day)
      return { status: "error", waitMs: 0 }
    }

    info = mainText(await res.text())
  } catch (e) {
    console.log(paint("red", "NETWORK ERROR"), e)
    return { status: "error", waitMs: 0 }
  }

  let status: SubmitStatus = "error"

  if (info.includes("That's the right answer")) {
    console.log(paint(["bold", "green"], `Part ${part} solved!`))
    return { status: "solved", waitMs: 0 }
  } else if (info.includes("That's not the right answer")) {
    console.log(paint("red", "Wrong answer."), `\n\n${info}\n`)
    status = "wrong"
  } else if (info.includes("You gave an answer too recently")) {
    console.log(paint("yellow", "Too soon."))
  } else if (info.includes("You don't seem to be solving the right level")) {
    console.log(paint("yellow", "Already completed or locked."))
  } else {
    console.log(paint("red", "Unknown response:"), `\n\n${info}\n`)
  }

  const waitMs = parseWait(info)
  if (waitMs > 0) {
    console.log(`Next submission possible in ${formatDuration(waitMs)}.`)
  }

  return { status, waitMs }
}
