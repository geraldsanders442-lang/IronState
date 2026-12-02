// Séries históricas longas: mantém o primeiro ponto e a metade recente; da metade antiga fica um ponto a cada dois.
export function thin(arr) {
  const half = Math.floor(arr.length / 2);
  return arr.filter((_, i) => i === 0 || i >= half || i % 2 === 0);
}
