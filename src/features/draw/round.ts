export interface DrawRound {
  remaining: number[]
  result: number | undefined
}

export function newRound(ids: Iterable<number>): DrawRound {
  return { remaining: [...new Set(ids)], result: undefined }
}

export function pickDishId(ids: readonly number[], random: () => number = Math.random) {
  if (ids.length === 0) return undefined
  return ids[Math.floor(random() * ids.length)]
}

export function drawNext(round: DrawRound, random: () => number = Math.random): DrawRound {
  const result = pickDishId(round.remaining, random)
  if (result === undefined) return round
  return { remaining: round.remaining.filter((id) => id !== result), result }
}
