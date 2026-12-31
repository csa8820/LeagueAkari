export function formatWinRate(value: number | undefined) {
  return value === undefined ? '—' : `${(value * 100).toFixed(1)}%`
}
