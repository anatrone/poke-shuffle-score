/** Display name of a Pokéball key from the catalog ("poke" → "Poké Ball"). */
export function ballName(ball: string | null | undefined): string {
  if (!ball || ball === 'none') return 'sem Pokébola';
  if (ball === 'poke') return 'Poké Ball';
  return `${ball[0].toUpperCase()}${ball.slice(1)} Ball`;
}
