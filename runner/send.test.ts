import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { readConfig, saveConfig, type Config } from "./config.ts"
import { sendPart } from "./send.ts"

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
