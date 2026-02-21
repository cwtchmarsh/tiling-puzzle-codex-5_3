import { MosaicGame } from './game';
import { HoverPreview, Renderer } from './renderer';
import { Cell } from './types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const puzzleSelect = document.getElementById('puzzle-select') as HTMLSelectElement;
const checkBtn = document.getElementById('check-btn') as HTMLButtonElement;
const undoBtn = document.getElementById('undo-btn') as HTMLButtonElement;
const resetBtn = document.getElementById('reset-btn') as HTMLButtonElement;
const rotateBtn = document.getElementById('rotate-btn') as HTMLButtonElement;
const flipBtn = document.getElementById('flip-btn') as HTMLButtonElement;
const colorBlindToggle = document.getElementById('colorblind-toggle') as HTMLInputElement;
const statusText = document.getElementById('status-text') as HTMLDivElement;
const timerText = document.getElementById('timer-text') as HTMLDivElement;
const movesText = document.getElementById('moves-text') as HTMLDivElement;
const winBanner = document.getElementById('win-banner') as HTMLDivElement;
const nextBtn = document.getElementById('next-btn') as HTMLButtonElement;

const game = new MosaicGame();
const renderer = new Renderer(canvas);

interface DragContext {
  tileId: string;
  offsetCell: Cell;
  pointer: { x: number; y: number };
  originalSnapshot: ReturnType<MosaicGame['createSnapshot']>;
}

let dragContext: DragContext | null = null;
let hoverPreview: HoverPreview | null = null;
let puzzleWon = false;

function formatTime(seconds: number): string {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
}

function setStatus(message: string): void {
  statusText.textContent = message;
}

function refreshHUD(): void {
  movesText.textContent = `Moves: ${game.moveCount}`;
  timerText.textContent = `Time: ${formatTime(game.elapsedSeconds)}`;
}

function initPuzzleSelect(): void {
  puzzleSelect.innerHTML = '';
  for (let i = 0; i < game.puzzles.length; i += 1) {
    const option = document.createElement('option');
    option.value = String(i);
    option.textContent = game.puzzles[i].name;
    puzzleSelect.append(option);
  }
  puzzleSelect.value = String(game.currentPuzzleIndex());
}

function loadPuzzle(index: number): void {
  game.loadPuzzle(index);
  puzzleSelect.value = String(game.currentPuzzleIndex());
  dragContext = null;
  hoverPreview = null;
  puzzleWon = false;
  hideWin();
  setStatus('Drag tiles from the tray. Use Rotate (R) and Flip (F) before placing.');
  refreshHUD();
  persistProgress();
}

function handleWin(): void {
  if (puzzleWon) return;
  puzzleWon = true;
  winBanner.classList.remove('hidden');
  setStatus(`Solved ${game.state.puzzle.name}!`);
  persistProgress();
}

function hideWin(): void {
  winBanner.classList.add('hidden');
}

function boardAnchorFromPointer(pointer: { x: number; y: number }, offsetCell: Cell): Cell | null {
  const boardCell = renderer.boardCellFromPoint(pointer.x, pointer.y);
  if (!boardCell) return null;
  return { row: boardCell.row - offsetCell.row, col: boardCell.col - offsetCell.col };
}

function updateHover(): void {
  hoverPreview = null;
  if (!dragContext) return;
  const anchor = boardAnchorFromPointer(dragContext.pointer, dragContext.offsetCell);
  if (!anchor) return;
  const check = game.canPlaceTile(dragContext.tileId, anchor, dragContext.tileId);
  hoverPreview = { tileId: dragContext.tileId, anchor, valid: check.valid, cells: check.cells };
}

function persistProgress(): void {
  localStorage.setItem('mosaic-progress-v1', JSON.stringify({
    puzzleIndex: game.currentPuzzleIndex(),
    moveCount: game.moveCount,
    elapsedSeconds: game.elapsedSeconds,
    puzzleWon
  }));
}

