import fs from "node:fs"
import { dayStars, readConfig, totalStars, type Config } from "./config.ts"
import { pad2, toFixed } from "./util.ts"

const STAR = "%E2%98%85"
const EMPTY = "%E2%98%86"

export const renderBadges = (config: Config) =>
  config.days
    .map((_, i) => {
      const day = pad2(i + 1)
      const [s1, s2] = dayStars(config, i)
      const color = s1 && s2 ? "green" : s1 || s2 ? "yellow" : "gray"
      const badge = `![Day ${day}](https://badgen.net/badge/${day}/${s1 ? STAR : EMPTY}${s2 ? STAR : EMPTY}/${color})`

      return color === "gray" ? badge : `[${badge}](src/day${day})`
    })
    .join("\n")

const ms = (time: number | null, solved: boolean) =>
  solved && time !== null ? `${toFixed(time)} ms` : "-"

export const renderResults = (config: Config) => {
  let totalTime = 0

  const rows = config.days.map(({ part1, part2 }, i) => {
    const t1 = part1.solved ? (part1.time ?? 0) : 0
    const t2 = part2.solved ? (part2.time ?? 0) : 0
    totalTime += t1 + t2

    const both = t1 + t2 > 0 ? `${toFixed(t1 + t2)} ms` : "-"
    return `| ${pad2(i + 1)} | ${ms(part1.time, part1.solved)} | ${ms(part2.time, part2.solved)} | ${both} |`
  })

  return [
    "| Day | Part 1 | Part 2 | Both |",
    "| --: | -----: | -----: | ---: |",
    ...rows,
    "",
    `**Stars:** ${totalStars(config)}/${config.days.length * 2} · **Total time:** ${toFixed(totalTime)} ms`,
  ].join("\n")
}

const replaceSection = (readme: string, tag: string, body: string) =>
  readme.replace(
    new RegExp(`<!--${tag}-->[\\s\\S]*<!--/${tag}-->`),
    `<!--${tag}-->\n\n${body}\n\n<!--/${tag}-->`,
  )

export const updateReadme = () => {
  if (!fs.existsSync("README.md")) return
  const config = readConfig()
  let readme = fs.readFileSync("README.md", "utf8")

  readme = replaceSection(readme, "SOLUTIONS", renderBadges(config))
  readme = replaceSection(readme, "RESULTS", renderResults(config))

  fs.writeFileSync("README.md", readme)
}
