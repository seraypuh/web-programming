export const GRID_SIZE = 4;
export const DIRECTIONS = ['up', 'down', 'left', 'right'];

export function createEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

export function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

export function gridsEqual(a, b) {
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      if (a[row][col] !== b[row][col]) return false;
    }
  }
  return true;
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

function slideAndMergeLineLeft(line) {
  const nonZero = line.filter((val) => val !== 0);
  const mergedFlags = new Array(nonZero.length).fill(false);
  let gainedScore = 0;

  let i = 0;
  while (i < nonZero.length - 1) {
    if (nonZero[i] === nonZero[i + 1]) {
      const mergedValue = nonZero[i] + nonZero[i + 1];
      gainedScore += mergedValue;
      nonZero[i] = mergedValue;
      nonZero.splice(i + 1, 1);
      mergedFlags[i] = true;
      mergedFlags.splice(i + 1, 1);
      i = 0;
    } else {
      i++;
    }
  }

  const result = [...nonZero];
  while (result.length < GRID_SIZE) {
    result.push(0);
  }

  const mergedIndices = mergedFlags
    .map((flag, idx) => (flag ? idx : -1))
    .filter((idx) => idx !== -1);

  return { row: result, gainedScore, mergedIndices };
}

function transposeGrid(grid) {
  return Array.from({ length: GRID_SIZE }, (_, col) =>
    Array.from({ length: GRID_SIZE }, (__, row) => grid[row][col])
  );
}

export function moveGrid(grid, direction) {
  let working = cloneGrid(grid);
  let gainedScore = 0;
  const mergedCells = [];

  if (direction === 'up' || direction === 'down') {
    working = transposeGrid(working);
  }

  for (let i = 0; i < GRID_SIZE; i++) {
    const isReversed = direction === 'right' || direction === 'down';
    const sourceLine = isReversed ? [...working[i]].reverse() : [...working[i]];
    const { row: processedLine, gainedScore: lineScore, mergedIndices } =
      slideAndMergeLineLeft(sourceLine);

    gainedScore += lineScore;

    for (const idx of mergedIndices) {
      const targetIdx = isReversed ? GRID_SIZE - 1 - idx : idx;
      if (direction === 'left' || direction === 'right') {
        mergedCells.push({ row: i, col: targetIdx });
      } else {
        mergedCells.push({ row: targetIdx, col: i });
      }
    }

    working[i] = isReversed ? processedLine.reverse() : processedLine;
  }

  if (direction === 'up' || direction === 'down') {
    working = transposeGrid(working);
  }

  const moved = !gridsEqual(grid, working);

  return {
    nextGrid: working,
    gainedScore,
    moved,
    mergedCells,
  };
}

export function canMove(grid) {
  if (getEmptyCells(grid).length > 0) return true;
  return DIRECTIONS.some((dir) => moveGrid(grid, dir).moved);
}

export function isGameOver(grid) {
  return !canMove(grid);
}