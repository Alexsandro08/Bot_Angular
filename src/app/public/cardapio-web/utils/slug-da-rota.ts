import { ActivatedRoute } from '@angular/router';

/** Procura o parâmetro :slug subindo pela árvore de rotas (funciona em /cardapio/:slug e /cardapio/:slug/checkout). */
export function slugDaRota(route: ActivatedRoute): string {
  const caminho = route.snapshot.pathFromRoot;
  for (let i = caminho.length - 1; i >= 0; i--) {
    const slug = caminho[i].paramMap.get('slug');
    if (slug) return slug;
  }
  return '';
}
