import { Cell, Puzzle, Tile } from './types';

type RawPuzzle = {
  id: string;
  name: string;
  targetGrid: string[][];
  maxTileSize: number;
};

const R = '#e74c3c';
const B = '#3498db';
const Y = '#f1c40f';
const G = '#2ecc71';
const P = '#9b59b6';
const O = '#e67e22';
const T = '#1abc9c';
const K = '#34495e';

const rawPuzzles: RawPuzzle[] = [
  {
    id: 'p1',
    name: 'Starter Blocks (5x5)',
    maxTileSize: 3,
    targetGrid: [
      [R, R, B, B, B],
      [R, Y, Y, B, G],
      [O, Y, P, G, G],
      [O, O, P, P, G],
      [T, T, K, K, K]
    ]
  },
  {
    id: 'p2',
    name: 'Ribbon Mix (6x6)',
    maxTileSize: 4,
    targetGrid: [
      [R, R, R, B, B, B],
      [R, Y, Y, B, G, G],
      [O, Y, P, P, G, T],
      [O, O, P, K, K, T],
      [Y, Y, Y, K, T, T],
      [B, B, G, G, O, O]
    ]
  },
  {
    id: 'p3',
    name: 'Cross Currents (7x7)',
    maxTileSize: 4,
    targetGrid: [
      [R, R, B, B, B, Y, Y],
      [R, G, G, B, Y, Y, O],
      [P, G, T, T, Y, O, O],
      [P, P, T, K, K, O, B],
      [G, P, T, K, R, B, B],
      [G, G, O, O, R, R, B],
      [Y, Y, Y, O, T, T, T]
    ]
  },
  {
    id: 'p4',
    name: 'Patchwork Grid (8x8)',
    maxTileSize: 5,
    targetGrid: [
      [R, R, B, B, Y, Y, G, G],
      [R, O, B, P, Y, T, G, K],
      [O, O, P, P, T, T, K, K],
      [O, R, R, P, G, T, K, B],
      [Y, R, Y, Y, G, G, B, B],
      [Y, O, O, Y, T, G, P, B],
      [K, K, O, T, T, P, P, B],
      [K, R, R, T, G, G, P, Y]
    ]
  },
  {
    id: 'p5',
    name: 'Grand Mosaic (8x8)',
    maxTileSize: 5,
    targetGrid: [
      [R, B, B, Y, Y, G, G, O],
      [R, R, B, P, Y, T, G, O],
      [K, R, P, P, T, T, O, O],
      [K, K, P, B, B, T, Y, Y],
      [G, K, R, B, G, G, Y, P],
      [G, O, R, R, T, G, P, P],
      [O, O, K, T, T, B, B, P],
      [Y, K, K, T, R, B, Y, Y]
    ]
  }
];

function key(cell: Cell): string {
  return `${cell.row},${cell.col}`;
}

function neighbors(cell: Cell): Cell[] {
  return [
    { row: cell.row - 1, col: cell.col },
    { row: cell.row + 1, col: cell.col },
    { row: cell.row, col: cell.col - 1 },
    { row: cell.row, col: cell.col + 1 }
  ];
}

function normalizeShape(cells: Cell[]): Cell[] {
  const minRow = Math.min(...cells.map((cell) => cell.row));
  const minCol = Math.min(...cells.map((cell) => cell.col));
  return cells
    .map((cell) => ({ row: cell.row - minRow, col: cell.col - minCol }))
    .sort((a, b) => (a.row - b.row) || (a.col - b.col));
}

function buildTiles(grid: string[][], maxTileSize: number, prefix: string): Tile[] {
  const rows = grid.length;
  const cols = grid[0].length;
  const used = new Set<string>();
  const tiles: Tile[] = [];
  let idCounter = 1;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const color = grid[row][col];
      if (!color || used.has(`${row},${col}`)) {
        continue;
      }

      const start: Cell = { row, col };
      const group: Cell[] = [start];
      used.add(key(start));

      let frontier: Cell[] = [start];
      while (frontier.length > 0 && group.length < maxTileSize) {
        const nextFrontier: Cell[] = [];
        for (const node of frontier) {
          for (const n of neighbors(node)) {
            if (n.row < 0 || n.col < 0 || n.row >= rows || n.col >= cols) {
              continue;
            }
            if (grid[n.row][n.col] !== color) {
              continue;
            }
            const nKey = key(n);
            if (used.has(nKey)) {
              continue;
            }
            used.add(nKey);
            group.push(n);
            nextFrontier.push(n);
            if (group.length >= maxTileSize) {
              break;
            }
          }
          if (group.length >= maxTileSize) {
            break;
          }
        }
        frontier = nextFrontier;
      }

      tiles.push({
        id: `${prefix}-t${idCounter}`,
        color,
        shape: normalizeShape(group),
        rotation: 0,
        flipped: false
      });
      idCounter += 1;
    }
  }

  return tiles;
}

export const puzzles: Puzzle[] = rawPuzzles.map((raw) => ({
  id: raw.id,
  name: raw.name,
  gridSize: { rows: raw.targetGrid.length, cols: raw.targetGrid[0].length },
  targetGrid: raw.targetGrid,
  tiles: buildTiles(raw.targetGrid, raw.maxTileSize, raw.id)
}));
