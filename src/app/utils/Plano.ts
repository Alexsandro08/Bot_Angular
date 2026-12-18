/**
 * Regra "o restaurante tem o cardápio web?": plano Pro com assinatura vigente.
 * Espelha o `temRecurso(r, "cardapioWeb")` do backend (recursosService.ts).
 * Se um dia entrar o Premium, os DOIS lugares mudam juntos.
 *
 * É só conveniência de tela: quem barra de verdade é o backend (403).
 */
export function planoPro(
  r: { planoTipo?: string; expira_em?: string | Date | null } | null | undefined,
): boolean {
  return (
    r?.planoTipo === 'pro' &&
    !!r.expira_em &&
    new Date(r.expira_em).getTime() > Date.now()
  );
}