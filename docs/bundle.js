"use strict";
(() => {
  // src/puzzles.ts
  var R = "#e74c3c";
  var B = "#3498db";
  var Y = "#f1c40f";
  var G = "#2ecc71";
  var P = "#9b59b6";
  var O = "#e67e22";
  var T = "#1abc9c";
  var K = "#34495e";
  var rawPuzzles = [
    {
      id: "p1",
      name: "Starter Blocks (5x5)",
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
      id: "p2",
      name: "Ribbon Mix (6x6)",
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
      id: "p3",
      name: "Cross Currents (7x7)",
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
      id: "p4",
      name: "Patchwork Grid (8x8)",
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
      id: "p5",
      name: "Grand Mosaic (8x8)",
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
  function key(cell) {
    return `${cell.row},${cell.col}`;
  }
  function neighbors(cell) {
    return [
      { row: cell.row - 1, col: cell.col },
      { row: cell.row + 1, col: cell.col },
      { row: cell.row, col: cell.col - 1 },
      { row: cell.row, col: cell.col + 1 }
    ];
  }
  function normalizeShape(cells) {
    const minRow = Math.min(...cells.map((cell) => cell.row));
    const minCol = Math.min(...cells.map((cell) => cell.col));
    return cells.map((cell) => ({ row: cell.row - minRow, col: cell.col - minCol })).sort((a, b) => a.row - b.row || a.col - b.col);
  }
  function buildTiles(grid, maxTileSize, prefix) {
    const rows = grid.length;
    const cols = grid[0].length;
    const used = /* @__PURE__ */ new Set();
    const tiles = [];
    let idCounter = 1;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const color = grid[row][col];
        if (!color || used.has(`${row},${col}`)) {
          continue;
        }
        const start = { row, col };
        const group = [start];
        used.add(key(start));
        let frontier = [start];
        while (frontier.length > 0 && group.length < maxTileSize) {
          const nextFrontier = [];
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
  var puzzles = rawPuzzles.map((raw) => ({
    id: raw.id,
    name: raw.name,
    gridSize: { rows: raw.targetGrid.length, cols: raw.targetGrid[0].length },
    targetGrid: raw.targetGrid,
    tiles: buildTiles(raw.targetGrid, raw.maxTileSize, raw.id)
  }));

  // src/game.ts
  function cloneCell(cell) {
    return { row: cell.row, col: cell.col };
  }
  function cloneTile(tile) {
    return {
      id: tile.id,
      color: tile.color,
      shape: tile.shape.map(cloneCell),
      rotation: tile.rotation,
      flipped: tile.flipped
    };
  }
  function clonePuzzle(puzzle) {
    return {
      id: puzzle.id,
      name: puzzle.name,
      gridSize: { ...puzzle.gridSize },
      targetGrid: puzzle.targetGrid.map((row) => [...row]),
      tiles: puzzle.tiles.map(cloneTile)
    };
  }
  var MosaicGame = class {
    constructor() {
      this.moveCount = 0;
      this.elapsedSeconds = 0;
      this.puzzleIndex = 0;
      this.puzzles = puzzles.map(clonePuzzle);
      this.state = {
        puzzle: clonePuzzle(this.puzzles[0]),
        placedTiles: /* @__PURE__ */ new Map(),
        selectedTile: null,
        history: []
      };
    }
    loadPuzzle(index) {
      this.puzzleIndex = Math.max(0, Math.min(index, this.puzzles.length - 1));
      const nextPuzzle = clonePuzzle(this.puzzles[this.puzzleIndex]);
      this.state = {
        puzzle: nextPuzzle,
        placedTiles: /* @__PURE__ */ new Map(),
        selectedTile: null,
        history: []
      };
      this.moveCount = 0;
      this.elapsedSeconds = 0;
    }
    currentPuzzleIndex() {
      return this.puzzleIndex;
    }
    getTile(tileId) {
      return this.state.puzzle.tiles.find((tile) => tile.id === tileId);
    }
    isPlaced(tileId) {
      return this.state.placedTiles.has(tileId);
    }
    selectTile(tileId) {
      var _a;
      this.state.selectedTile = tileId ? (_a = this.getTile(tileId)) != null ? _a : null : null;
    }
    rotateSelected() {
      if (!this.state.selectedTile) {
        return;
      }
      if (this.state.placedTiles.has(this.state.selectedTile.id)) {
        return;
      }
      const values = [0, 90, 180, 270];
      const idx = values.indexOf(this.state.selectedTile.rotation);
      this.state.selectedTile.rotation = values[(idx + 1) % values.length];
    }
    flipSelected() {
      if (!this.state.selectedTile) {
        return;
      }
      if (this.state.placedTiles.has(this.state.selectedTile.id)) {
        return;
      }
      this.state.selectedTile.flipped = !this.state.selectedTile.flipped;
    }
    transformedShape(tile) {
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
    cellsForPlacement(tile, anchor) {
      return this.transformedShape(tile).map((part) => ({
        row: anchor.row + part.row,
        col: anchor.col + part.col
      }));
    }
    canPlaceTile(tileId, anchor, ignoreTileId) {
      const tile = this.getTile(tileId);
      if (!tile) {
        return { valid: false, reason: "Tile not found.", cells: [] };
      }
      const cells = this.cellsForPlacement(tile, anchor);
      const { rows, cols } = this.state.puzzle.gridSize;
      for (const cell of cells) {
        if (cell.row < 0 || cell.col < 0 || cell.row >= rows || cell.col >= cols) {
          return { valid: false, reason: "Out of bounds.", cells };
        }
        const targetColor = this.state.puzzle.targetGrid[cell.row][cell.col];
        if (!targetColor || targetColor !== tile.color) {
          return { valid: false, reason: "Color mismatch.", cells };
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
            return { valid: false, reason: "Collision.", cells };
          }
        }
      }
      return { valid: true, cells };
    }
    placeTile(tileId, anchor) {
      const check = this.canPlaceTile(tileId, anchor, tileId);
      if (!check.valid) {
        return false;
      }
      this.state.placedTiles.set(tileId, cloneCell(anchor));
      this.selectTile(tileId);
      return true;
    }
    removeTile(tileId) {
      this.state.placedTiles.delete(tileId);
    }
    isSolved() {
      var _a;
      const occupancy = /* @__PURE__ */ new Map();
      for (const [tileId, anchor] of this.state.placedTiles.entries()) {
        const tile = this.getTile(tileId);
        if (!tile) {
          return false;
        }
        for (const cell of this.cellsForPlacement(tile, anchor)) {
          const key2 = `${cell.row},${cell.col}`;
          if (occupancy.has(key2)) {
            return false;
          }
          occupancy.set(key2, tile.color);
        }
      }
      for (let row = 0; row < this.state.puzzle.gridSize.rows; row += 1) {
        for (let col = 0; col < this.state.puzzle.gridSize.cols; col += 1) {
          const target = this.state.puzzle.targetGrid[row][col];
          const placed = (_a = occupancy.get(`${row},${col}`)) != null ? _a : "";
          if (target !== placed) {
            return false;
          }
        }
      }
      return true;
    }
    createSnapshot() {
      return {
        placedTiles: Array.from(this.state.placedTiles.entries()).map(([id, cell]) => [id, cloneCell(cell)]),
        tiles: this.state.puzzle.tiles.map(cloneTile),
        moveCount: this.moveCount,
        elapsedSeconds: this.elapsedSeconds
      };
    }
    pushHistory(snapshot) {
      this.state.history.push(snapshot);
    }
    restoreSnapshot(snapshot) {
      this.state.placedTiles = new Map(snapshot.placedTiles.map(([id, cell]) => [id, cloneCell(cell)]));
      this.state.puzzle.tiles = snapshot.tiles.map(cloneTile);
      this.moveCount = snapshot.moveCount;
      this.elapsedSeconds = snapshot.elapsedSeconds;
      this.state.selectedTile = null;
    }
    undo() {
      const snapshot = this.state.history.pop();
      if (!snapshot) {
        return false;
      }
      this.restoreSnapshot(snapshot);
      return true;
    }
  };

  // src/renderer.ts
  var SYMBOLS = ["\u25CF", "\u25A0", "\u25B2", "\u25C6", "\u271A", "\u2726", "\u2B1F", "\u2B22"];
  var Renderer = class {
    constructor(canvas2) {
      this.boardLayout = { x: 0, y: 0, width: 0, height: 0, cellSize: 0 };
      this.hitCells = [];
      const ctx = canvas2.getContext("2d");
      if (!ctx) throw new Error("Canvas rendering is not supported.");
      this.canvas = canvas2;
      this.ctx = ctx;
      this.dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
      this.resize();
      window.addEventListener("resize", () => this.resize());
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    boardCellFromPoint(x, y) {
      const l = this.boardLayout;
      if (x < l.x || y < l.y || x >= l.x + l.width || y >= l.y + l.height) return null;
      return {
        row: Math.floor((y - l.y) / l.cellSize),
        col: Math.floor((x - l.x) / l.cellSize)
      };
    }
    pickTileAt(x, y) {
      for (let i = this.hitCells.length - 1; i >= 0; i -= 1) {
        const hit = this.hitCells[i];
        if (x >= hit.x && y >= hit.y && x <= hit.x + hit.size && y <= hit.y + hit.size) {
          return { tileId: hit.tileId, source: hit.source, offsetCell: { ...hit.shapeCell } };
        }
      }
      return null;
    }
    draw(game2, state) {
      const ctx = this.ctx;
      const width = this.canvas.width / this.dpr;
      const height = this.canvas.height / this.dpr;
      this.hitCells = [];
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, "#f7fbff");
      grad.addColorStop(1, "#eef7f2");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      const puzzle = game2.state.puzzle;
      const margin = 20;
      const cellSize = Math.max(20, Math.floor(Math.min(width * 0.56 / puzzle.gridSize.cols, height * 0.54 / puzzle.gridSize.rows)));
      this.boardLayout = { x: margin, y: margin + 18, cellSize, width: cellSize * puzzle.gridSize.cols, height: cellSize * puzzle.gridSize.rows };
      ctx.fillStyle = "#0f172a";
      ctx.font = '700 14px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.fillText("Board", this.boardLayout.x, this.boardLayout.y - 8);
      for (let row = 0; row < puzzle.gridSize.rows; row += 1) {
        for (let col = 0; col < puzzle.gridSize.cols; col += 1) {
          const color = puzzle.targetGrid[row][col];
          ctx.fillStyle = color ? `${color}44` : "#ffffff";
          ctx.fillRect(this.boardLayout.x + col * cellSize, this.boardLayout.y + row * cellSize, cellSize, cellSize);
          ctx.strokeStyle = "#cbd5e1";
          ctx.strokeRect(this.boardLayout.x + col * cellSize, this.boardLayout.y + row * cellSize, cellSize, cellSize);
        }
      }
      for (const [tileId, anchor] of game2.state.placedTiles.entries()) {
        const tile = game2.getTile(tileId);
        if (!tile) continue;
        this.drawTileCells(tileId, "board", game2.transformedShape(tile), this.boardLayout.x + anchor.col * cellSize, this.boardLayout.y + anchor.row * cellSize, cellSize, tile.color, state.colorBlindMode);
      }
      if (state.hoverPreview) {
        const tile = game2.getTile(state.hoverPreview.tileId);
        if (tile) {
          for (const cell of state.hoverPreview.cells) {
            const x = this.boardLayout.x + cell.col * cellSize;
            const y = this.boardLayout.y + cell.row * cellSize;
            ctx.fillStyle = `${tile.color}88`;
            ctx.fillRect(x, y, cellSize, cellSize);
            ctx.strokeStyle = state.hoverPreview.valid ? "#15803d" : "#dc2626";
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, y + 1, cellSize - 2, cellSize - 2);
          }
        }
      }
      if (state.draggingTileId && state.dragPointer && state.dragOffsetCell && !state.hoverPreview) {
        const tile = game2.getTile(state.draggingTileId);
        if (tile) {
          const s = Math.max(14, Math.floor(cellSize * 0.72));
          const shape = game2.transformedShape(tile);
          const baseX = state.dragPointer.x - (state.dragOffsetCell.col + 0.5) * s;
          const baseY = state.dragPointer.y - (state.dragOffsetCell.row + 0.5) * s;
          for (const c of shape) {
            const x = baseX + c.col * s;
            const y = baseY + c.row * s;
            ctx.fillStyle = `${tile.color}99`;
            ctx.fillRect(x, y, s, s);
            ctx.strokeStyle = "#334155";
            ctx.strokeRect(x, y, s, s);
          }
        }
      }
      const panelX = this.boardLayout.x + this.boardLayout.width + margin;
      const panelY = this.boardLayout.y;
      const maxW = width - this.boardLayout.x - this.boardLayout.width - margin * 2;
      const refCell = Math.max(10, Math.min(24, Math.floor(Math.min(maxW / puzzle.gridSize.cols, this.boardLayout.height / puzzle.gridSize.rows))));
      ctx.fillStyle = "#ffffffd9";
      ctx.strokeStyle = "#cbd5e1";
      ctx.fillRect(panelX - 10, panelY - 20, refCell * puzzle.gridSize.cols + 20, refCell * puzzle.gridSize.rows + 28);
      ctx.strokeRect(panelX - 10, panelY - 20, refCell * puzzle.gridSize.cols + 20, refCell * puzzle.gridSize.rows + 28);
      ctx.fillStyle = "#0f172a";
      ctx.fillText("Target Mosaic", panelX, panelY - 6);
      for (let row = 0; row < puzzle.gridSize.rows; row += 1) {
        for (let col = 0; col < puzzle.gridSize.cols; col += 1) {
          const color = puzzle.targetGrid[row][col];
          const x = panelX + col * refCell;
          const y = panelY + row * refCell;
          ctx.fillStyle = color || "#ffffff";
          ctx.fillRect(x, y, refCell, refCell);
          ctx.strokeStyle = "#cbd5e1";
          ctx.strokeRect(x, y, refCell, refCell);
          if (state.colorBlindMode && color) this.drawPattern(color, x, y, refCell);
        }
      }
      const trayY = this.boardLayout.y + this.boardLayout.height + 44;
      const trayH = Math.max(120, height - trayY - 20);
      const trayX = 20;
      const trayW = width - 40;
      const tileCell = Math.max(14, Math.floor(cellSize * 0.62));
      ctx.fillStyle = "#ffffffde";
      ctx.strokeStyle = "#cbd5e1";
      ctx.fillRect(trayX, trayY, trayW, trayH);
      ctx.strokeRect(trayX, trayY, trayW, trayH);
      ctx.fillStyle = "#0f172a";
      ctx.fillText("Tile Tray", trayX + 10, trayY + 18);
      let cursorX = trayX + 12;
      let cursorY = trayY + 28;
      for (const tile of game2.state.puzzle.tiles) {
        if (game2.isPlaced(tile.id) || tile.id === state.draggingTileId) continue;
        const shape = game2.transformedShape(tile);
        const maxRow = Math.max(...shape.map((c) => c.row));
        const maxCol = Math.max(...shape.map((c) => c.col));
        const tileW = (maxCol + 1) * tileCell + 10;
        const tileH = (maxRow + 1) * tileCell + 10;
        if (cursorX + tileW > trayX + trayW - 10) {
          cursorX = trayX + 12;
          cursorY += tileCell * 5 + 14;
        }
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = "#e2e8f0";
        ctx.fillRect(cursorX, cursorY, tileW, tileH);
        ctx.strokeRect(cursorX, cursorY, tileW, tileH);
        this.drawTileCells(tile.id, "tray", shape, cursorX + 5, cursorY + 5, tileCell, tile.color, state.colorBlindMode);
        cursorX += tileW + 14;
      }
    }
    drawTileCells(tileId, source, shape, baseX, baseY, size, color, colorBlindMode) {
      for (const cell of shape) {
        const x = baseX + cell.col * size;
        const y = baseY + cell.row * size;
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x, y, size, size);
        this.ctx.strokeStyle = "#0f172a";
        this.ctx.strokeRect(x, y, size, size);
        if (colorBlindMode) this.drawPattern(color, x, y, size);
        this.hitCells.push({ tileId, source, shapeCell: { ...cell }, x, y, size });
      }
    }
    drawPattern(color, x, y, size) {
      const idx = Math.abs(this.hash(color)) % SYMBOLS.length;
      this.ctx.fillStyle = "#0f172acc";
      this.ctx.font = `${Math.max(9, Math.floor(size * 0.5))}px "Trebuchet MS", sans-serif`;
      this.ctx.fillText(SYMBOLS[idx], x + size * 0.22, y + size * 0.7);
    }
    hash(input) {
      let value = 0;
      for (let i = 0; i < input.length; i += 1) {
        value = (value << 5) - value + input.charCodeAt(i);
        value |= 0;
      }
      return value;
    }
  };

  // src/main.ts
  var canvas = document.getElementById("game-canvas");
  var puzzleSelect = document.getElementById("puzzle-select");
  var checkBtn = document.getElementById("check-btn");
  var undoBtn = document.getElementById("undo-btn");
  var resetBtn = document.getElementById("reset-btn");
  var rotateBtn = document.getElementById("rotate-btn");
  var flipBtn = document.getElementById("flip-btn");
  var colorBlindToggle = document.getElementById("colorblind-toggle");
  var statusText = document.getElementById("status-text");
  var timerText = document.getElementById("timer-text");
  var movesText = document.getElementById("moves-text");
  var winBanner = document.getElementById("win-banner");
  var nextBtn = document.getElementById("next-btn");
  var game = new MosaicGame();
  var renderer = new Renderer(canvas);
  var dragContext = null;
  var hoverPreview = null;
  var puzzleWon = false;
  function formatTime(seconds) {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${min.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  }
  function setStatus(message) {
    statusText.textContent = message;
  }
  function refreshHUD() {
    movesText.textContent = `Moves: ${game.moveCount}`;
    timerText.textContent = `Time: ${formatTime(game.elapsedSeconds)}`;
  }
  function initPuzzleSelect() {
    puzzleSelect.innerHTML = "";
    for (let i = 0; i < game.puzzles.length; i += 1) {
      const option = document.createElement("option");
      option.value = String(i);
      option.textContent = game.puzzles[i].name;
      puzzleSelect.append(option);
    }
    puzzleSelect.value = String(game.currentPuzzleIndex());
  }
  function loadPuzzle(index) {
    game.loadPuzzle(index);
    puzzleSelect.value = String(game.currentPuzzleIndex());
    dragContext = null;
    hoverPreview = null;
    puzzleWon = false;
    hideWin();
    setStatus("Drag tiles from the tray. Use Rotate (R) and Flip (F) before placing.");
    refreshHUD();
    persistProgress();
  }
  function handleWin() {
    if (puzzleWon) return;
    puzzleWon = true;
    winBanner.classList.remove("hidden");
    setStatus(`Solved ${game.state.puzzle.name}!`);
    persistProgress();
  }
  function hideWin() {
    winBanner.classList.add("hidden");
  }
  function boardAnchorFromPointer(pointer, offsetCell) {
    const boardCell = renderer.boardCellFromPoint(pointer.x, pointer.y);
    if (!boardCell) return null;
    return { row: boardCell.row - offsetCell.row, col: boardCell.col - offsetCell.col };
  }
  function updateHover() {
    hoverPreview = null;
    if (!dragContext) return;
    const anchor = boardAnchorFromPointer(dragContext.pointer, dragContext.offsetCell);
    if (!anchor) return;
    const check = game.canPlaceTile(dragContext.tileId, anchor, dragContext.tileId);
    hoverPreview = { tileId: dragContext.tileId, anchor, valid: check.valid, cells: check.cells };
  }
  function persistProgress() {
    localStorage.setItem("mosaic-progress-v1", JSON.stringify({
      puzzleIndex: game.currentPuzzleIndex(),
      moveCount: game.moveCount,
      elapsedSeconds: game.elapsedSeconds,
      puzzleWon
    }));
  }
  function loadProgress() {
    var _a, _b, _c;
    const raw = localStorage.getItem("mosaic-progress-v1");
    if (!raw) {
      loadPuzzle(0);
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      loadPuzzle((_a = parsed.puzzleIndex) != null ? _a : 0);
      game.moveCount = (_b = parsed.moveCount) != null ? _b : 0;
      game.elapsedSeconds = (_c = parsed.elapsedSeconds) != null ? _c : 0;
      puzzleWon = Boolean(parsed.puzzleWon);
      if (puzzleWon) winBanner.classList.remove("hidden");
      refreshHUD();
    } catch (e) {
      loadPuzzle(0);
    }
  }
  function performCheck() {
    if (game.isSolved()) handleWin();
    else setStatus("Not solved yet. Keep matching the board to the target mosaic.");
  }
  canvas.addEventListener("mousedown", (event) => {
    if (puzzleWon) return;
    const rect = canvas.getBoundingClientRect();
    const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const picked = renderer.pickTileAt(point.x, point.y);
    if (!picked) {
      game.selectTile(null);
      return;
    }
    game.selectTile(picked.tileId);
    const snapshot = game.createSnapshot();
    if (picked.source === "board") game.removeTile(picked.tileId);
    dragContext = {
      tileId: picked.tileId,
      offsetCell: picked.offsetCell,
      pointer: point,
      originalSnapshot: snapshot
    };
    updateHover();
  });
  canvas.addEventListener("mousemove", (event) => {
    if (!dragContext) return;
    const rect = canvas.getBoundingClientRect();
    dragContext.pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    updateHover();
  });
  function finishDrag() {
    if (!dragContext) return;
    const context = dragContext;
    const placed = (hoverPreview == null ? void 0 : hoverPreview.valid) && game.placeTile(context.tileId, hoverPreview.anchor);
    if (placed) {
      game.pushHistory(context.originalSnapshot);
      game.moveCount += 1;
      setStatus(`Placed tile ${context.tileId}.`);
      if (game.isSolved()) handleWin();
    } else {
      game.restoreSnapshot(context.originalSnapshot);
      setStatus("Invalid placement. Try a different spot.");
    }
    dragContext = null;
    hoverPreview = null;
    refreshHUD();
    persistProgress();
  }
  canvas.addEventListener("mouseup", finishDrag);
  canvas.addEventListener("mouseleave", () => {
    if (dragContext) finishDrag();
  });
  checkBtn.addEventListener("click", performCheck);
  undoBtn.addEventListener("click", () => {
    if (game.undo()) {
      puzzleWon = false;
      hideWin();
      setStatus("Undid last move.");
      refreshHUD();
      persistProgress();
    }
  });
  resetBtn.addEventListener("click", () => loadPuzzle(game.currentPuzzleIndex()));
  rotateBtn.addEventListener("click", () => game.rotateSelected());
  flipBtn.addEventListener("click", () => game.flipSelected());
  colorBlindToggle.addEventListener("change", () => {
    setStatus(colorBlindToggle.checked ? "Color-blind symbols enabled." : "Color-only mode enabled.");
  });
  puzzleSelect.addEventListener("change", () => loadPuzzle(Number(puzzleSelect.value)));
  nextBtn.addEventListener("click", () => {
    const next = game.currentPuzzleIndex() + 1;
    if (next < game.puzzles.length) loadPuzzle(next);
    else {
      hideWin();
      setStatus("All built-in puzzles solved. Replay any puzzle from the selector.");
    }
  });
  window.addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() === "r") game.rotateSelected();
    if (event.key.toLowerCase() === "f") game.flipSelected();
  });
  setInterval(() => {
    if (!puzzleWon) {
      game.elapsedSeconds += 1;
      refreshHUD();
    }
  }, 1e3);
  function loop() {
    var _a, _b, _c;
    renderer.draw(game, {
      draggingTileId: (_a = dragContext == null ? void 0 : dragContext.tileId) != null ? _a : null,
      dragPointer: (_b = dragContext == null ? void 0 : dragContext.pointer) != null ? _b : null,
      dragOffsetCell: (_c = dragContext == null ? void 0 : dragContext.offsetCell) != null ? _c : null,
      hoverPreview,
      colorBlindMode: colorBlindToggle.checked
    });
    requestAnimationFrame(loop);
  }
  initPuzzleSelect();
  loadProgress();
  refreshHUD();
  loop();
})();
