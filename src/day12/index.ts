// dbg(...) logs only when a run is not known to be correct.
import run, { dbg } from "#runner"
// Shared helpers: ints, blocks, Grid, DIRS4, bfs, dijkstra, memo, lcm, ...
import { bfs, dijkstra, DIRS4, Grid, lines, type Point } from "#lib"

type Room = { template: string[]; map: string[] }
type Rooms = Record<string, Room>

type Tile = number[][]
type Tiles = Record<string, Tile>
type Door = [x: number, y: number, side: number]

const parseInput = (raw: string) => {
  const rows = lines(raw)
    .map((row) => {
      return row.trim()
    })
    .filter(Boolean)
  const roomCount = rows.filter((row) => {
    return row.startsWith("Room")
  }).length
  const size = (rows.length / roomCount - 1) / 2

  const rooms: Rooms = {}
  for (let i = 0; i < rows.length; i += 2 * size + 1) {
    const name = rows[i].match(/"(.)"/)![1]
    const template = rows.slice(i + 1, i + 1 + size)
    const map = rows.slice(i + 1 + size, i + 1 + 2 * size)
    rooms[name] = { template, map }
  }
  return rooms
}

const doorsOf = (size: number): Point[] => {
  const mid = size >> 1
  return [
    [mid, 0],
    [size - 1, mid],
    [mid, size - 1],
    [0, mid],
  ]
}

const roomTile = (map: string[]): Tile => {
  const grid = Grid.parse(map.join("\n"))
  const doors = doorsOf(map.length)
  const floorNeighbors = (p: Point) => {
    return grid.neighbors(p).filter((n) => {
      return grid.get(n) === "."
    })
  }

  return doors.map((from) => {
    const { dist } = bfs(from, floorNeighbors)
    return doors.map((to) => {
      return dist.get(String(to)) ?? Infinity
    })
  })
}

const bigTile = (template: string[], tiles: Tiles): Tile => {
  const doors: Door[] = doorsOf(template.length).map(([x, y], side) => {
    return [x, y, side]
  })

  const moves = ([x, y, side]: Door) => {
    const result: [Door, number][] = []

    tiles[template[y][x]][side].forEach((steps, otherSide) => {
      if (otherSide !== side && steps < Infinity) {
        result.push([[x, y, otherSide], steps])
      }
    })

    // step through this door into the neighbouring room's facing door
    const [dx, dy] = DIRS4[side]
    const [nx, ny] = [x + dx, y + dy]
    if (template[ny]?.[nx]) {
      result.push([[nx, ny, (side + 2) % 4], 1])
    }
    return result
  }

  return doors.map((from) => {
    const { dist } = dijkstra(from, moves)
    return doors.map((to) => {
      return dist.get(String(to)) ?? Infinity
    })
  })
}

const part1 = (rawInput: string) => {
  const rooms = parseInput(rawInput)
  dbg(rooms)

  let tiles: Tiles = {}
  for (const name in rooms) {
    tiles[name] = roomTile(rooms[name].map)
  }

  for (let lift = 0; lift <= 8; lift++) {
    const bigger: Tiles = {}
    for (const name in rooms) {
      bigger[name] = bigTile(rooms[name].template, tiles)
    }
    tiles = bigger
    dbg(tiles)
  }

  return tiles["T"][3][1]
}

const part2 = (rawInput: string) => {
  const input = parseInput(rawInput)

  return
}

run({
  part1: {
    tests: [
      {
        input: `
        Room "T":

        92tt9
        2929t
        TTt2T
        ttt29
        99t9t

        ##.##
        ##..#
        ..#..
        #...#
        ##.##


        Room "t":

        t9tt9
        9t2tt
        t9t9t
        tt22t
        9tt29

        ##.##
        ##..#
        ..#..
        #..##
        ##.##


        Room "9":

        92229
        ttt9t
        t2ttt
        t9t29
        9tt9t

        ##.##
        ###.#
        ..#..
        #.###
        ##.##


        Room "2":

        92299
        222t2
        222t2
        9t222
        29229

        ##.##
        #..##
        ..#..
        ##..#
        ##.##
        `,
        expected: 19472200,
      },
    ],
    solution: part1,
  },
  part2: {
    tests: [
      // {
      //   input: ``,
      //   expected: "",
      // },
    ],
    solution: part2,
  },
  onlyTests: false,
})
