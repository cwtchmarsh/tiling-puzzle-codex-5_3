export interface Cell {
  row: number;
  col: number;
}

export interface Tile {
  id: string;
  color: string;
  shape: Cell[];
  rotation: 0 | 90 | 180 | 270;
  flipped: boolean;
}

export interface Puzzle {
  id: string;
  name: string;
  gridSize: { rows: number; cols: number };
  targetGrid: string[][];
  tiles: Tile[];
}

export interface GameState {
  puzzle: Puzzle;
  placedTiles: Map<string, Cell>;
  selectedTile: Tile | null;
  history: GameState[];
}

export interface GameSnapshot {
  placedTiles: Array<[string, Cell]>;
  tiles: Tile[];
  moveCount: number;
  elapsedSeconds: number;
}

export interface RuntimeGameState extends Omit<GameState, 'history'> {
  history: GameSnapshot[];
}

export interface PlacementCheck {
  valid: boolean;
  reason?: string;
  cells: Cell[];
}

export interface BoardLayout {
  x: number;
  y: number;
  cellSize: number;
  width: number;
  height: number;
}
