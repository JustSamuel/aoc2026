import { beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { dbg, dropDbg, flushDbg, setLogFile, startCapture } from "./dbg.ts"

let out: string[] = []
beforeEach((t) => {
  out = []
  ;(t as import("node:test").TestContext).mock.method(
    console,
    "error",
    (s: string) => out.push(s),
  )
  dropDbg()
})

test("prints immediately outside a capture", () => {
  dbg("a", 1)
  assert.deepEqual(out, ["a 1"])
})

test("holds until flushed, formatted at log time", () => {
  const xs = [1]
  startCapture(false)
  dbg(xs)
  xs.push(2)
  assert.equal(out.length, 0)
  flushDbg()
  assert.match(out.join("\n"), /\[ .*1.* \]/)
  assert.doesNotMatch(out.join("\n"), /2/)
})

test("drop discards", () => {
  startCapture(false)
  dbg("a")
  dropDbg()
  flushDbg()
  assert.equal(out.length, 0)
})

test("keeps the last 200 entries and says how many were dropped", () => {
  startCapture(false)
  for (let i = 0; i < 205; i++) dbg(`v${i}`)
  flushDbg()
  assert.equal(out.length, 201)
  assert.match(out[0], /5 earlier/)
  assert.equal(out[1], "v5")
  assert.equal(out[200], "v204")
})

test("writes printed entries to the log file, under their label", () => {
  const file = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "aoc-dbg-")),
    "output.log",
  )
  fs.writeFileSync(file, "stale")
  setLogFile(file)
  startCapture(false, "Part 1, test 1")
  dbg("hidden")
  dropDbg()
  startCapture(false, "Part 1")
  dbg("shown", 1)
  flushDbg()
  assert.equal(fs.readFileSync(file, "utf8"), "-- Part 1 --\nshown 1\n")
})

// Reopening the file on every line made a logging loop about 30x slower.
test("keeps the log file open between entries", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aoc-dbg-"))
  const file = path.join(dir, "output.log")
  setLogFile(file)
  fs.renameSync(file, `${file}.moved`)
  dbg("a")
  assert.equal(fs.readFileSync(`${file}.moved`, "utf8"), "a\n")
})
