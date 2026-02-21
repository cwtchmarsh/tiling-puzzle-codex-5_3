import { puzzles } from './puzzles';
import { Cell, GameSnapshot, PlacementCheck, Puzzle, RuntimeGameState, Tile } from './types';

function cloneCell(cell: Cell): Cell {
  return { row: cell.row, col: cell.col };
}

function cloneTile(tile: Tile): Tile {
  return {
    id: tile.id,
    color: tile.color,
    shape: tile.shape.map(cloneCell),
    rotation: tile.rotation,
    flipped: tile.flipped
  };
}

function clonePuzzle(puzzle: Puzzle): Puzzle {
  return {
    id: puzzle.id,
    name: puzzle.name,
    gridSize: { ...puzzle.gridSize },
    targetGrid: puzzle.targetGrid.map((row) => [...row]),
    tiles: puzzle.tiles.map(cloneTile)
  };
}

export class MosaicGame {
  public readonly puzzles: Puzzle[];
  public state: RuntimeGameState;
  public moveCount = 0;
  public elapsedSeconds = 0;
  private puzzleIndex = 0;

  constructor() {
    this.puzzles = puzzles.map(clonePuzzle);
    this.state = {
      puzzle: clonePuzzle(this.puzzles[0]),
      placedTiles: new Map<string, Cell>(),
      selectedTile: null,
      history: []
    };
  }

  public loadPuzzle(index: number): void {
    this.puzzleIndex = Math.max(0, Math.min(index, this.puzzles.length - 1));
    const nextPuzzle = clonePuzzle(this.puzzles[this.puzzleIndex]);
    this.state = {
      puzzle: nextPuzzle,
      placedTiles: new Map<string, Cell>(),
      selectedTile: null,
      history: []
    };
    this.moveCount = 0;
    this.elapsedSeconds = 0;
  }

  public currentPuzzleIndex(): number {
    return this.puzzleIndex;
  }

  public getTile(tileId: string): Tile | undefined {
    return this.state.puzzle.tiles.find((tile) => tile.id === tileId);
  }

  public isPlaced(tileId: string): boolean {
    return this.state.placedTiles.has(tileId);
  }

  public selectTile(tileId: string | null): void {
    this.state.selectedTile = tileId ? this.getTile(tileId) ?? null : null;
  }

  public rotateSelected(): void {
    if (!this.state.selectedTile) {
      return;
    }
    if (this.state.placedTiles.has(this.state.selectedTile.id)) {
      return;
    }
    const values: Array<0 | 90 | 180 | 270> = [0, 90, 180, 270];
    const idx = values.indexOf(this.state.selectedTile.rotation);
    this.state.selectedTile.rotation = values[(idx + 1) % values.length];
  }

  public flipSelected(): void {
    if (!this.state.selectedTile) {
      return;
    }
    if (this.state.placedTiles.has(this.state.selectedTile.id)) {
      return;
    }
    this.state.selectedTile.flipped = !this.state.selectedTile.flipped;
  }

  public transformedShape(tile: Tile): Cell[] {
    const transformed = tile.shape.map((cell) => {
      let row = cell.row;
      let col = cell.col;

      if (tile.flipped) {
        col = -col;
      }

      switch (tile.rotation) {
        case 90:
          return { row: col, col: -row };
        case 180:
          return { row: -row, col: -col };
        case 270:
          return { row: -col, col: row };
        default:
          return { row, col };
      }
    });

    const minRow = Math.min(...transformed.map((cell) => cell.row));
    const minCol = Math.min(...transformed.map((cell) => cell.col));
    return transformed.map((cell) => ({ row: cell.row - minRow, col: cell.col - minCol }));
  }

  public cellsForPlacement(tile: Tile, anchor: Cell): Cell[] {
    return this.transformedShape(tile).map((part) => ({
      row: anchor.row + part.row,
      col: anchor.col + part.col
    }));
  }

  public canPlaceTile(tileId: string, anchor: Cell, ignoreTileId?: string): PlacementCheck {
    const tile = this.getTile(tileId);
    if (!tile) {
      return { valid: false, reason: 'Tile not found.', cells: [] };
    }

    const cells = this.cellsForPlacement(tile, anchor);
    const { rows, cols } = this.state.puzzle.gridSize;

    for (const cell of cells) {
      if (cell.row < 0 || cell.col < 0 || cell.row >= rows || cell.col >= cols) {
        return { valid: false, reason: 'Out of bounds.', cells };
      }
      const targetColor = this.state.puzzle.targetGrid[cell.row][cell.col];
      if (!targetColor || targetColor !== tile.color) {
        return { valid: false, reason: 'Color mismatch.', cells };
      }
    }

    for (const [placedId, placedAnchor] of this.state.placedTiles.entries()) {
      if (placedId === ignoreTileId) {
        continue;
      }
      const placedTile = this.getTile(placedId);
      if (!placedTile) {
        continue;
      }
      const occupied = this.cellsForPlacement(placedTile, placedAnchor);
      for (const occupiedCell of occupied) {
        if (cells.some((cell) => cell.row === occupiedCell.row && cell.col === occupiedCell.col)) {
          return { valid: false, reason: 'Collision.', cells };
        }
      }
    }

    return { valid: true, cells };
  }

  public placeTile(tileId: string, anchor: Cell): boolean {
    const check = this.canPlaceTile(tileId, anchor, tileId);
    if (!check.valid) {
      return false;
    }
    this.state.placedTiles.set(tileId, cloneCell(anchor));
    this.selectTile(tileId);
    return true;
  }

  public removeTile(tileId: string): void {
    this.state.placedTiles.delete(tileId);
  }

  public isSolved(): boolean {
    const occupancy = new Map<string, string>();

    for (const [tileId, anchor] of this.state.placedTiles.entries()) {
      const tile = this.getTile(tileId);
      if (!tile) {
        return false;
      }
      for (const cell of this.cellsForPlacement(tile, anchor)) {
        const key = `${cell.row},${cell.col}`;
        if (occupancy.has(key)) {
          return false;
        }
        occupancy.set(key, tile.color);
      }
    }

    for (let row = 0; row < this.state.puzzle.gridSize.rows; row += 1) {
      for (let col = 0; col < this.state.puzzle.gridSize.cols; col += 1) {
        const target = this.state.puzzle.targetGrid[row][col];
        const placed = occupancy.get(`${row},${col}`) ?? '';
        if (target !== placed) {
          return false;
        }
      }
    }
    return true;
  }

  public createSnapshot(): GameSnapshot {
    return {
      placedTiles: Array.from(this.state.placedTiles.entries()).map(([id, cell]) => [id, cloneCell(cell)]),
      tiles: this.state.puzzle.tiles.map(cloneTile),
      moveCount: this.moveCount,
      elapsedSeconds: this.elapsedSeconds
    };
  }

  public pushHistory(snapshot: GameSnapshot): void {
    this.state.history.push(snapshot);
  }

  public restoreSnapshot(snapshot: GameSnapshot): void {
    this.state.placedTiles = new Map(snapshot.placedTiles.map(([id, cell]) => [id, cloneCell(cell)]));
    this.state.puzzle.tiles = snapshot.tiles.map(cloneTile);
    this.moveCount = snapshot.moveCount;
    this.elapsedSeconds = snapshot.elapsedSeconds;
    this.state.selectedTile = null;
  }

  public undo(): boolean {
    const snapshot = this.state.history.pop();
    if (!snapshot) {
      return false;
    }
    this.restoreSnapshot(snapshot);
    return true;
  }
}
