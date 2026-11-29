import {
  GRID_SIZE,
  cloneGrid,
  createEmptyGrid,
  isGameOver,
  moveGrid,
  randomIntInclusive,
  spawnRandomTiles,
} from './game.js';
import {
  addLeaderboardRecord,
  getBestScore,
  loadGameState,
  loadLeaderboard,
  saveGameState,
} from './storage.js';

const gridBackgroundEl = document.getElementById('grid-background');
const tileContainerEl = document.getElementById('tile-container');
const boardWrapperEl = document.querySelector('.board-wrapper');
const mobileControlsEl = document.getElementById('mobile-controls');
const currentScoreEl = document.getElementById('current-score');
const bestScoreEl = document.getElementById('best-score');

const undoBtnEl = document.getElementById('undo-btn');
const restartBtnEl = document.getElementById('restart-btn');
const overlayRestartBtnEl = document.getElementById('overlay-restart-btn');

const gameOverOverlayEl = document.getElementById('game-over-overlay');
const finalScoreEl = document.getElementById('final-score');
const saveScoreFormEl = document.getElementById('save-score-form');
const playerNameInputEl = document.getElementById('player-name-input');
const saveSuccessMsgEl = document.getElementById('save-success-msg');

const leaderboardModalEl = document.getElementById('leaderboard-modal');
const leaderboardBtnEl = document.getElementById('leaderboard-btn');
const closeLeaderboardBtnEl = document.getElementById('close-leaderboard-btn');
const leaderboardBodyEl = document.getElementById('leaderboard-body');
const leaderboardEmptyEl = document.getElementById('leaderboard-empty');

const SLIDE_DURATION_MS = 140;

let grid = createEmptyGrid();
let tileIdGrid = createEmptyGrid();
let nextTileId = 1;
let score = 0;
let bestScore = 0;
let previousState = null;
let gameEnded = false;
let scoreSavedForCurrentGame = false;
let isAnimatingMove = false;
let moveFinishTimeoutId = null;

function persistCurrentSession() {
  saveGameState({
    grid,
    tileIdGrid,
    nextTileId,
    score,
    previousState,
    gameEnded,
  });
}

function syncBestScoreDisplay() {
  const leaderboardTop = getBestScore();
  bestScore = Math.max(bestScore, score, leaderboardTop);
  if (bestScoreEl) {
    bestScoreEl.textContent = String(bestScore);
  }
}

