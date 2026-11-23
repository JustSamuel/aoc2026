import { styleText } from "node:util"

type Style = Parameters<typeof styleText>[0]

export const paint = (style: Style, text: string) => styleText(style, text)

export const toFixed = (value: number, precision = 3) =>
  Number(value.toFixed(precision))

export const pad2 = (n: number) => String(n).padStart(2, "0")

/** Removes the common leading indentation and surrounding blank lines. */
export const dedent = (
  input: string | TemplateStringsArray,
  ...values: unknown[]
) => {
  const text =
    typeof input === "string"
      ? input
      : input.reduce((acc, s, i) => acc + s + (values[i] ?? ""), "")
  const lines = text.replace(/^\s*\n|\n\s*$/g, "").split("\n")
  const indent = Math.min(
    ...lines
      .filter((line) => line.trim() !== "")
      .map((line) => line.match(/^\s*/)![0].length),
  )

  return lines.map((line) => line.slice(indent)).join("\n")
}

/** Formats a duration in ms as e.g. "1d 2h 3m 4s". */
export const formatDuration = (ms: number) => {
  const total = Math.ceil(ms / 1000)
  const parts: [number, string][] = [
    [Math.floor(total / 86400), "d"],
    [Math.floor((total % 86400) / 3600), "h"],
    [Math.floor((total % 3600) / 60), "m"],
    [total % 60, "s"],
  ]

  return (
    parts
      .filter(([value]) => value > 0)
      .map(([value, unit]) => `${value}${unit}`)
      .join(" ") || "0s"
  )
}
