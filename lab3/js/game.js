export const GRID_SIZE = 4;

export function createEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

export function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

export function getEmptyCells(grid) {
  const empty = [];
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      if (grid[row][col] === 0) {
        empty.push({ row, col });
      }
    }
  }
  return empty;
}

export function randomTileValue() {
  return Math.random() < 0.9 ? 2 : 4;
}

export function randomIntInclusive(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}


export function spawnRandomTiles(grid, count) {
  const emptyCells = getEmptyCells(grid);
  const actualCount = Math.min(count, emptyCells.length);
  const spawned = [];

  for (let i = 0; i < actualCount; i++) {
    const idx = Math.floor(Math.random() * emptyCells.length);
    const { row, col } = emptyCells.splice(idx, 1)[0];
    const value = randomTileValue();
    grid[row][col] = value;
    spawned.push({ row, col, value });
  }

  return spawned;
}