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

/** Parses "4m 32s left to wait", "wait one minute" or "wait 5 minutes" into ms. */
export const parseWait = (info: string) => {
  const waits = info.matchAll(
    new RegExp(
      `\\b(\\d+|${WORDS.join("|")})\\s*(second|minute|hour|day|[smhd]\\b)`,
      "g",
    ),
  )

  let ms = 0
  for (const [, amount, unit] of waits) {
    ms += (Number(amount) || WORDS.indexOf(amount) + 1) * UNIT_MS[unit[0]]
  }

  return ms
}

/** True when the day page lists `answer` as the accepted answer of `part`. */
const isAcceptedOnSite = async (
  year: number,
  day: number,
  part: 1 | 2,
  answer: string,
) => {
  try {
    const res = await fetch(`${apiUrl()}/${year}/day/${day}`, {
      headers: headers(),
    })
    if (!res.ok) return false
    const accepted = [
      ...(await res.text()).matchAll(
        /Your puzzle answer was <code>([\s\S]*?)<\/code>/g,
      ),
    ].map((m) => m[1])
    return accepted[part - 1] === answer
  } catch {
    return false
  }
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
    // Already completed, or locked. The page lists the accepted answers, so
    // a match proves this one was right and the part is solved.
    if (await isAcceptedOnSite(year, day, part, answer)) {
      console.log(paint(["bold", "green"], `Part ${part} was already solved.`))
      return { status: "solved", waitMs: 0 }
    }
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

export type FinalStarStatus = "solved" | "unavailable" | "unknown" | "error"

export type FinalStarForm = { url: string; fields: Record<string, string> }

const COMPLETE = "Both parts of this puzzle are complete"

const attr = (tag: string, name: string) =>
  tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1]

/**
 * Finds the form that submits part 2 on a day page. The last day has no
 * answer to type: the site shows a form with hidden fields once enough stars
 * are collected. Reading the fields from the page keeps this correct if the
 * site changes the button or its hidden answer.
 */
export const findFinalStarForm = (
  html: string,
  pageUrl: string,
): FinalStarForm | undefined => {
  for (const [, open, inner] of html.matchAll(
    /(<form\b[^>]*>)([\s\S]*?)<\/form>/g,
  )) {
    if (attr(open, "method")?.toLowerCase() !== "post") continue

    const fields: Record<string, string> = {}
    for (const [input] of inner.matchAll(/<input\b[^>]*>/g)) {
      const name = attr(input, "name")
      if (name && attr(input, "type") === "hidden") {
        fields[name] = attr(input, "value") ?? ""
      }
    }
    if (fields.level !== "2") continue

    return { url: new URL(attr(open, "action") ?? "", pageUrl).href, fields }
  }
}

export const isDayComplete = (html: string) => html.includes(COMPLETE)

const getPage = async (url: string, year: number, day: number) => {
  const res = await fetch(url, { headers: headers() })
  if (res.ok) return res.text()
  reportHttpError(res.status, year, day)
  return null
}

/**
 * Collects the free star of the last day: reads the day page, posts the form
 * it shows exactly once, then confirms on the page that the day is complete.
 * With AOC_DRY_RUN=1 it prints the request and sends nothing.
 */
export const collectFinalStar = async (
  year: number,
  day: number,
): Promise<FinalStarStatus> => {
  if (!process.env.AOC_SESSION_KEY && !process.env.AOC_API) {
    console.log(
      paint("yellow", "Set AOC_SESSION_KEY in .env to submit answers."),
    )
    return "error"
  }

  const pageUrl = `${apiUrl()}/${year}/day/${day}`

  try {
    const page = await getPage(pageUrl, year, day)
    if (page === null) return "error"

    if (isDayComplete(page)) return "solved"

    const form = findFinalStarForm(page, pageUrl)
    if (!form) {
      console.log(
        paint("yellow", "The final star is not available yet.\n\n") +
          `${mainText(page).slice(-300)}\n`,
      )
      return "unavailable"
    }

    const body = new URLSearchParams(form.fields)
    if (process.env.AOC_DRY_RUN === "1") {
      console.log(
        paint("yellow", "Dry run, not sending:"),
        `POST ${form.url} ${body}`,
      )
      return "unavailable"
    }

    const res = await fetch(form.url, {
      method: "POST",
      headers: headers({ "content-type": "application/x-www-form-urlencoded" }),
      body,
    })
    if (!res.ok) {
      reportHttpError(res.status, year, day)
      return "error"
    }

    const info = mainText(await res.text())
    if (info.includes("That's the right answer")) return "solved"

    // The reply text is not guaranteed, so trust the page itself.
    const after = await getPage(pageUrl, year, day)
    if (after !== null && isDayComplete(after)) return "solved"

    console.log(paint("red", "Unknown response:"), `\n\n${info}\n`)
    return "unknown"
  } catch (e) {
    console.log(paint("red", "NETWORK ERROR"), e)
    return "error"
  }
}
