/** Utilitários para alterar um objeto por caminho, ex.: ['experiencias', 0, 'cargo']. */
export type Caminho = (string | number)[];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

export function obter(obj: Qualquer, caminho: Caminho): Qualquer {
  return caminho.reduce((o, k) => o?.[k], obj);
}

export function definir(obj: Qualquer, caminho: Caminho, valor: unknown) {
  const pai = obter(obj, caminho.slice(0, -1));
  pai[caminho[caminho.length - 1]] = valor;
}

export function valorDe(e: Event): string {
  return (e.target as HTMLInputElement).value;
}
