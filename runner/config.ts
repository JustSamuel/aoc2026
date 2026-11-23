import fs from "node:fs"

const CONFIG_FILE = ".aocrunner.json"

export type PartState = {
  solved: boolean
  result: string | null
  attempts: string[]
  time: number | null
}

export type DayState = { part1: PartState; part2: PartState }

export type Config = {
  year: number
  blockedUntil?: number
  days: DayState[]
}

export const readConfig = (): Config =>
  JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"))

export const saveConfig = (config: Config) =>
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2) + "\n")

/**
 * Stars earned on a given day (0-based index).
 *
 * The last day has a single puzzle. Its second star is awarded once
 * every other star of the event has been collected.
 */
export const dayStars = (config: Config, index: number): [boolean, boolean] => {
  const { part1, part2 } = config.days[index]
  const isLast = index === config.days.length - 1

  if (!isLast) {
    return [part1.solved, part2.solved]
  }

  const allOthers = config.days
    .slice(0, -1)
    .every((day) => day.part1.solved && day.part2.solved)

  return [part1.solved, part2.solved || (part1.solved && allOthers)]
}

export const totalStars = (config: Config) =>
  config.days
    .map((_, i) => dayStars(config, i))
    .flat()
    .filter(Boolean).length
