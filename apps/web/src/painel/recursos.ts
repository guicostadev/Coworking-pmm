/** O MVP é o padrão; só `MVP=0` libera o que ficou para o desenvolvimento futuro. */
export function modoMvp(env: Record<string, string | undefined> = process.env): boolean {
  return env.MVP !== '0';
}
