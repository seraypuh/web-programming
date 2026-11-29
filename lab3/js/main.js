import {
  GRID_SIZE,
  createEmptyGrid,
  moveGrid,
  randomIntInclusive,
  spawnRandomTiles,
} from './game.js';

const gridBackgroundEl = document.getElementById('grid-background');
const tileContainerEl = document.getElementById('tile-container');
const boardWrapperEl = document.querySelector('.board-wrapper');
const mobileControlsEl = document.getElementById('mobile-controls');
const currentScoreEl = document.getElementById('current-score');

const gameOverOverlayEl = document.getElementById('game-over-overlay');
const leaderboardModalEl = document.getElementById('leaderboard-modal');
const leaderboardBtnEl = document.getElementById('leaderboard-btn');
const closeLeaderboardBtnEl = document.getElementById('close-leaderboard-btn');

let grid = createEmptyGrid();
let tileIdGrid = createEmptyGrid();
let nextTileId = 1;
let score = 0;

function isGameOverVisible() {
  return gameOverOverlayEl && !gameOverOverlayEl.classList.contains('hidden');
}

function isLeaderboardVisible() {
  return leaderboardModalEl && !leaderboardModalEl.classList.contains('hidden');
}

function syncControlsVisibility() {
  if (!mobileControlsEl) return;
  const shouldHide = isGameOverVisible() || isLeaderboardVisible();
  mobileControlsEl.classList.toggle('controls-hidden', shouldHide);
}

function openLeaderboardModal() {
  if (!leaderboardModalEl) return;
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

function positionTileElement(el, row, col, value) {
  const { cellSize, gap } = getCellGeometry();
  const x = col * (cellSize + gap);
  const y = row * (cellSize + gap);
  const valueClass = value <= 2048 ? `tile--${value}` : 'tile--super';

  el.className = `tile ${valueClass}`;
  el.style.width = `${cellSize}px`;
  el.style.height = `${cellSize}px`;
  el.style.fontSize = getFontSizeForValue(value, cellSize);
  el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  el.textContent = value;
}

function syncTileIdsOnMove(oldGrid, oldIdGrid, direction) {
  const newIdGrid = createEmptyGrid();
  const usedOld = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(false));

  const vectors = {
    left: { dr: 0, dc: -1 },
    right: { dr: 0, dc: 1 },
    up: { dr: -1, dc: 0 },
    down: { dr: 1, dc: 0 },
  };
  const { dr, dc } = vectors[direction];

  const rowOrder = direction === 'down' ? [3, 2, 1, 0] : [0, 1, 2, 3];
  const colOrder = direction === 'right' ? [3, 2, 1, 0] : [0, 1, 2, 3];

  for (const row of rowOrder) {
    for (const col of colOrder) {
      const val = grid[row][col];
      if (val === 0) continue;

      let r = row;
      let c = col;
      let matchedId = 0;

      while (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) {
        if (!usedOld[r][c] && oldGrid[r][c] !== 0) {
          usedOld[r][c] = true;
          matchedId = oldIdGrid[r][c];
          break;
        }
        r -= dr;
        c -= dc;
      }

      newIdGrid[row][col] = matchedId || nextTileId++;
    }
  }

  return newIdGrid;
}

function renderTiles(spawnedCoords = [], mergedCoords = []) {
  const spawnedSet = new Set(spawnedCoords.map((item) => `${item.row}:${item.col}`));
  const mergedSet = new Set(mergedCoords.map((item) => `${item.row}:${item.col}`));

  const existingEls = new Map();
  tileContainerEl.querySelectorAll('.tile').forEach((el) => {
    existingEls.set(Number(el.dataset.id), el);
  });

  const activeIds = new Set();

  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const value = grid[row][col];
      if (value === 0) continue;

      const id = tileIdGrid[row][col];
      activeIds.add(id);

      let el = existingEls.get(id);
      const isNew = spawnedSet.has(`${row}:${col}`);
      const isMerged = mergedSet.has(`${row}:${col}`);

      if (!el) {
        el = document.createElement('div');
        el.dataset.id = String(id);
        positionTileElement(el, row, col, value);
        if (isNew) el.classList.add('tile--new');
        tileContainerEl.appendChild(el);
      } else {
        positionTileElement(el, row, col, value);
        if (isMerged) {
          el.classList.remove('tile--merged');
          void el.offsetWidth;
          el.classList.add('tile--merged');
        }
      }
    }
  }

  for (const [id, el] of existingEls.entries()) {
    if (!activeIds.has(id)) {
      el.remove();
    }
  }
}

function updateScoreDisplay() {
  currentScoreEl.textContent = String(score);
}

function handleMove(direction) {
  if (isGameOverVisible() || isLeaderboardVisible()) return;

  const prevGrid = grid.map((row) => [...row]);
  const prevIdGrid = tileIdGrid.map((row) => [...row]);

  const { nextGrid, gainedScore, moved, mergedCells } = moveGrid(grid, direction);
  if (!moved) return;

  grid = nextGrid;
  score += gainedScore;
  updateScoreDisplay();

  tileIdGrid = syncTileIdsOnMove(prevGrid, prevIdGrid, direction);

  const newTilesCount = randomIntInclusive(1, 2);
  const spawned = spawnRandomTiles(grid, newTilesCount);
  for (const item of spawned) {
    tileIdGrid[item.row][item.col] = nextTileId++;
  }

  renderTiles(spawned, mergedCells);
}

function startNewGame() {
  grid = createEmptyGrid();
  tileIdGrid = createEmptyGrid();
  score = 0;
  updateScoreDisplay();
  tileContainerEl.innerHTML = '';

  const initialCount = randomIntInclusive(1, 3);
  const spawned = spawnRandomTiles(grid, initialCount);
  for (const item of spawned) {
    tileIdGrid[item.row][item.col] = nextTileId++;
  }

  renderTiles(spawned);
  syncControlsVisibility();
}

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

window.addEventListener('resize', () => {
  renderTiles();
});

renderBackgroundGrid();
startNewGame();