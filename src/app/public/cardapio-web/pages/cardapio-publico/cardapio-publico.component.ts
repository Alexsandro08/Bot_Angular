import {
  Component,
  DestroyRef,
  ElementRef,
  HostBinding,
  HostListener,
  OnDestroy,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import {
  Categoria,
  Produto,
  RestaurantePublico,
} from '../../models/cardapio.models';
import { CardapioApiService } from '../../services/cardapio-api.service';
import { CarrinhoService } from '../../services/carrinho.service';
import { slugDaRota } from '../../../../utils/slug-da-rota';

interface SecaoCardapio {
  categoria: Categoria;
  produtos: Produto[];
}

@Component({
  selector: 'app-cardapio-publico',
  standalone: false,
  templateUrl: './cardapio-publico.component.html',
  styleUrl: './cardapio-publico.component.scss',
})
export class CardapioPublicoComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(CardapioApiService);
  private readonly titulo = inject(Title);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  readonly carrinho = inject(CarrinhoService);

  private observador?: IntersectionObserver;
  private slug = '';

  r: RestaurantePublico | null = null;
  carregando = true;
  aba: 'cardapio' | 'informacoes' = 'cardapio';
  destaques: Produto[] = [];
  secoes: SecaoCardapio[] = [];
  chips: { id: string; nome: string }[] = [];
  categoriaAtiva = '';
  produtoAberto: Produto | null = null;

  bannerFalhou = false;
  logoFalhou = false;
  linkCopiado = false;

  /**
   * Só vale DENTRO do painel do dono (iframe): `?preview=1` troca a fonte dos
   * dados para a rota autenticada de preview e `&edit=1` liga o modo edição.
   * Aberto fora de um iframe, o parâmetro é ignorado e a página é a pública.
   */
  emPreview = false;
  modoEdicao = false;

  @HostBinding('class.modo-edicao')
  get classeEdicao(): boolean {
    return this.modoEdicao;
  }

  get linkContato(): string {
    return `https://wa.me/${this.r?.whatsapp ?? ''}`;
  }

  trackPorId = (_: number, x: { id: string }) => x.id;
  trackPorCategoria = (_: number, s: { categoria: { id: string } }) =>
    s.categoria.id;

  ngOnInit(): void {
    this.slug = slugDaRota(this.route);
    this.carrinho.iniciar(this.slug);

    const q = this.route.snapshot.queryParamMap;
    this.emPreview = q.get('preview') === '1' && window.parent !== window;
    this.modoEdicao = this.emPreview && q.get('edit') === '1';

    this.carregar();
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
  }

  /** Busca (ou rebusca) o cardápio. Na recarga não volta ao esqueleto: a tela só atualiza. */
  private carregar(): void {
    const fonte$ = this.emPreview
      ? this.api.obterPreview()
      : this.api.obter(this.slug);

    fonte$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.r = r;
        this.titulo.setTitle(r.nome);
        this.montar(r);
        this.carregando = false;
        setTimeout(() => this.observarSecoes());
      },
      error: () => {
        this.carregando = false;
      },
    });
  }

  abrir(produto: Produto): void {
    if (this.modoEdicao) {
      this.avisarPainel({ tipo: 'editar-produto', id: produto.id });
      return;
    }
    this.produtoAberto = produto;
  }

  // ------------------------------------------------------------------
  // Modo edição: conversa com o painel do dono (mesma origem)
  // ------------------------------------------------------------------
  editarCapa(): void {
    this.avisarPainel({ tipo: 'editar-capa' });
  }

  editarLogo(): void {
    this.avisarPainel({ tipo: 'editar-logo' });
  }

  /** `categoria` é o NOME da categoria (o painel grava o nome, não o id/slug). */
  novoProduto(categoria?: string): void {
    this.avisarPainel({ tipo: 'novo-produto', categoria });
  }

  @HostListener('window:message', ['$event'])
  aoReceberMensagem(e: MessageEvent): void {
    // só aceita mensagem do painel que hospeda este iframe, na mesma origem
    if (!this.emPreview) return;
    if (e.origin !== window.location.origin || e.source !== window.parent) return;
    if (e.data?.origem === 'painel' && e.data?.tipo === 'recarregar') {
      this.carregar();
    }
  }

  private avisarPainel(msg: Record<string, unknown>): void {
    if (!this.emPreview) return;
    window.parent.postMessage(
      { origem: 'cardapio-preview', ...msg },
      window.location.origin,
    );
  }

  // ------------------------------------------------------------------

  selecionarAba(aba: 'cardapio' | 'informacoes'): void {
    this.aba = aba;
    if (aba === 'cardapio') {
      setTimeout(() => this.observarSecoes());
    } else {
      this.observador?.disconnect();
    }
  }

  verCardapio(): void {
    this.selecionarAba('cardapio');
    setTimeout(() => this.rolarPara('.abas'));
  }

  irParaTopo(): void {
    this.selecionarAba('cardapio');
    window.scrollTo({ top: 0, behavior: this.comportamento() });
  }

  irParaCategoria(id: string): void {
    this.categoriaAtiva = id;
    this.rolarPara(`[data-cat="${id}"]`);
  }

  async compartilhar(): Promise<void> {
    const url = window.location.href;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: this.r?.nome, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      this.linkCopiado = true;
      setTimeout(() => (this.linkCopiado = false), 2200);
    } catch {
      /* a pessoa cancelou o compartilhamento ou o navegador não permitiu */
    }
  }

  private rolarPara(seletor: string): void {
    const alvo = this.host.nativeElement.querySelector<HTMLElement>(seletor);
    alvo?.scrollIntoView({ behavior: this.comportamento(), block: 'start' });
  }

  private comportamento(): ScrollBehavior {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth';
  }

  private montar(r: RestaurantePublico): void {
    this.destaques = r.produtos.filter((p) => p.destaque);
    this.secoes = r.categorias
      .map((categoria) => ({
        categoria,
        produtos: r.produtos.filter((p) => p.categoriaId === categoria.id),
      }))
      .filter((s) => s.produtos.length > 0);
    this.chips = [
      ...(this.destaques.length
        ? [{ id: 'destaques', nome: 'Destaques' }]
        : []),
      ...this.secoes.map((s) => ({
        id: s.categoria.id,
        nome: s.categoria.nome,
      })),
    ];
    this.categoriaAtiva = this.chips[0]?.id ?? '';
  }

  /** Marca no topo qual categoria está na tela enquanto a pessoa rola. */
  private observarSecoes(): void {
    this.observador?.disconnect();
    if (typeof IntersectionObserver === 'undefined') return;

    const alturaNav = window.innerWidth >= 768 ? 72 : 0;
    this.observador = new IntersectionObserver(
      (entradas) => {
        const visivel = entradas
          .filter((e) => e.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          )[0];
        const id = (visivel?.target as HTMLElement | undefined)?.dataset['cat'];
        if (id) this.categoriaAtiva = id;
      },
      { rootMargin: `-${alturaNav + 110}px 0px -65% 0px` },
    );
    this.host.nativeElement
      .querySelectorAll('[data-cat]')
      .forEach((secao) => this.observador!.observe(secao));
  }
}