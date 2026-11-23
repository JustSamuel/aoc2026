import fs from "node:fs"
import dev from "./dev.ts"
import { updateReadme } from "./readme.ts"
import { paint } from "./util.ts"

if (fs.existsSync(".env")) process.loadEnvFile(".env")

const [command, ...args] = process.argv.slice(2)

switch (command) {
  case "day":
    await dev(args[0])
    break
  case "readme":
    updateReadme()
    break
  default:
    console.log(paint("red", `Unknown command: ${command ?? "(none)"}`))
    console.log("Usage: node runner/cli.ts day <n> | readme")
    process.exit(1)
}
