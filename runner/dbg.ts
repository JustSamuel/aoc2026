import fs from "node:fs"
import { formatWithOptions, stripVTControlCharacters } from "node:util"

const MAX_HELD = 200

let live = true
let held: string[] = []
let dropped = 0
/** Kept open, since reopening on every line is slow. */
let logFd: number | undefined
/** Written to the log file before the block's first printed entry. */
let header: string | undefined

const print = (text: string) => {
  console.error(text)
  if (logFd === undefined) return
  const head = header ? `-- ${header} --\n` : ""
  header = undefined
  fs.writeSync(logFd, `${head}${stripVTControlCharacters(text)}\n`)
}

/** Discards held entries. Live mode prints at once, otherwise entries wait. */
export const startCapture = (printLive: boolean, label?: string) => {
  live = printLive
  header = label
  held = []
  dropped = 0
}

export const dropDbg = () => startCapture(true)

export const flushDbg = () => {
  if (dropped > 0) print(`(${dropped} earlier entries dropped)`)
  for (const text of held) print(text)
  dropDbg()
}

/** Empties the file. Printed entries are appended to it from now on. */
export const setLogFile = (file: string) => {
  if (logFd !== undefined) fs.closeSync(logFd)
  logFd = fs.openSync(file, "w")
}

/** Like console.error, but the runner hides it when the run is correct. */
export const dbg = (...values: unknown[]) => {
  // Formatted now, so later mutation does not change what was logged.
  const text = formatWithOptions(
    { colors: Boolean(process.stderr.isTTY), depth: 4 },
    ...values,
  )
  if (live) return print(text)
  held.push(text)
  if (held.length > MAX_HELD) {
    held.shift()
    dropped++
  }
}