function updateScoreDisplay() {
  currentScoreEl.textContent = String(score);
  syncBestScoreDisplay();
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderLeaderboardTable(entries = loadLeaderboard()) {
  if (!leaderboardBodyEl || !leaderboardEmptyEl) return;

  if (!entries.length) {
    leaderboardBodyEl.innerHTML = '';
    leaderboardEmptyEl.classList.remove('hidden');
    return;
  }

  leaderboardEmptyEl.classList.add('hidden');
  leaderboardBodyEl.innerHTML = entries
    .map(
      (entry, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${escapeHtml(entry.name)}</td>
        <td><strong>${entry.score}</strong></td>
        <td>${escapeHtml(entry.date)}</td>
      </tr>
    `
    )
    .join('');
}

function isGameOverVisible() {
  return gameEnded || (gameOverOverlayEl && !gameOverOverlayEl.classList.contains('hidden'));
}

function isLeaderboardVisible() {
  return leaderboardModalEl && !leaderboardModalEl.classList.contains('hidden');
}

function syncControlsVisibility() {
  if (!mobileControlsEl) return;
  const shouldHide = isGameOverVisible() || isLeaderboardVisible();
  mobileControlsEl.classList.toggle('controls-hidden', shouldHide);
}

function syncUndoButton() {
  if (!undoBtnEl) return;
  undoBtnEl.disabled = gameEnded || previousState === null;
}

function openGameOverOverlay() {
  gameEnded = true;
  previousState = null;
  syncUndoButton();
  persistCurrentSession();

  if (finalScoreEl) {
    finalScoreEl.textContent = String(score);
  }

  if (scoreSavedForCurrentGame) {
    saveScoreFormEl?.classList.add('hidden');
    saveSuccessMsgEl?.classList.remove('hidden');
  } else {
    saveScoreFormEl?.classList.remove('hidden');
    saveScoreFormEl?.reset();
    saveSuccessMsgEl?.classList.add('hidden');
  }

  if (gameOverOverlayEl) {
    gameOverOverlayEl.classList.remove('hidden');
  }

  syncControlsVisibility();
}

function closeGameOverOverlay() {
  if (gameOverOverlayEl) {
    gameOverOverlayEl.classList.add('hidden');
  }
  syncControlsVisibility();
}

function openLeaderboardModal() {
  if (!leaderboardModalEl) return;
  renderLeaderboardTable();
  leaderboardModalEl.classList.remove('hidden');
  syncControlsVisibility();
}

function closeLeaderboardModal() {
  if (!leaderboardModalEl) return;
  leaderboardModalEl.classList.add('hidden');
  syncControlsVisibility();
}

function renderBackgroundGrid() {
  gridBackgroundEl.innerHTML = '';
  const fragment = document.createDocumentFragment();

  for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell';
    cell.setAttribute('role', 'gridcell');
    fragment.appendChild(cell);
  }

  gridBackgroundEl.appendChild(fragment);
}

function getCellGeometry() {
  const containerRect = tileContainerEl.getBoundingClientRect();
  const styles = getComputedStyle(document.documentElement);
  const gap = parseFloat(styles.getPropertyValue('--gap')) || 12;
  const cellSize = (containerRect.width - gap * (GRID_SIZE - 1)) / GRID_SIZE;
  return { cellSize, gap };
}

function getFontSizeForValue(value, cellSize) {
  const digits = String(value).length;
  if (digits <= 2) return `${Math.round(cellSize * 0.44)}px`;
  if (digits === 3) return `${Math.round(cellSize * 0.36)}px`;
  if (digits === 4) return `${Math.round(cellSize * 0.3)}px`;
  return `${Math.round(cellSize * 0.25)}px`;
}

function applyTileStyleAndPosition(el, row, col, value) {
  const { cellSize, gap } = getCellGeometry();
  const x = col * (cellSize + gap);
  const y = row * (cellSize + gap);
  const numValue = Number(value);
  const valueClass = numValue <= 2048 ? `tile--${numValue}` : 'tile--super';

  el.className = `tile ${valueClass}`;
  el.style.width = `${cellSize}px`;
  el.style.height = `${cellSize}px`;
  el.style.fontSize = getFontSizeForValue(numValue, cellSize);
  el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  el.textContent = String(numValue);
}

function createTileNode(id, row, col, value, { isNew = false, isMerged = false } = {}) {
  const el = document.createElement('div');
  el.dataset.id = String(id);
  applyTileStyleAndPosition(el, row, col, value);
  if (isNew) el.classList.add('tile--new');
  if (isMerged) el.classList.add('tile--merged');
  return el;
}

function renderActualGrid(spawnedCoords = [], mergedCoords = []) {
  const spawnedSet = new Set(spawnedCoords.map((item) => `${item.row}:${item.col}`));
  const mergedSet = new Set(mergedCoords.map((item) => `${item.row}:${item.col}`));

  tileContainerEl.innerHTML = '';
  const fragment = document.createDocumentFragment();

  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const value = grid[row][col];
      if (value === 0) continue;

      if (!tileIdGrid[row][col]) {
        tileIdGrid[row][col] = nextTileId++;
      }

      const key = `${row}:${col}`;
      fragment.appendChild(
        createTileNode(tileIdGrid[row][col], row, col, value, {
          isNew: spawnedSet.has(key),
          isMerged: mergedSet.has(key),
        })
      );
    }
  }

  tileContainerEl.appendChild(fragment);
}

function animateSlidePhase(oldIdGrid, movements) {
  const existingEls = new Map();
  tileContainerEl.querySelectorAll('.tile').forEach((el) => {
    existingEls.set(Number(el.dataset.id), el);
  });

  for (const move of movements || []) {
    const id = oldIdGrid[move.from.row]?.[move.from.col];
    const el = existingEls.get(id);
    if (!el) continue;

    // Если плитка остаётся на месте, держим её чуть выше наезжающих плиток
    const isStationary = move.from.row === move.to.row && move.from.col === move.to.col;
    el.style.zIndex = isStationary ? '2' : '1';
    applyTileStyleAndPosition(el, move.to.row, move.to.col, el.textContent);
  }
}

function handleMove(direction) {
  if (gameEnded || isLeaderboardVisible() || isAnimatingMove) return;

  const snapshot = {
    grid: cloneGrid(grid),
    tileIdGrid: cloneGrid(tileIdGrid),
    score,
  };

  const { nextGrid, gainedScore, moved, movements = [] } = moveGrid(grid, direction);
  if (!moved) return;

  isAnimatingMove = true;
  if (moveFinishTimeoutId) {
    clearTimeout(moveFinishTimeoutId);
    moveFinishTimeoutId = null;
  }

  previousState = snapshot;
  animateSlidePhase(snapshot.tileIdGrid, movements);

  moveFinishTimeoutId = setTimeout(() => {
    grid = cloneGrid(nextGrid);
    tileIdGrid = createEmptyGrid();
    score += gainedScore;
    updateScoreDisplay();

    const newTilesCount = randomIntInclusive(1, 2);
    const spawned = spawnRandomTiles(grid, newTilesCount);

    renderActualGrid(spawned, []);
    syncUndoButton();
    persistCurrentSession();

    isAnimatingMove = false;
    moveFinishTimeoutId = null;

    if (isGameOver(grid)) {
      openGameOverOverlay();
    }
  }, SLIDE_DURATION_MS);
}

function undoMove() {
  if (gameEnded || !previousState) return;

  if (moveFinishTimeoutId) {
    clearTimeout(moveFinishTimeoutId);
    moveFinishTimeoutId = null;
  }
  isAnimatingMove = false;

  grid = cloneGrid(previousState.grid);
  tileIdGrid = cloneGrid(previousState.tileIdGrid);
  score = previousState.score;
  previousState = null;

  updateScoreDisplay();
  syncUndoButton();
  persistCurrentSession();
  renderActualGrid();
}

function startNewGame() {
  if (moveFinishTimeoutId) {
    clearTimeout(moveFinishTimeoutId);
    moveFinishTimeoutId = null;
  }
  isAnimatingMove = false;

  gameEnded = false;
  scoreSavedForCurrentGame = false;
  previousState = null;
  closeGameOverOverlay();

  grid = createEmptyGrid();
  tileIdGrid = createEmptyGrid();
  score = 0;
  updateScoreDisplay();
  syncUndoButton();

  const initialCount = randomIntInclusive(1, 3);
  const spawned = spawnRandomTiles(grid, initialCount);

  renderActualGrid(spawned);
  syncControlsVisibility();
  persistCurrentSession();
}

function restoreOrStartGame() {
  syncBestScoreDisplay();
  const saved = loadGameState();

  const isValidGrid =
    saved &&
    Array.isArray(saved.grid) &&
    saved.grid.length === GRID_SIZE &&
    saved.grid.every((row) => Array.isArray(row) && row.length === GRID_SIZE);

  if (!isValidGrid) {
    startNewGame();
    return;
  }

  grid = cloneGrid(saved.grid);
  tileIdGrid =
    Array.isArray(saved.tileIdGrid) && saved.tileIdGrid.length === GRID_SIZE
      ? cloneGrid(saved.tileIdGrid)
      : createEmptyGrid();
  nextTileId = Number(saved.nextTileId) || 1;
  score = Number(saved.score) || 0;
  previousState = saved.previousState
    ? {
        grid: cloneGrid(saved.previousState.grid),
        tileIdGrid: cloneGrid(saved.previousState.tileIdGrid),
        score: Number(saved.previousState.score) || 0,
      }
    : null;
  gameEnded = Boolean(saved.gameEnded);
  scoreSavedForCurrentGame = false;

  updateScoreDisplay();
  syncUndoButton();
  renderActualGrid();

  if (gameEnded || isGameOver(grid)) {
    openGameOverOverlay();
  } else {
    closeGameOverOverlay();
    syncControlsVisibility();
  }
}

undoBtnEl?.addEventListener('click', undoMove);
restartBtnEl?.addEventListener('click', startNewGame);
overlayRestartBtnEl?.addEventListener('click', startNewGame);

const KEY_TO_DIRECTION = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isLeaderboardVisible()) {
    closeLeaderboardModal();
    return;
  }

  const direction = KEY_TO_DIRECTION[event.key];
  if (!direction) return;
  event.preventDefault();
  handleMove(direction);
});

mobileControlsEl?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-dir]');
  if (!btn) return;
  handleMove(btn.dataset.dir);
});

let swipeStartX = 0;
let swipeStartY = 0;
let activePointerId = null;
const SWIPE_THRESHOLD = 30;

boardWrapperEl?.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  activePointerId = event.pointerId;
  swipeStartX = event.clientX;
  swipeStartY = event.clientY;
});

boardWrapperEl?.addEventListener('pointerup', (event) => {
  if (event.pointerId !== activePointerId) return;
  activePointerId = null;

  const dx = event.clientX - swipeStartX;
  const dy = event.clientY - swipeStartY;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (Math.max(absX, absY) < SWIPE_THRESHOLD) return;

  if (absX > absY) {
    handleMove(dx > 0 ? 'right' : 'left');
  } else {
    handleMove(dy > 0 ? 'down' : 'up');
  }
});

boardWrapperEl?.addEventListener('pointercancel', () => {
  activePointerId = null;
});

leaderboardBtnEl?.addEventListener('click', openLeaderboardModal);
closeLeaderboardBtnEl?.addEventListener('click', closeLeaderboardModal);
leaderboardModalEl?.addEventListener('click', (event) => {
  if (event.target === leaderboardModalEl) {
    closeLeaderboardModal();
  }
});

saveScoreFormEl?.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = playerNameInputEl?.value.trim();
  if (!name || scoreSavedForCurrentGame) return;

  const updatedTop10 = addLeaderboardRecord(name, score);
  scoreSavedForCurrentGame = true;

  syncBestScoreDisplay();
  renderLeaderboardTable(updatedTop10);

  saveScoreFormEl.classList.add('hidden');
  saveSuccessMsgEl?.classList.remove('hidden');
});

window.addEventListener('resize', () => {
  renderActualGrid();
});

renderBackgroundGrid();
restoreOrStartGame();