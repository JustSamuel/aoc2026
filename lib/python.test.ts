import assert from "node:assert/strict"
import { mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { pathToFileURL } from "node:url"
import { callPython, runPython } from "./python.ts"

const module = async (source: string) => {
  const directory = await mkdtemp(path.join(tmpdir(), "aoc-python-"))
  const file = path.join(directory, "module.py")
  await writeFile(file, source)
  return file
}

test("callPython calls a named function with JSON arguments", async () => {
  const file = await module(
    "def combine(text, count):\n    return {'value': text * count}\n",
  )
  assert.deepEqual(await callPython(file, "combine", ["ab", 2]), {
    value: "abab",
  })
})

test("runPython calls main and supports packages", async () => {
  const file = await module(
    "from sympy import Rational\n\ndef main(value):\n    return str(Rational(value, 3))\n",
  )
  assert.equal(await runPython(file, 6, { packages: ["sympy"] }), "2")
})

test("runPython reads inline script dependencies and accepts a URL", async () => {
  const file = await module(
    '# /// script\n# dependencies = ["sympy"]\n# ///\nfrom sympy import Rational\n\ndef main(value):\n    return Rational(value, 4)\n',
  )
  assert.equal(await runPython(pathToFileURL(file), 2), "1/2")
})

test("print output does not corrupt the result", async () => {
  const file = await module(
    "print('loading')\n\ndef main(value):\n    print('working')\n    return value + 1\n",
  )
  assert.equal(await runPython(file, 1), 2)
})

test("big integers, sympy integers and sets convert to JSON", async () => {
  const file = await module(
    '# /// script\n# dependencies = ["sympy"]\n# ///\nfrom sympy import Integer\n\ndef main(_):\n    return [2**70, Integer(5), {3, 1, 2}]\n',
  )
  assert.deepEqual(await runPython(file, null), [2n ** 70n, 5, [1, 2, 3]])
})

test("callPython reports Python exceptions", async () => {
  const file = await module(
    "def fail():\n    raise ValueError('expected failure')\n",
  )
  await assert.rejects(callPython(file, "fail"), /expected failure/)
})
