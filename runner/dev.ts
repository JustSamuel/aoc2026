import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { spawn, type ChildProcess } from "node:child_process"
import { setTimeout as sleep } from "node:timers/promises"
import { createInterface } from "node:readline/promises"
import { fetchInput, unlockTime } from "./api.ts"
import { readConfig, type Config } from "./config.ts"
import { sendPart } from "./send.ts"
import { dedent, formatDuration, pad2, paint } from "./util.ts"

const key = (k: string) => paint(["bold", "magenta"], k)

const shortHelp = () =>
  `${key("f")} fetch  ${key("s")} send  ${key("r")} rerun  ${key("k")} kill  ${key("h")} help  ${key("q")} quit`

const fullHelp = () => dedent`
  ${key("fetch")} ${key("f")}  fetch the input
  ${key("send")}  ${key("s")}  send the answers
  ${key("run")}   ${key("r")}  run the solution again
  ${key("kill")}  ${key("k")}  stop the running solution
  ${key("clear")} ${key("c")}  clear the console
  ${key("help")}  ${key("h")}  show this help
  ${key("quit")}  ${key("q")}  close the runner
`

const dayReadme = (year: number, day: number) => dedent`
  # Advent of Code ${year} - day ${day}

  Puzzle: https://adventofcode.com/${year}/day/${day}

  ## Notes

  ...
`

const scaffoldDay = (year: number, day: number, dir: string) => {
  const template = path.join("src", "template")

  if (!fs.existsSync(template)) {
    console.log(paint("red", "src/template does not exist."))
    process.exit(1)
  }

  console.log(paint("gray", `Creating ${dir} from template...`))
  fs.cpSync(template, dir, { recursive: true })
  fs.writeFileSync(path.join(dir, "input.txt"), "")
  fs.writeFileSync(path.join(dir, "README.md"), dayReadme(year, day) + "\n")
}

/**
 * If the puzzle unlocks within a day, counts down to it, then keeps
 * trying to fetch the input for a minute (the site can lag at midnight).
 */
const awaitUnlock = async (year: number, day: number, inputPath: string) => {
  const at = unlockTime(year, day)
  const wait = at - Date.now()

  if (wait <= 0 || wait > 86_400_000) return fetchInput(year, day, inputPath)

  console.log(
    `Day ${day} unlocks at ${new Date(at).toLocaleTimeString()}. Waiting... (Ctrl+C to quit)`,
  )

  while (Date.now() < at) {
    process.stdout.write(`\r  ${formatDuration(at - Date.now())} left   `)
    await sleep(Math.min(1000, Math.max(at - Date.now(), 0)))
  }
  process.stdout.write("\n")

  for (let attempt = 0; attempt < 12; attempt++) {
    await sleep(attempt === 0 ? 1000 : 5000)
    if (await fetchInput(year, day, inputPath)) return true
  }

  return false
}

