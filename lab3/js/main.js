import { GRID_SIZE, createEmptyGrid, randomIntInclusive, spawnRandomTiles } from './game.js';

const gridBackgroundEl = document.getElementById('grid-background');
const tileContainerEl = document.getElementById('tile-container');
const currentScoreEl = document.getElementById('current-score');

let grid = createEmptyGrid();
let score = 0;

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

function createTileElement(row, col, value, { isNew = false, isMerged = false } = {}) {
  const { cellSize, gap } = getCellGeometry();
  const x = col * (cellSize + gap);
  const y = row * (cellSize + gap);

  const tile = document.createElement('div');
  const valueClass = value <= 2048 ? `tile--${value}` : 'tile--super';

  tile.className = `tile ${valueClass}`;
  if (isNew) tile.classList.add('tile--new');
  if (isMerged) tile.classList.add('tile--merged');

  tile.style.width = `${cellSize}px`;
  tile.style.height = `${cellSize}px`;
  tile.style.fontSize = getFontSizeForValue(value, cellSize);
  tile.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  tile.textContent = value;

  return tile;
}

function renderTiles(spawnedCoords = []) {
  tileContainerEl.innerHTML = '';
  const spawnedSet = new Set(spawnedCoords.map((item) => `${item.row}:${item.col}`));
  const fragment = document.createDocumentFragment();

  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const value = grid[row][col];
      if (value !== 0) {
        const isNew = spawnedSet.has(`${row}:${col}`);
        fragment.appendChild(createTileElement(row, col, value, { isNew }));
      }
    }
  }

  tileContainerEl.appendChild(fragment);
}

function updateScoreDisplay() {
  currentScoreEl.textContent = String(score);
}

function startNewGame() {
  grid = createEmptyGrid();
  score = 0;
  updateScoreDisplay();

  const initialCount = randomIntInclusive(1, 3);
  const spawned = spawnRandomTiles(grid, initialCount);
  renderTiles(spawned);
}

window.addEventListener('resize', () => {
  renderTiles();
});

renderBackgroundGrid();
startNewGame();