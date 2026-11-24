import { after, before, beforeEach, describe, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { readConfig, saveConfig, type Config } from "./config.ts"
import run from "./index.ts"
import { autoSend, sendPart } from "./send.ts"

let body = ""
let requests = 0
let server: http.Server

const part = (result: string | null = null) => ({
  solved: false,
  result,
  attempts: [] as string[],
  time: null,
})

const makeConfig = (p1: string | null, p2: string | null = null): Config => ({
  year: 2026,
  days: Array.from({ length: 12 }, (_, i) => ({
    part1: part(i === 0 ? p1 : null),
    part2: part(i === 0 ? p2 : null),
  })),
})

before(async () => {
  process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), "aoc-send-")))
  process.env.AOC_SESSION_KEY = "test"
  server = http.createServer((req, res) => {
    requests++
    req.resume()
    res.end(`<html><main><article>${body}</article></main></html>`)
  })
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r))
  process.env.AOC_API = `http://127.0.0.1:${(server.address() as any).port}`
})

after(() => {
  server.close()
})

beforeEach(() => {
  requests = 0
  body = ""
})

test("a wrong answer is recorded and its wait time blocks the next send", async () => {
  const config = makeConfig("41")
  body = "That's not the right answer. Please wait 5m before trying again."

  assert.equal(await sendPart(config, 1, 1), false)
  assert.equal(requests, 1)
  assert.deepEqual(config.days[0].part1.attempts, ["41"])
  assert.equal(config.days[0].part1.solved, false)

  const blocked = readConfig().blockedUntil!
  assert.ok(blocked > Date.now() + 4 * 6e4 && blocked <= Date.now() + 5 * 6e4)

  // A new answer is refused locally while the cooldown runs.
  config.days[0].part1.result = "42"
  assert.equal(await sendPart(config, 1, 1), false)
  assert.equal(requests, 1)
})

test("an already tried answer is not sent again", async () => {
  const config = makeConfig("41")
  config.days[0].part1.attempts.push("41")

  assert.equal(await sendPart(config, 1, 1), false)
  assert.equal(requests, 0)
})

test("an expired cooldown is cleared and the answer is sent", async () => {
  const config = makeConfig("42")
  config.blockedUntil = Date.now() - 1000
  saveConfig(config)
  body = "That's the right answer!"

  assert.equal(await sendPart(config, 1, 1), true)
  assert.equal(requests, 1)
  assert.equal(config.days[0].part1.solved, true)
  assert.equal(readConfig().blockedUntil, undefined)
})

test("a multiline answer is skipped without a prompt", async () => {
  const config = makeConfig("#.#\n.#.")

  assert.equal(await sendPart(config, 1, 1), false)
  assert.equal(requests, 0)
})

test("a multiline answer is replaced by the typed answer", async () => {
  const config = makeConfig("#.#\n.#.")
  body = "That's the right answer!"

  const ok = await sendPart(config, 1, 1, {
    promptAnswer: async () => " ABC \n",
  })
  assert.equal(ok, true)
  assert.equal(requests, 1)
  assert.equal(config.days[0].part1.result, "ABC")
})

test("an empty or repeated typed answer is not sent", async () => {
  const empty = makeConfig("#.#\n.#.")
  assert.equal(
    await sendPart(empty, 1, 1, { promptAnswer: async () => "  " }),
    false,
  )

  const repeat = makeConfig("#.#\n.#.")
  repeat.days[0].part1.attempts.push("ABC")
  assert.equal(
    await sendPart(repeat, 1, 1, { promptAnswer: async () => "ABC" }),
    false,
  )
  assert.equal(requests, 0)
})

const both = { 1: true, 2: true }

test("autoSend sends part 1, then part 2 once part 1 is solved", async () => {
  const config = makeConfig("1", "2")
  body = "That's the right answer!"

  await autoSend(config, 1, both)
  assert.equal(requests, 2)
  assert.equal(config.days[0].part2.solved, true)
})

test("autoSend does not send part 2 when part 1 is wrong", async () => {
  const config = makeConfig("1", "2")
  body = "That's not the right answer."

  await autoSend(config, 1, both)
  assert.equal(requests, 1)
  assert.equal(config.days[0].part2.solved, false)
})

test("autoSend skips unchanged parts and multiline answers", async () => {
  const config = makeConfig("1", "#.\n.#")
  config.days[0].part1.solved = true
  await autoSend(config, 1, { 1: false, 2: true })
  assert.equal(requests, 0)
})

test("autoSend respects the cooldown", async () => {
  const config = makeConfig("1", "2")
  config.blockedUntil = Date.now() + 60_000
  await autoSend(config, 1, both)
  assert.equal(requests, 0)
})

describe("run() autosubmit", () => {
  const solve = (
    answer: string,
    expected: string | null,
    runInputOnFailure = false,
  ) => ({
    runInputOnFailure,
    part1: {
      solution: () => answer,
      tests: expected === null ? [] : [{ input: "x", expected }],
    },
    onlyTests: false,
  })

  const runDay = async (
    answer: string,
    expected: string | null,
    auto = true,
    runInputOnFailure = false,
    stored: string | null = null,
  ) => {
    const dir = path.join(process.cwd(), "src", "day01")
    fs.mkdirSync(dir, { recursive: true })
    const input = path.join(dir, "input.txt")
    fs.writeFileSync(input, "data")
    saveConfig(makeConfig(stored))
    if (auto) process.env.AOC_AUTOSUBMIT = "1"
    else delete process.env.AOC_AUTOSUBMIT
    try {
      await run(solve(answer, expected, runInputOnFailure), input)
    } finally {
      delete process.env.AOC_AUTOSUBMIT
    }
  }

  test("submits a new answer when the tests pass", async () => {
    body = "That's the right answer!"
    await runDay("7", "7")
    assert.equal(requests, 1)
    assert.equal(readConfig().days[0].part1.solved, true)
  })

  test("submits a stored answer that was never solved", async () => {
    body = "That's the right answer!"
    await runDay("7", "7", true, false, "7")
    assert.equal(requests, 1)
    assert.equal(readConfig().days[0].part1.solved, true)
  })

  test("does not submit when a test fails", async () => {
    await runDay("7", "8")
    assert.equal(requests, 0)
  })

  test("a failing test skips the real input by default", async () => {
    await runDay("7", "8")
    assert.equal(readConfig().days[0].part1.result, null)
  })

  test("runInputOnFailure runs the input but still does not submit", async () => {
    await runDay("7", "8", true, true)
    assert.equal(requests, 0)
    assert.equal(readConfig().days[0].part1.result, "7")
  })

  test("does not submit a part without tests", async () => {
    await runDay("7", null)
    assert.equal(requests, 0)
    assert.equal(readConfig().days[0].part1.result, "7")
  })

  test("does not submit outside the dev runner", async () => {
    await runDay("7", "7", false)
    assert.equal(requests, 0)
  })
})