const dev = async (dayArg: string | undefined) => {
  const config = readConfig()
  const lastDay = config.days.length
  const day = Number(dayArg?.match(/\d+/)?.[0])

  if (!Number.isInteger(day) || day < 1 || day > lastDay) {
    console.log(paint("red", `Pick a day between 1 and ${lastDay}.`))
    process.exit(1)
  }

  const dir = path.join("src", `day${pad2(day)}`)
  const entry = path.join(dir, "index.ts")
  const inputPath = path.join(dir, "input.txt")

  if (!fs.existsSync(dir)) scaffoldDay(config.year, day, dir)

  await awaitUnlock(config.year, day, inputPath)

  const rl = createInterface({ input: process.stdin, output: process.stdout })
  rl.setPrompt(paint("cyan", "? ") + paint("gray", "› "))

  let busy = false

  const idle = () => {
    console.log("\n" + shortHelp() + "\n")
    rl.prompt()
  }

  // The solution runs in its own process, so a slow or stuck one never
  // blocks the prompt. A new run (save or "r") replaces the current one.
  let child: ChildProcess | null = null

  // A rerun must never kill a run that is in the middle of a submission.
  let submitting = false

  const stopSolution = () => {
    if (!child) return false
    if (submitting) return false
    child.kill("SIGKILL")
    child = null
    return true
  }

  let lastRunAt = 0

  // Clears the screen and the scrollback, so only the current run is visible.
  const clearScreen = () => {
    if (process.stdout.isTTY) process.stdout.write("\x1b[2J\x1b[3J\x1b[H")
  }

  let firstRun = true

  const runSolution = () => {
    if (submitting) {
      console.log(paint("gray", "Submitting, run again in a moment."))
      return
    }

    lastRunAt = Date.now()
    stopSolution()
    if (!firstRun) clearScreen()
    firstRun = false

    console.log(paint("blue", `\n-- Day ${day} `.padEnd(40, "-") + "\n"))

    const proc = spawn(process.execPath, [entry], {
      stdio: ["ignore", "inherit", "inherit", "ipc"],
      env: {
        ...process.env,
        AOC_AUTOSUBMIT: "1",
        // Caches the compiled runner and lib files between runs.
        NODE_COMPILE_CACHE: path.join(os.tmpdir(), "aoc-compile-cache"),
      },
    })
    child = proc

    proc.on("message", (message) => {
      submitting = message === "submitting"
    })

    const slow = setTimeout(() => {
      console.log(paint("gray", "\nStill running... type k to stop it."))
      rl.prompt()
    }, 5000)

    proc.on("exit", () => {
      clearTimeout(slow)
      if (proc.killed) return
      submitting = false
      child = null
      console.log(paint("blue", "\n" + "-".repeat(39)))
      idle()
    })
  }

  process.on("exit", stopSolution)

  const send = (cfg: Config, part: 1 | 2) => {
    console.log(`\nPart ${part}:`)
    return sendPart(cfg, day, part, {
      promptAnswer: () => rl.question("Answer (empty to skip): "),
    })
  }

  /** Returns false when the prompt is shown later (after a run). */
  const handle = async (command: string): Promise<boolean> => {
    switch (command.trim().toLowerCase()) {
      case "f":
      case "fetch":
        await fetchInput(config.year, day, inputPath)
        break
      case "s":
      case "send": {
        const cfg = readConfig()
        if (await send(cfg, 1)) await send(cfg, 2)
        break
      }
      case "r":
      case "run":
        runSolution()
        return false
      case "k":
      case "kill":
        console.log(
          submitting
            ? "Submitting, not stopping that."
            : stopSolution()
              ? "Stopped."
              : "Nothing is running.",
        )
        break
      case "h":
      case "help":
        console.log("\n" + fullHelp())
        break
      case "c":
      case "clear":
        clearScreen()
        break
      case "q":
      case "quit":
        process.exit(0)
      case "":
        break
      default:
        console.log("Unknown command.")
    }
    return true
  }

  // Commands run one at a time, in the order they were typed.
  let queue = Promise.resolve()

  const enqueue = (command: string) => {
    busy = true
    queue = queue.then(async () => {
      const showPrompt = await handle(command)
      busy = false
      if (showPrompt) idle()
    })
  }

  rl.on("line", (line) => enqueue(line))

  // In a terminal a single key is a command, no Enter needed. Keys are
  // ignored while a command runs, so typing an answer still works.
  process.stdin.on("keypress", (_chunk, k) => {
    if (busy || !k || k.ctrl || k.meta || !/^[fskrhqc]$/i.test(k.sequence ?? "")) {
      return
    }
    rl.write(null, { ctrl: true, name: "u" })
    enqueue(k.sequence)
  })
  rl.on("close", () => queue.then(() => process.exit(0)))

  let timer: NodeJS.Timeout | undefined

  fs.watch("src", { recursive: true }, (_event, file) => {
    if (busy || !file || ![".ts", ".js", ".mjs"].includes(path.extname(file))) {
      return
    }

    // macOS can report changes made just before the watcher started
    // (e.g. copying the template), so skip files older than the last run.
    const mtime = fs.statSync(path.join("src", file), {
      throwIfNoEntry: false,
    })?.mtimeMs
    if (mtime === undefined || mtime < lastRunAt) return

    clearTimeout(timer)
    timer = setTimeout(() => {
      runSolution()
    }, 50)
  })

  runSolution()
}

export default dev
