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
  const merges = [];
  const movements = [];

  if (direction === 'up' || direction === 'down') {
    working = transposeGrid(working);
  }

  for (let i = 0; i < GRID_SIZE; i++) {
    const isReversed = direction === 'right' || direction === 'down';
    const originalLine = [...working[i]];
    const sourceLine = isReversed ? [...originalLine].reverse() : [...originalLine];

    const items = sourceLine
      .map((val, idx) => ({ val, srcIndices: [idx] }))
      .filter((item) => item.val !== 0);

    const mergedFlags = new Array(items.length).fill(false);

    let k = 0;
    while (k < items.length - 1) {
      if (items[k].val === items[k + 1].val) {
        const mergedValue = items[k].val + items[k + 1].val;
        gainedScore += mergedValue;

        const targetLineIdx = k;
        const fromA = isReversed
          ? GRID_SIZE - 1 - items[k].srcIndices[0]
          : items[k].srcIndices[0];
        const fromB = isReversed
          ? GRID_SIZE - 1 - items[k + 1].srcIndices[0]
          : items[k + 1].srcIndices[0];
        const toIdx = isReversed ? GRID_SIZE - 1 - targetLineIdx : targetLineIdx;

        const mapCoord = (lineIdx) =>
          direction === 'left' || direction === 'right'
            ? { row: i, col: lineIdx }
            : { row: lineIdx, col: i };

        merges.push({
          fromA: mapCoord(fromA),
          fromB: mapCoord(fromB),
          to: mapCoord(toIdx),
          value: mergedValue,
        });

        items[k] = {
          val: mergedValue,
          srcIndices: [...items[k].srcIndices, ...items[k + 1].srcIndices],
        };
        items.splice(k + 1, 1);
        mergedFlags[k] = true;
        mergedFlags.splice(k + 1, 1);
        k = 0;
      } else {
        k++;
      }
    }

    items.forEach((item, finalLineIdx) => {
      const toLineIdx = isReversed ? GRID_SIZE - 1 - finalLineIdx : finalLineIdx;
      const toCoord =
        direction === 'left' || direction === 'right'
          ? { row: i, col: toLineIdx }
          : { row: toLineIdx, col: i };

      for (const srcLineIdx of item.srcIndices) {
        const fromLineIdx = isReversed ? GRID_SIZE - 1 - srcLineIdx : srcLineIdx;
        const fromCoord =
          direction === 'left' || direction === 'right'
            ? { row: i, col: fromLineIdx }
            : { row: fromLineIdx, col: i };

        movements.push({ from: fromCoord, to: toCoord });
      }
    });

    const processedLine = items.map((item) => item.val);
    while (processedLine.length < GRID_SIZE) {
      processedLine.push(0);
    }

    mergedFlags.forEach((flag, idx) => {
      if (!flag) return;
      const targetIdx = isReversed ? GRID_SIZE - 1 - idx : idx;
      if (direction === 'left' || direction === 'right') {
        mergedCells.push({ row: i, col: targetIdx });
      } else {
        mergedCells.push({ row: targetIdx, col: i });
      }
    });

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
    merges,
    movements,
  };
}

export function canMove(grid) {
  if (getEmptyCells(grid).length > 0) return true;
  return DIRECTIONS.some((dir) => moveGrid(grid, dir).moved);
}

export function isGameOver(grid) {
  return !canMove(grid);
}