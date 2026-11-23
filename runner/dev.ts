import fs from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { createInterface } from "node:readline/promises"
import { fetchInput, submitAnswer } from "./api.ts"
import { readConfig, saveConfig, type Config } from "./config.ts"
import { updateReadme } from "./readme.ts"
import { dedent, pad2, paint } from "./util.ts"

const key = (k: string) => paint(["bold", "magenta"], k)

const shortHelp = () =>
  `${key("f")} fetch  ${key("s")} send  ${key("r")} rerun  ${key("h")} help  ${key("q")} quit`

const fullHelp = () => dedent`
  ${key("fetch")} ${key("f")}  fetch the input
  ${key("send")}  ${key("s")}  send the answers
  ${key("run")}   ${key("r")}  run the solution again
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

  await fetchInput(config.year, day, inputPath)

  const runSolution = () => {
    console.log(paint("blue", `\n-- Day ${day} `.padEnd(40, "-") + "\n"))
    spawnSync(process.execPath, [entry], { stdio: "inherit" })
    console.log(paint("blue", "\n" + "-".repeat(39)))
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout })
  rl.setPrompt(paint("cyan", "? ") + paint("gray", "› "))

  let busy = false

  const idle = () => {
    console.log("\n" + shortHelp() + "\n")
    rl.prompt()
  }

  const send = async (cfg: Config, part: 1 | 2) => {
    console.log(`\nPart ${part}:`)
    const state = cfg.days[day - 1][part === 1 ? "part1" : "part2"]

    if (state.solved) {
      console.log(paint("green", "Already solved."))
      return true
    }

    if (state.result === null) {
      if (part === 2 && day === lastDay) {
        console.log(
          paint(
            "gray",
            `Day ${day} has one puzzle. Collect the final star on the site.`,
          ),
        )
      } else {
        console.log(paint("yellow", "No answer, skipping."))
      }
      return false
    }

    if (state.attempts.includes(state.result)) {
      console.log(paint("yellow", "You already tried this answer, skipping."))
      return false
    }

    let answer = state.result

    if (answer.includes("\n")) {
      console.log(
        paint(
          "yellow",
          "The answer is multiline art. Read it and type the real answer.",
        ),
      )
      answer = (await rl.question("Answer (empty to skip): ")).trim()
      if (answer === "") {
        console.log(paint("yellow", "Skipping."))
        return false
      }
    }

    const status = await submitAnswer(cfg.year, day, part, answer)

    if (status === "solved") {
      state.solved = true
      state.result = answer
    } else if (status === "wrong") {
      state.attempts.push(answer)
    }

    saveConfig(cfg)
    if (status === "solved") updateReadme()

    return status === "solved"
  }

  const handle = async (command: string) => {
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
        break
      case "h":
      case "help":
        console.log("\n" + fullHelp())
        break
      case "c":
      case "clear":
        console.clear()
        break
      case "q":
      case "quit":
        process.exit(0)
      case "":
        break
      default:
        console.log("Unknown command.")
    }
  }

  // Commands run one at a time, in the order they were typed.
  let queue = Promise.resolve()

  rl.on("line", (line) => {
    queue = queue.then(async () => {
      busy = true
      await handle(line)
      busy = false
      idle()
    })
  })
  rl.on("close", () => queue.then(() => process.exit(0)))

  let timer: NodeJS.Timeout | undefined

  fs.watch("src", { recursive: true }, (_event, file) => {
    if (busy || !file || ![".ts", ".js", ".mjs"].includes(path.extname(file))) {
      return
    }

    clearTimeout(timer)
    timer = setTimeout(() => {
      console.clear()
      runSolution()
      idle()
    }, 50)
  })

  runSolution()
  idle()
}

export default dev
