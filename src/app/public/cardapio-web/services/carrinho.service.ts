import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { map } from 'rxjs/operators';
import { ItemCarrinho, OpcaoEscolhida, Produto } from '../models/cardapio.models';

const LIMITE_POR_ITEM = 99;

@Injectable({ providedIn: 'root' })
export class CarrinhoService {
  private readonly _itens = new BehaviorSubject<ItemCarrinho[]>([]);
  private slug = '';

  readonly itens$ = this._itens.asObservable();
  readonly quantidade$ = this.itens$.pipe(map(l => l.reduce((s, i) => s + i.quantidade, 0)));
  readonly subtotal$ = this.itens$.pipe(
    map(l => l.reduce((s, i) => s + i.precoUnitarioCentavos * i.quantidade, 0)),
  );

  /** Chamar ao abrir qualquer tela do cardápio: carrega o carrinho salvo daquele restaurante. */
  iniciar(slug: string): void {
    if (slug === this.slug) return;
    this.slug = slug;
    this._itens.next(this.ler());
  }

  adicionar(
    produto: Produto,
    quantidade: number,
    observacao: string,
    opcoes: OpcaoEscolhida[] = [],
    removidos: string[] = [],
  ): void {
    const obs = observacao.trim();
    const chave = [
      produto.id,
      opcoes.map(o => `${o.opcaoId}x${o.quantidade}`).sort().join(','),
      [...removidos].sort().join(','),
      obs.toLowerCase(),
    ].join('|');
    const precoUnitarioCentavos =
      produto.precoCentavos + opcoes.reduce((s, o) => s + o.precoCentavos * o.quantidade, 0);

    const lista = this._itens.value.map(i => ({ ...i }));
    const existente = lista.find(i => i.chave === chave);
    if (existente) {
      existente.quantidade = Math.min(LIMITE_POR_ITEM, existente.quantidade + quantidade);
    } else {
      lista.push({
        chave,
        produto,
        quantidade: Math.min(LIMITE_POR_ITEM, quantidade),
        observacao: obs,
        opcoes,
        removidos,
        precoUnitarioCentavos,
      });
    }
    this.atualizar(lista);
  }

  alterarQuantidade(chave: string, delta: number): void {
    const lista = this._itens.value
      .map(i => (i.chave === chave ? { ...i, quantidade: Math.min(LIMITE_POR_ITEM, i.quantidade + delta) } : i))
      .filter(i => i.quantidade > 0);
    this.atualizar(lista);
  }

  limpar(): void {
    this.atualizar([]);
  }

  // ==== persistência (localStorage pode falhar: modo privado, cota, bloqueio) ====

  private get chaveStorage(): string {
    return `cw:carrinho:${this.slug}`;
  }

  private atualizar(lista: ItemCarrinho[]): void {
    this._itens.next(lista);
    try {
      localStorage.setItem(this.chaveStorage, JSON.stringify(lista));
    } catch {
      /* sem persistência: o carrinho continua funcionando em memória */
    }
  }

  private ler(): ItemCarrinho[] {
    try {
      const bruto = localStorage.getItem(this.chaveStorage);
      const dados = bruto ? JSON.parse(bruto) : [];
      if (!Array.isArray(dados)) return [];
      return dados
        .filter((i: ItemCarrinho) => i?.produto?.id && typeof i.quantidade === 'number' && i.quantidade > 0)
        .map((i: ItemCarrinho) => ({
          ...i,
          // carrinhos salvos antes dos adicionais não têm esses campos
          opcoes: i.opcoes ?? [],
          removidos: i.removidos ?? [],
          precoUnitarioCentavos: i.precoUnitarioCentavos ?? i.produto.precoCentavos,
        }));
    } catch {
      return [];
    }
  }
}
