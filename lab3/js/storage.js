const GAME_STATE_KEY = 'game_2048_state_v1';
const LEADERBOARD_KEY = 'game_2048_leaderboard_v1';
const MAX_LEADERBOARD_ENTRIES = 10;

function safeParse(jsonStr, fallback) {
  if (!jsonStr) return fallback;
  try {
    return JSON.parse(jsonStr);
  } catch {
    return fallback;
  }
}

export function loadGameState() {
  const raw = localStorage.getItem(GAME_STATE_KEY);
  return safeParse(raw, null);
}

export function saveGameState(state) {
  try {
    localStorage.setItem(GAME_STATE_KEY, JSON.stringify(state));
  } catch {
    // Игнорируем ошибки переполнения квоты или приватного режима
  }
}

export function clearGameState() {
  try {
    localStorage.removeItem(GAME_STATE_KEY);
  } catch {
    // no-op
  }
}

export function loadLeaderboard() {
  const raw = localStorage.getItem(LEADERBOARD_KEY);
  const parsed = safeParse(raw, []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(
      (item) =>
        item &&
        typeof item.name === 'string' &&
        typeof item.score === 'number' &&
        typeof item.date === 'string'
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

export function addLeaderboardRecord(name, scoreValue) {
  const cleanName = String(name).trim().slice(0, 20) || 'Игрок';
  const numericScore = Math.max(0, Number(scoreValue) || 0);
  const formattedDate = new Date().toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const current = loadLeaderboard();
  current.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    score: numericScore,
    date: formattedDate,
  });

  const updatedTop10 = current
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_LEADERBOARD_ENTRIES);

  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(updatedTop10));
  } catch {
    // no-op
  }

  return updatedTop10;
}

export function getBestScore() {
  const top = loadLeaderboard();
  return top.length > 0 ? top[0].score : 0;
}