import { spawn } from "node:child_process"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

export type PythonOptions = {
  /** Extra packages on top of the file's inline `# /// script` dependencies. */
  packages?: string[]
}

const BRIDGE = `
import contextlib, importlib.util, json, numbers, sys
from pathlib import Path

def encode(value):
    if isinstance(value, numbers.Integral):
        return int(value)
    if isinstance(value, (set, frozenset)):
        return sorted(value, key=repr)
    return str(value)

request = json.load(sys.stdin)
file = Path(request["file"])
sys.path.insert(0, str(file.parent))
spec = importlib.util.spec_from_file_location("aoc_solution", file)
module = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = module
out = sys.stdout
with contextlib.redirect_stdout(sys.stderr):
    spec.loader.exec_module(module)
    result = getattr(module, request["func"])(*request["args"])
json.dump(result, out, default=encode)
`

const INLINE_METADATA = /^# \/\/\/ script$/m

const parse = (json: string) =>
  JSON.parse(json, (_key, value, context?: { source?: string }) =>
    typeof value === "number" &&
    !Number.isSafeInteger(value) &&
    context?.source &&
    /^-?\d+$/.test(context.source)
      ? BigInt(context.source)
      : value,
  )

/**
 * Call `func` in a Python file through `uv`, passing JSON arguments and
 * returning its JSON result. Dependencies come from the file's inline
 * `# /// script` block. `print` inside Python goes to stderr, so it never
 * corrupts the result. Integers beyond 2^53 come back as bigint.
 */
export const callPython = async <T>(
  file: string | URL,
  func: string,
  args: unknown[] = [],
  { packages = [] }: PythonOptions = {},
): Promise<T> => {
  const resolved = path.resolve(
    file instanceof URL ? fileURLToPath(file) : file,
  )
  const source = await readFile(resolved, "utf8")

  const uvArgs = [
    "run",
    "--quiet",
    "--no-project",
    ...(INLINE_METADATA.test(source) ? ["--with-requirements", resolved] : []),
    ...packages.flatMap((name) => ["--with", name]),
    "python",
    "-c",
    BRIDGE,
  ]

  const { code, stdout, stderr } = await new Promise<{
    code: number | null
    stdout: string
    stderr: string
  }>((resolve, reject) => {
    const child = spawn("uv", uvArgs, { stdio: "pipe" })
    let stdout = ""
    let stderr = ""
    child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk))
    child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk))
    child.stdin.on("error", () => {})
    child.on("error", (error: NodeJS.ErrnoException) =>
      reject(
        error.code === "ENOENT"
          ? new Error("uv is not installed: https://docs.astral.sh/uv/")
          : error,
      ),
    )
    child.on("close", (code) => resolve({ code, stdout, stderr }))
    child.stdin.end(JSON.stringify({ file: resolved, func, args }))
  })

  const where = `${path.relative(process.cwd(), resolved)}:${func}`
  if (code !== 0)
    throw new Error(`Python ${where} exited with ${code}\n${stderr.trimEnd()}`)
  if (stderr) process.stderr.write(stderr)

  try {
    return parse(stdout)
  } catch {
    throw new Error(
      `Python ${where} returned invalid JSON: ${stdout.slice(0, 200)}`,
    )
  }
}

/** Call a Python file's `main(input)`. */
export const runPython = <T>(
  file: string | URL,
  input: unknown,
  options?: PythonOptions,
) => callPython<T>(file, "main", [input], options)
