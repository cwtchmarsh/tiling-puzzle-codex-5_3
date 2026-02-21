import { MosaicGame } from './game';
import { BoardLayout, Cell } from './types';

export interface HoverPreview {
  tileId: string;
  anchor: Cell;
  valid: boolean;
  cells: Cell[];
}

export interface RenderState {
  draggingTileId: string | null;
  dragPointer: { x: number; y: number } | null;
  dragOffsetCell: Cell | null;
  hoverPreview: HoverPreview | null;
  colorBlindMode: boolean;
}

interface HitCell {
  tileId: string;
  source: 'tray' | 'board';
  shapeCell: Cell;
  x: number;
  y: number;
  size: number;
}

const SYMBOLS = ['●', '■', '▲', '◆', '✚', '✦', '⬟', '⬢'];

export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly dpr: number;
  private boardLayout: BoardLayout = { x: 0, y: 0, width: 0, height: 0, cellSize: 0 };
  private hitCells: HitCell[] = [];

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas rendering is not supported.');
    this.canvas = canvas;
    this.ctx = ctx;
    this.dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public boardCellFromPoint(x: number, y: number): Cell | null {
    const l = this.boardLayout;
    if (x < l.x || y < l.y || x >= l.x + l.width || y >= l.y + l.height) return null;
    return {
      row: Math.floor((y - l.y) / l.cellSize),
      col: Math.floor((x - l.x) / l.cellSize)
    };
  }

  public pickTileAt(x: number, y: number): { tileId: string; source: 'tray' | 'board'; offsetCell: Cell } | null {
    for (let i = this.hitCells.length - 1; i >= 0; i -= 1) {
      const hit = this.hitCells[i];
      if (x >= hit.x && y >= hit.y && x <= hit.x + hit.size && y <= hit.y + hit.size) {
        return { tileId: hit.tileId, source: hit.source, offsetCell: { ...hit.shapeCell } };
      }
    }
    return null;
  }

  public draw(game: MosaicGame, state: RenderState): void {
    const ctx = this.ctx;
    const width = this.canvas.width / this.dpr;
    const height = this.canvas.height / this.dpr;
    this.hitCells = [];

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#f7fbff');
    grad.addColorStop(1, '#eef7f2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const puzzle = game.state.puzzle;
    const margin = 20;
    const cellSize = Math.max(20, Math.floor(Math.min((width * 0.56) / puzzle.gridSize.cols, (height * 0.54) / puzzle.gridSize.rows)));
    this.boardLayout = { x: margin, y: margin + 18, cellSize, width: cellSize * puzzle.gridSize.cols, height: cellSize * puzzle.gridSize.rows };

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 14px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText('Board', this.boardLayout.x, this.boardLayout.y - 8);

    for (let row = 0; row < puzzle.gridSize.rows; row += 1) {
      for (let col = 0; col < puzzle.gridSize.cols; col += 1) {
        const color = puzzle.targetGrid[row][col];
        ctx.fillStyle = color ? `${color}44` : '#ffffff';
        ctx.fillRect(this.boardLayout.x + col * cellSize, this.boardLayout.y + row * cellSize, cellSize, cellSize);
        ctx.strokeStyle = '#cbd5e1';
        ctx.strokeRect(this.boardLayout.x + col * cellSize, this.boardLayout.y + row * cellSize, cellSize, cellSize);
      }
    }

    for (const [tileId, anchor] of game.state.placedTiles.entries()) {
      const tile = game.getTile(tileId);
      if (!tile) continue;
      this.drawTileCells(tileId, 'board', game.transformedShape(tile), this.boardLayout.x + anchor.col * cellSize, this.boardLayout.y + anchor.row * cellSize, cellSize, tile.color, state.colorBlindMode);
    }

    if (state.hoverPreview) {
      const tile = game.getTile(state.hoverPreview.tileId);
      if (tile) {
        for (const cell of state.hoverPreview.cells) {
          const x = this.boardLayout.x + cell.col * cellSize;
          const y = this.boardLayout.y + cell.row * cellSize;
          ctx.fillStyle = `${tile.color}88`;
          ctx.fillRect(x, y, cellSize, cellSize);
          ctx.strokeStyle = state.hoverPreview.valid ? '#15803d' : '#dc2626';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, cellSize - 2, cellSize - 2);
        }
      }
    }

    if (state.draggingTileId && state.dragPointer && state.dragOffsetCell && !state.hoverPreview) {
      const tile = game.getTile(state.draggingTileId);
      if (tile) {
        const s = Math.max(14, Math.floor(cellSize * 0.72));
        const shape = game.transformedShape(tile);
        const baseX = state.dragPointer.x - (state.dragOffsetCell.col + 0.5) * s;
        const baseY = state.dragPointer.y - (state.dragOffsetCell.row + 0.5) * s;
        for (const c of shape) {
          const x = baseX + c.col * s;
          const y = baseY + c.row * s;
          ctx.fillStyle = `${tile.color}99`;
          ctx.fillRect(x, y, s, s);
          ctx.strokeStyle = '#334155';
          ctx.strokeRect(x, y, s, s);
        }
      }
    }

    const panelX = this.boardLayout.x + this.boardLayout.width + margin;
    const panelY = this.boardLayout.y;
    const maxW = width - this.boardLayout.x - this.boardLayout.width - margin * 2;
    const refCell = Math.max(10, Math.min(24, Math.floor(Math.min(maxW / puzzle.gridSize.cols, this.boardLayout.height / puzzle.gridSize.rows))));

    ctx.fillStyle = '#ffffffd9';
    ctx.strokeStyle = '#cbd5e1';
    ctx.fillRect(panelX - 10, panelY - 20, refCell * puzzle.gridSize.cols + 20, refCell * puzzle.gridSize.rows + 28);
    ctx.strokeRect(panelX - 10, panelY - 20, refCell * puzzle.gridSize.cols + 20, refCell * puzzle.gridSize.rows + 28);
    ctx.fillStyle = '#0f172a';
    ctx.fillText('Target Mosaic', panelX, panelY - 6);

    for (let row = 0; row < puzzle.gridSize.rows; row += 1) {
      for (let col = 0; col < puzzle.gridSize.cols; col += 1) {
        const color = puzzle.targetGrid[row][col];
        const x = panelX + col * refCell;
        const y = panelY + row * refCell;
        ctx.fillStyle = color || '#ffffff';
        ctx.fillRect(x, y, refCell, refCell);
        ctx.strokeStyle = '#cbd5e1';
        ctx.strokeRect(x, y, refCell, refCell);
        if (state.colorBlindMode && color) this.drawPattern(color, x, y, refCell);
      }
    }

    const trayY = this.boardLayout.y + this.boardLayout.height + 44;
    const trayH = Math.max(120, height - trayY - 20);
    const trayX = 20;
    const trayW = width - 40;
    const tileCell = Math.max(14, Math.floor(cellSize * 0.62));

    ctx.fillStyle = '#ffffffde';
    ctx.strokeStyle = '#cbd5e1';
    ctx.fillRect(trayX, trayY, trayW, trayH);
    ctx.strokeRect(trayX, trayY, trayW, trayH);
    ctx.fillStyle = '#0f172a';
    ctx.fillText('Tile Tray', trayX + 10, trayY + 18);

    let cursorX = trayX + 12;
    let cursorY = trayY + 28;

    for (const tile of game.state.puzzle.tiles) {
      if (game.isPlaced(tile.id) || tile.id === state.draggingTileId) continue;
      const shape = game.transformedShape(tile);
      const maxRow = Math.max(...shape.map((c) => c.row));
      const maxCol = Math.max(...shape.map((c) => c.col));
      const tileW = (maxCol + 1) * tileCell + 10;
      const tileH = (maxRow + 1) * tileCell + 10;

      if (cursorX + tileW > trayX + trayW - 10) {
        cursorX = trayX + 12;
        cursorY += tileCell * 5 + 14;
      }

      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#e2e8f0';
      ctx.fillRect(cursorX, cursorY, tileW, tileH);
      ctx.strokeRect(cursorX, cursorY, tileW, tileH);

      this.drawTileCells(tile.id, 'tray', shape, cursorX + 5, cursorY + 5, tileCell, tile.color, state.colorBlindMode);
      cursorX += tileW + 14;
    }
  }

  private drawTileCells(tileId: string, source: 'tray' | 'board', shape: Cell[], baseX: number, baseY: number, size: number, color: string, colorBlindMode: boolean): void {
    for (const cell of shape) {
      const x = baseX + cell.col * size;
      const y = baseY + cell.row * size;
      this.ctx.fillStyle = color;
      this.ctx.fillRect(x, y, size, size);
      this.ctx.strokeStyle = '#0f172a';
      this.ctx.strokeRect(x, y, size, size);
      if (colorBlindMode) this.drawPattern(color, x, y, size);
      this.hitCells.push({ tileId, source, shapeCell: { ...cell }, x, y, size });
    }
  }

  private drawPattern(color: string, x: number, y: number, size: number): void {
    const idx = Math.abs(this.hash(color)) % SYMBOLS.length;
    this.ctx.fillStyle = '#0f172acc';
    this.ctx.font = `${Math.max(9, Math.floor(size * 0.5))}px "Trebuchet MS", sans-serif`;
    this.ctx.fillText(SYMBOLS[idx], x + size * 0.22, y + size * 0.7);
  }

  private hash(input: string): number {
    let value = 0;
    for (let i = 0; i < input.length; i += 1) {
      value = ((value << 5) - value) + input.charCodeAt(i);
      value |= 0;
    }
    return value;
  }
}
