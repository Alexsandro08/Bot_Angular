import {
  AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input, OnDestroy, OnInit,
  Output, ViewChild, inject,
} from '@angular/core';
import { GrupoOpcoes, OpcaoEscolhida, OpcaoProduto, Produto } from '../../models/cardapio.models';
import { CarrinhoService } from '../../services/carrinho.service';

const LIMITE_OBS = 140;

@Component({
  selector: 'app-produto-modal',
  standalone: false,
  templateUrl: './produto-modal.component.html',
  styleUrl: './produto-modal.component.scss',
})
export class ProdutoModalComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input({ required: true }) produto!: Produto;
  @Output() fechar = new EventEmitter<void>();
  @ViewChild('botaoFechar') botaoFechar?: ElementRef<HTMLButtonElement>;
  @ViewChild('galeria') galeria?: ElementRef<HTMLElement>;
  @ViewChild('folha') folha?: ElementRef<HTMLElement>;

  private readonly carrinho = inject(CarrinhoService);

  readonly limiteObs = LIMITE_OBS;
  quantidade = 1;
  observacao = '';
  fotoAtual = 0;
  /** vira true quando a pessoa tenta adicionar sem preencher um grupo obrigatório */
  tentou = false;

  /** grupoId -> (opcaoId -> quantidade escolhida) */
  private selecoes: Record<string, Record<string, number>> = {};
  removidos = new Set<string>();

  // ==== dados do produto ====

  get fotos(): string[] {
    if (this.produto.fotos?.length) return this.produto.fotos;
    return this.produto.foto ? [this.produto.foto] : [];
  }
  get grupos(): GrupoOpcoes[] { return this.produto.grupos ?? []; }
  get ingredientes(): string[] { return this.produto.ingredientes ?? []; }
  get inicial(): string { return this.produto.nome.charAt(0).toUpperCase(); }

  // ==== opções ====

  qtdOpcao(g: GrupoOpcoes, o: OpcaoProduto): number {
    return this.selecoes[g.id]?.[o.id] ?? 0;
  }

  totalGrupo(g: GrupoOpcoes): number {
    return Object.values(this.selecoes[g.id] ?? {}).reduce((s, n) => s + n, 0);
  }

  grupoValido(g: GrupoOpcoes): boolean {
    return this.totalGrupo(g) >= g.minimo;
  }

  get valido(): boolean {
    return this.grupos.every(g => this.grupoValido(g));
  }

  /** Escolha única (radio). Tocar de novo na opção marcada desmarca, se o grupo não for obrigatório. */
  escolher(g: GrupoOpcoes, o: OpcaoProduto): void {
    const marcado = this.qtdOpcao(g, o) > 0;
    this.selecoes[g.id] = marcado && g.minimo === 0 ? {} : { [o.id]: 1 };
  }

  /** Adicionais com quantidade (+/-), respeitando o máximo do grupo. */
  alterarOpcao(g: GrupoOpcoes, o: OpcaoProduto, delta: number): void {
    const atual = this.qtdOpcao(g, o);
    if (delta > 0 && this.totalGrupo(g) >= g.maximo) return;
    const nova = Math.max(0, atual + delta);
    const grupo = { ...(this.selecoes[g.id] ?? {}) };
    if (nova === 0) delete grupo[o.id];
    else grupo[o.id] = nova;
    this.selecoes[g.id] = grupo;
  }

  regra(g: GrupoOpcoes): string {
    if (g.minimo > 0 && g.maximo === 1) return 'Escolha 1 opção';
    if (g.minimo > 0 && g.minimo === g.maximo) return `Escolha ${g.maximo} opções`;
    if (g.minimo > 0) return `Escolha de ${g.minimo} a ${g.maximo} opções`;
    return `Escolha até ${g.maximo}`;
  }

  mensagemErro(g: GrupoOpcoes): string {
    return g.minimo === 1 ? 'Escolha uma opção para continuar.' : `Escolha pelo menos ${g.minimo} opções.`;
  }

  // ==== ingredientes ====

  alternarRemovido(nome: string): void {
    if (this.removidos.has(nome)) this.removidos.delete(nome);
    else this.removidos.add(nome);
  }

  // ==== preço ====

  get precoUnitario(): number {
    let total = this.produto.precoCentavos;
    for (const g of this.grupos) {
      for (const o of g.opcoes) total += o.precoCentavos * this.qtdOpcao(g, o);
    }
    return total;
  }

  get totalCentavos(): number {
    return this.precoUnitario * this.quantidade;
  }

  alterar(delta: number): void {
    this.quantidade = Math.min(99, Math.max(1, this.quantidade + delta));
  }

  // ==== galeria ====

  aoRolarGaleria(): void {
    const el = this.galeria?.nativeElement;
    if (el && el.clientWidth) this.fotoAtual = Math.round(el.scrollLeft / el.clientWidth);
  }

  irParaFoto(indice: number): void {
    const el = this.galeria?.nativeElement;
    if (!el) return;
    const alvo = Math.min(this.fotos.length - 1, Math.max(0, indice));
    el.scrollTo({ left: alvo * el.clientWidth, behavior: this.comportamento() });
  }

  // ==== ciclo de vida / teclado ====

  ngOnInit(): void {
    document.body.style.overflow = 'hidden'; // trava a rolagem da página por trás
  }

  ngAfterViewInit(): void {
    this.botaoFechar?.nativeElement.focus();
  }

  ngOnDestroy(): void {
    document.body.style.overflow = '';
  }

  @HostListener('document:keydown.escape')
  aoApertarEsc(): void {
    this.fechar.emit();
  }

  // ==== adicionar ====

  adicionar(): void {
    if (!this.valido) {
      this.tentou = true;
      // leva a pessoa até o primeiro grupo obrigatório que falta
      setTimeout(() => {
        this.folha?.nativeElement
          .querySelector<HTMLElement>('.grupo.invalido')
          ?.scrollIntoView({ behavior: this.comportamento(), block: 'center' });
      });
      return;
    }
    this.carrinho.adicionar(
      this.produto,
      this.quantidade,
      this.observacao,
      this.opcoesEscolhidas(),
      [...this.removidos],
    );
    this.fechar.emit();
  }

  private opcoesEscolhidas(): OpcaoEscolhida[] {
    const lista: OpcaoEscolhida[] = [];
    for (const g of this.grupos) {
      for (const o of g.opcoes) {
        const quantidade = this.qtdOpcao(g, o);
        if (quantidade > 0) {
          lista.push({
            grupoId: g.id, grupoTitulo: g.titulo, opcaoId: o.id,
            nome: o.nome, precoCentavos: o.precoCentavos, quantidade,
          });
        }
      }
    }
    return lista;
  }

  private comportamento(): ScrollBehavior {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  }
}
