import { after, before, beforeEach, describe, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { readConfig, saveConfig, type Config } from "./config.ts"
import run, { dbg } from "./index.ts"
import { autoSend, sendPart } from "./send.ts"

let body = ""
/** The page served to GET requests; falls back to `body` when null. */
let page: string | null = null
/** The reply to a level 2 POST; falls back to `body` when null. */
let level2: string | null = null
let posts: string[] = []
let requests = 0
let server: http.Server

const part = (result: string | null = null) => ({
  solved: false,
  result,
  attempts: [] as string[],
  time: null,
})

/** Also saved, since the runner always has the config on disk. */
const makeConfig = (p1: string | null, p2: string | null = null): Config => {
  const config = {
    year: 2026,
    days: Array.from({ length: 12 }, (_, i) => ({
      part1: part(i === 0 ? p1 : null),
      part2: part(i === 0 ? p2 : null),
    })),
  }
  saveConfig(config)
  return config
}

before(async () => {
  process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), "aoc-send-")))
  process.env.AOC_SESSION_KEY = "test"
  server = http.createServer((req, res) => {
    requests++
    let sent = ""
    req.on("data", (c) => (sent += c))
    req.on("end", () => {
      if (req.method === "POST") posts.push(sent)
      const text =
        req.method === "GET" && page !== null
          ? page
          : sent.startsWith("level=2") && level2 !== null
            ? level2
            : body
      res.end(`<html><main><article>${text}</article></main></html>`)
    })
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
  page = null
  level2 = null
  posts = []
  delete process.env.AOC_DRY_RUN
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

  test("stops after the first failing test, also across parts", async () => {
    const calls: string[] = []
    const part = (tag: string) => ({
      solution: (i: string) => {
        calls.push(tag + i)
        return "0"
      },
      tests: [
        { input: "a", expected: "1" },
        { input: "b", expected: "1" },
      ],
    })
    const log = console.log
    console.log = () => {}
    try {
      await run({ part1: part("1"), part2: part("2"), onlyTests: true }, "src/day01/input.txt")
      assert.deepEqual(calls, ["1a"])
      calls.length = 0
      await run({
        part1: part("1"),
        part2: part("2"),
        onlyTests: true,
        failFast: false,
      }, "src/day01/input.txt")
      assert.deepEqual(calls, ["1a", "1b", "2a", "2b"])
    } finally {
      console.log = log
    }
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

describe("run() dbg output", () => {
  const logged = async (
    answer: string,
    expected: string,
    accepted?: string,
    fail?: "throw",
  ) => {
    const input = path.join(process.cwd(), "src", "day01", "input.txt")
    fs.mkdirSync(path.dirname(input), { recursive: true })
    fs.writeFileSync(input, "data")
    const config = makeConfig(null)
    if (accepted !== undefined) {
      Object.assign(config.days[0].part1, { solved: true, accepted })
    }
    saveConfig(config)

    const out: string[] = []
    const { log, error, dir } = console
    console.log = console.dir = () => {}
    console.error = (s: string) => out.push(s)
    try {
      await run(
        {
          part1: {
            solution: (i) => {
              dbg(`saw ${i}`)
              if (fail && i === "data") throw new Error("boom")
              return answer
            },
            tests: [{ input: "x", expected }],
          },
        },
        input,
      )
    } catch (e) {
      if (!fail) throw e
    } finally {
      Object.assign(console, { log, error, dir })
    }
    return out
  }

  test("passing test is quiet, unaccepted real input prints", async () => {
    assert.deepEqual(await logged("7", "7"), ["saw data"])
  })

  test("failing test prints", async () => {
    assert.deepEqual(await logged("7", "8"), ["saw x"])
  })

  test("accepted part with the same answer is quiet", async () => {
    assert.deepEqual(await logged("7", "7", "7"), [])
  })

  test("accepted part with a different answer prints", async () => {
    assert.deepEqual(await logged("7", "7", "9"), ["saw data"])
  })

  test("accepted part that throws prints", async () => {
    assert.deepEqual(await logged("7", "7", "7", "throw"), ["saw data"])
  })
})

test("an accepted answer is remembered as the run output", async () => {
  const config = makeConfig("#.#\n.#.")
  body = "That's the right answer!"
  await sendPart(config, 1, 1, { promptAnswer: async () => "ABC" })
  assert.equal(readConfig().days[0].part1.accepted, "#.#\n.#.")
})

describe("run() output order", () => {
  /** stdout and stderr lines of one day, in the order they were printed. */
  const printed = async (expected: string, accepted?: string) => {
    const input = path.join(process.cwd(), "src", "day01", "input.txt")
    fs.mkdirSync(path.dirname(input), { recursive: true })
    fs.writeFileSync(input, "data")
    const config = makeConfig(null)
    if (accepted !== undefined) {
      Object.assign(config.days[0].part1, { solved: true, accepted })
    }
    saveConfig(config)

    const out: string[] = []
    const { log, error, dir } = console
    console.log = console.error = console.dir = (...v: unknown[]) =>
      out.push(v.join(" "))
    try {
      await run(
        {
          part1: {
            solution: () => (dbg("LOG"), "7"),
            tests: [{ input: "x", expected }],
          },
        },
        input,
      )
    } finally {
      Object.assign(console, { log, error, dir })
    }
    return out.join("\n")
  }

  test("a failing test logs before its verdict", async () => {
    assert.match(await printed("8"), /LOG[^]*✘[^]*Result[^]*Expected/)
  })

  test("a changed accepted answer logs before the part", async () => {
    assert.match(await printed("7", "9"), /✔[^]*LOG[^]*Part 1 /)
  })
})

test("a run that finishes during a send keeps its result", async () => {
  const config = makeConfig("1")
  body = "That's the right answer!"

  const sending = sendPart(config, 1, 1)
  const newer = readConfig()
  newer.days[0].part2.result = "newer"
  saveConfig(newer)
  await sending

  assert.equal(readConfig().days[0].part2.result, "newer")
  assert.equal(readConfig().days[0].part1.solved, true)
})

describe("run() stale answers", () => {
  const input = () => path.join(process.cwd(), "src", "day01", "input.txt")
  const failing = { solution: () => "2", tests: [{ input: "x", expected: "9" }] }

  const runQuietly = async (solutions: Parameters<typeof run>[0]) => {
    fs.mkdirSync(path.dirname(input()), { recursive: true })
    fs.writeFileSync(input(), "data")
    const log = console.log
    console.log = () => {}
    try {
      await run(solutions, input())
    } finally {
      console.log = log
    }
  }

  test("failing tests clear the unsolved answer", async () => {
    makeConfig("old")
    await runQuietly({ part1: failing })
    assert.equal(readConfig().days[0].part1.result, null)
  })

  test("a crash clears the unsolved answer", async () => {
    makeConfig("old")
    const crash = () => {
      throw new Error("boom")
    }
    await assert.rejects(runQuietly({ part1: { solution: crash } }), /boom/)
    assert.equal(readConfig().days[0].part1.result, null)
  })

  test("a solved part keeps its result and time", async () => {
    const config = makeConfig("42")
    Object.assign(config.days[0].part1, { solved: true, time: 5 })
    saveConfig(config)
    await runQuietly({ part1: failing })
    assert.equal(readConfig().days[0].part1.result, "42")
    assert.equal(readConfig().days[0].part1.time, 5)
  })
})

describe("the final star of the last day", () => {
  const FORM = `<form method="post" action="12/answer"><input type="hidden" name="level" value="2"/><input type="hidden" name="answer" value="0"/><input type="submit" value="[Go]"/></form>`
  const DONE = "Both parts of this puzzle are complete! They provide two gold stars: **"

  /** Day 12 of 12 with part 1 ready to send. */
  const lastDay = (p1: string | null = "ans") => {
    const config = makeConfig(null)
    config.days[11].part1.result = p1
    saveConfig(config)
    return config
  }

  test("posts the form fields once part 1 is accepted", async () => {
    const config = lastDay()
    page = FORM
    body = "That's the right answer!"

    await autoSend(config, 12, { 1: true, 2: false })

    // part 1 answer, page read, final star post
    assert.deepEqual(posts, ["level=1&answer=ans", "level=2&answer=0"])
    assert.equal(config.days[11].part1.solved, true)
    assert.equal(config.days[11].part2.solved, true)
    assert.equal(readConfig().days[11].part2.solved, true)
  })

  test("part 1 already accepted on the site still triggers the star", async () => {
    const config = lastDay("ans")
    page = `Your puzzle answer was <code>ans</code>.${FORM}`
    body = "You don't seem to be solving the right level. Did you already complete it?"
    level2 = "That's the right answer!"

    await autoSend(config, 12, { 1: true, 2: false })

    assert.deepEqual(posts, ["level=1&answer=ans", "level=2&answer=0"])
    assert.equal(config.days[11].part1.solved, true)
    assert.equal(config.days[11].part2.solved, true)
  })

  test("a different accepted answer on the site is not treated as solved", async () => {
    const config = lastDay("ans")
    page = `Your puzzle answer was <code>other</code>.${FORM}`
    body = "You don't seem to be solving the right level."

    await autoSend(config, 12, { 1: true, 2: false })

    assert.deepEqual(posts, ["level=1&answer=ans"])
    assert.equal(config.days[11].part1.solved, false)
  })

  test("does nothing when part 1 is wrong", async () => {
    const config = lastDay()
    body = "That's not the right answer."

    await autoSend(config, 12, { 1: true, 2: false })

    assert.deepEqual(posts, ["level=1&answer=ans"])
    assert.equal(config.days[11].part2.solved, false)
  })

  test("does not repeat when part 1 was solved in an earlier run", async () => {
    const config = lastDay()
    config.days[11].part1.solved = true
    page = FORM

    await autoSend(config, 12, { 1: false, 2: false })

    assert.equal(requests, 0)
  })

  test("sending by hand collects it after part 1 is solved", async () => {
    const config = lastDay()
    config.days[11].part1.solved = true
    page = FORM
    body = "That's the right answer!"

    assert.equal(await sendPart(config, 12, 2), true)
    assert.deepEqual(posts, ["level=2&answer=0"])
  })

  test("without the form nothing is posted", async () => {
    const config = lastDay()
    config.days[11].part1.solved = true
    page = "Get all the other stars first."

    assert.equal(await sendPart(config, 12, 2), false)
    assert.deepEqual(posts, [])
    assert.equal(config.days[11].part2.solved, false)
  })

  test("an unexpected reply is checked against the page", async () => {
    const config = lastDay()
    config.days[11].part1.solved = true
    body = "Merry Christmas!"

    // The page shows the form on the first read, the finished day after.
    let reads = 0
    const original = server.listeners("request")[0] as http.RequestListener
    server.removeAllListeners("request")
    server.on("request", (req, res) => {
      requests++
      let sent = ""
      req.on("data", (c) => (sent += c))
      req.on("end", () => {
        if (req.method === "POST") posts.push(sent)
        const text =
          req.method === "GET" ? (reads++ === 0 ? FORM : DONE) : body
        res.end(`<html><main><article>${text}</article></main></html>`)
      })
    })
    try {
      assert.equal(await sendPart(config, 12, 2), true)
      assert.deepEqual(posts, ["level=2&answer=0"])
    } finally {
      server.removeAllListeners("request")
      server.on("request", original)
    }
  })

  test("an already finished day is marked solved without posting", async () => {
    const config = lastDay()
    config.days[11].part1.solved = true
    page = DONE

    assert.equal(await sendPart(config, 12, 2), true)
    assert.deepEqual(posts, [])
  })

  test("a dry run posts nothing", async () => {
    const config = lastDay()
    config.days[11].part1.solved = true
    page = FORM
    process.env.AOC_DRY_RUN = "1"

    assert.equal(await sendPart(config, 12, 2), false)
    assert.deepEqual(posts, [])
    assert.equal(config.days[11].part2.solved, false)
  })
})
