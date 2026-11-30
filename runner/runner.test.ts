import { test } from "node:test"
import assert from "node:assert/strict"
import { mainText, parseWait, unlockTime } from "./api.ts"
import { dayStars, totalStars, type Config } from "./config.ts"
import { sameAnswer } from "./index.ts"
import { dedent, formatDuration } from "./util.ts"

const part = (solved: boolean) => ({
  solved,
  result: null,
  attempts: [],
  time: null,
})

/** A config with `full` fully solved days, out of `days`. */
const config = (days: number, full: number): Config => ({
  year: 2026,
  days: Array.from({ length: days }, (_, i) => ({
    part1: part(i < full),
    part2: part(i < full && i < days - 1),
  })),
})

test("stars: the last day's second star needs every other star", () => {
  assert.equal(totalStars(config(12, 0)), 0)
  assert.equal(totalStars(config(12, 11)), 22)
  assert.deepEqual(dayStars(config(12, 11), 11), [false, false])

  assert.equal(totalStars(config(12, 12)), 24)
  assert.deepEqual(dayStars(config(12, 12), 11), [true, true])

  const missing = config(12, 12)
  missing.days[3].part2.solved = false
  assert.equal(totalStars(missing), 22)
  assert.deepEqual(dayStars(missing, 11), [true, false])
})

test("stars: works for a 25-day event", () => {
  assert.equal(totalStars(config(25, 25)), 50)
  assert.deepEqual(dayStars(config(25, 24), 24), [false, false])
})

test("sameAnswer compares as text", () => {
  assert.ok(sameAnswer(6, "6"))
  assert.ok(sameAnswer(6n, 6))
  assert.ok(sameAnswer("abc", "abc"))
  assert.ok(!sameAnswer(6, 7))
  assert.ok(!sameAnswer(undefined, ""))
})

test("unlockTime is midnight US Eastern", () => {
  assert.equal(
    new Date(unlockTime(2026, 1)).toISOString(),
    "2026-12-01T05:00:00.000Z",
  )
  assert.equal(
    new Date(unlockTime(2021, 25)).toISOString(),
    "2021-12-25T05:00:00.000Z",
  )
})

test("parseWait reads spelled and numeric waits", () => {
  assert.equal(parseWait("Please wait one minute before trying again."), 60_000)
  assert.equal(
    parseWait("Please wait five minutes before trying again."),
    300_000,
  )
  assert.equal(parseWait("You have 4m 32s left to wait."), 272_000)
  assert.equal(parseWait("You have 30s left to wait."), 30_000)
  assert.equal(parseWait("That's the right answer!"), 0)
})

test("mainText strips tags, entities and bracketed links", () => {
  const html =
    "<html><main><article><p>That&#39;s the <em>right</em> answer! " +
    '[<a href="/2026">Return to Day 1</a>]</p></article></main></html>'
  assert.equal(mainText(html), "That's the right answer!")
  assert.equal(mainText("<p>no main</p>"), "")
})

test("dedent removes shared indentation and edge blank lines", () => {
  assert.equal(dedent("\n    1\n      2\n    3\n  "), "1\n  2\n3")
  assert.equal(
    dedent`
    a${1}
    b
  `,
    "a1\nb",
  )
})

test("formatDuration", () => {
  assert.equal(formatDuration(0), "0s")
  assert.equal(formatDuration(61_000), "1m 1s")
  assert.equal(formatDuration(90_061_000), "1d 1h 1m 1s")
  assert.equal(formatDuration(1_500), "2s")
})

test("parseWait reads waits written in digits", () => {
  assert.equal(parseWait("please wait 5 minutes before trying again"), 3e5)
  assert.equal(parseWait("please wait 1 hour"), 36e5)
  assert.equal(parseWait("please wait one minute"), 6e4)
  assert.equal(parseWait("You have 1h 4m 32s left to wait"), 3_872_000)
})