function loadProgress(): void {
  const raw = localStorage.getItem('mosaic-progress-v1');
  if (!raw) {
    loadPuzzle(0);
    return;
  }
  try {
    const parsed = JSON.parse(raw) as { puzzleIndex?: number; moveCount?: number; elapsedSeconds?: number; puzzleWon?: boolean };
    loadPuzzle(parsed.puzzleIndex ?? 0);
    game.moveCount = parsed.moveCount ?? 0;
    game.elapsedSeconds = parsed.elapsedSeconds ?? 0;
    puzzleWon = Boolean(parsed.puzzleWon);
    if (puzzleWon) winBanner.classList.remove('hidden');
    refreshHUD();
  } catch {
    loadPuzzle(0);
  }
}

function performCheck(): void {
  if (game.isSolved()) handleWin();
  else setStatus('Not solved yet. Keep matching the board to the target mosaic.');
}

canvas.addEventListener('mousedown', (event) => {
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
  if (picked.source === 'board') game.removeTile(picked.tileId);

  dragContext = {
    tileId: picked.tileId,
    offsetCell: picked.offsetCell,
    pointer: point,
    originalSnapshot: snapshot
  };

  updateHover();
});

canvas.addEventListener('mousemove', (event) => {
  if (!dragContext) return;
  const rect = canvas.getBoundingClientRect();
  dragContext.pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  updateHover();
});

function finishDrag(): void {
  if (!dragContext) return;
  const context = dragContext;
  const placed = hoverPreview?.valid && game.placeTile(context.tileId, hoverPreview.anchor);

  if (placed) {
    game.pushHistory(context.originalSnapshot);
    game.moveCount += 1;
    setStatus(`Placed tile ${context.tileId}.`);
    if (game.isSolved()) handleWin();
  } else {
    game.restoreSnapshot(context.originalSnapshot);
    setStatus('Invalid placement. Try a different spot.');
  }

  dragContext = null;
  hoverPreview = null;
  refreshHUD();
  persistProgress();
}

canvas.addEventListener('mouseup', finishDrag);
canvas.addEventListener('mouseleave', () => {
  if (dragContext) finishDrag();
});

checkBtn.addEventListener('click', performCheck);
undoBtn.addEventListener('click', () => {
  if (game.undo()) {
    puzzleWon = false;
    hideWin();
    setStatus('Undid last move.');
    refreshHUD();
    persistProgress();
  }
});
resetBtn.addEventListener('click', () => loadPuzzle(game.currentPuzzleIndex()));
rotateBtn.addEventListener('click', () => game.rotateSelected());
flipBtn.addEventListener('click', () => game.flipSelected());
colorBlindToggle.addEventListener('change', () => {
  setStatus(colorBlindToggle.checked ? 'Color-blind symbols enabled.' : 'Color-only mode enabled.');
});
puzzleSelect.addEventListener('change', () => loadPuzzle(Number(puzzleSelect.value)));

nextBtn.addEventListener('click', () => {
  const next = game.currentPuzzleIndex() + 1;
  if (next < game.puzzles.length) loadPuzzle(next);
  else {
    hideWin();
    setStatus('All built-in puzzles solved. Replay any puzzle from the selector.');
  }
});

window.addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() === 'r') game.rotateSelected();
  if (event.key.toLowerCase() === 'f') game.flipSelected();
});

setInterval(() => {
  if (!puzzleWon) {
    game.elapsedSeconds += 1;
    refreshHUD();
  }
}, 1000);

function loop(): void {
  renderer.draw(game, {
    draggingTileId: dragContext?.tileId ?? null,
    dragPointer: dragContext?.pointer ?? null,
    dragOffsetCell: dragContext?.offsetCell ?? null,
    hoverPreview,
    colorBlindMode: colorBlindToggle.checked
  });
  requestAnimationFrame(loop);
}

initPuzzleSelect();
loadProgress();
refreshHUD();
loop();
