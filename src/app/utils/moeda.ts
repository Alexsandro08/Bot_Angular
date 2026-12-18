const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 3850 -> "R$ 38,50" */
export function formatarBRL(centavos: number): string {
  return formatador.format(centavos / 100);
}
