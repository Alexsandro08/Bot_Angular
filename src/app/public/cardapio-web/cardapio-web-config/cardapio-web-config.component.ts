import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ProdutosService, Produto } from '../../../services/produtos.service';

declare var Swal: any;

interface ConfigCardapio {
  slug: string;
  ativo: boolean;
  logoUrl: string;
  bannerUrl: string;
  tagline: string;
  taxaEntrega: number;
  pedidoMinimo: number;
  tempoEntrega: string;
  endereco: string;
  chavePix: string;
}

const SWAL_BASE = { background: '#252936', color: '#fff' };
const TAMANHO_MAXIMO = 5 * 1024 * 1024;
const TIPOS_OK = ['image/jpeg', 'image/png', 'image/webp'];
const CHAVE_PAINEL = 'cw_painel_aberto';

@Component({
  selector: 'app-cardapio-web-config',
  standalone: false,
  templateUrl: './cardapio-web-config.component.html',
  styleUrl: './cardapio-web-config.component.scss',
})
export class CardapioWebConfigComponent implements OnInit {
  /** Pede ao dashboard para trocar de página (ex.: 'produtos'). */
  @Output() irPara = new EventEmitter<string>();

  @ViewChild('frame') frame?: ElementRef<HTMLIFrameElement>;
  @ViewChild('inputLogo') inputLogo?: ElementRef<HTMLInputElement>;
  @ViewChild('inputBanner') inputBanner?: ElementRef<HTMLInputElement>;

  carregando = true;
  bloqueado = false; // 403 do backend: plano não inclui
  erroCarregar = false;
  salvando = false;
  enviando: 'logo' | 'banner' | null = null;

  config: ConfigCardapio = this.vazio();
  original: ConfigCardapio = this.vazio();
  erros: Record<string, string> = {};

  // painel lateral (recolhível pelo ícone) e modo do iframe
  painelAberto = true;
  modo: 'editar' | 'preview' = 'editar';
  dispositivo: 'desktop' | 'mobile' = 'desktop';

  iframeSrc: SafeResourceUrl | null = null;
  iframeCarregando = true;
  private ultimaUrl = '';

  // produtos + editor visual
  produtos: Produto[] = [];
  editorAberto = false;
  produtoEmEdicao: Produto | null = null;
  categoriaInicial = '';

  constructor(
    private http: HttpClient,
    private sanitizer: DomSanitizer,
    private produtosService: ProdutosService,
  ) {}

  ngOnInit(): void {
    try {
      this.painelAberto = localStorage.getItem(CHAVE_PAINEL) !== 'fechado';
    } catch {
      /* sem localStorage: fica aberto */
    }
    this.carregar();
  }

  private vazio(): ConfigCardapio {
    return {
      slug: '',
      ativo: false,
      logoUrl: '',
      bannerUrl: '',
      tagline: '',
      taxaEntrega: 0,
      pedidoMinimo: 0,
      tempoEntrega: '',
      endereco: '',
      chavePix: '',
    };
  }

  carregar(): void {
    this.carregando = true;
    this.erroCarregar = false;
    this.http.get<ConfigCardapio>('/api/cardapio-web/config').subscribe({
      next: (c) => {
        this.config = { ...c };
        this.original = { ...c };
        this.carregando = false;
        // sem endereço ainda: abre o painel para o dono definir
        if (!c.slug) this.painelAberto = true;
        this.atualizarIframe();
        this.carregarProdutos();
      },
      error: (err) => {
        this.carregando = false;
        if (err?.status === 403) this.bloqueado = true;
        else this.erroCarregar = true;
      },
    });
  }

  private carregarProdutos(depois?: () => void): void {
    this.produtosService.listar().subscribe({
      next: (lista) => {
        this.produtos = lista;
        depois?.();
      },
      error: () => {
        this.produtos = [];
      },
    });
  }

  // ------------------------------------------------------------------
  // Estado
  // ------------------------------------------------------------------
  get alterado(): boolean {
    const campos: (keyof ConfigCardapio)[] = [
      'slug',
      'ativo',
      'tagline',
      'taxaEntrega',
      'pedidoMinimo',
      'tempoEntrega',
      'endereco',
      'chavePix',
    ];
    return campos.some((c) => this.config[c] !== this.original[c]);
  }

  get linkPublico(): string {
    return this.original.slug
      ? `${window.location.origin}/cardapio/${this.original.slug}`
      : '';
  }

  get prefixoLink(): string {
    return `${window.location.origin}/cardapio/`;
  }

  get totalProdutos(): number {
    return this.produtos.length;
  }

  get produtosComFoto(): number {
    return this.produtos.filter((p) => !!p.fotos?.length).length;
  }

  // ------------------------------------------------------------------
  // Painel lateral (recolhível pelo ícone no topo)
  // ------------------------------------------------------------------
  alternarPainel(): void {
    this.painelAberto = !this.painelAberto;
    try {
      localStorage.setItem(CHAVE_PAINEL, this.painelAberto ? 'aberto' : 'fechado');
    } catch {
      /* sem localStorage: vale só para esta sessão */
    }
  }

  // ------------------------------------------------------------------
  // Iframe (o cardápio de verdade, em modo preview/edição)
  // ------------------------------------------------------------------
  definirModo(modo: 'editar' | 'preview'): void {
    this.modo = modo;
    this.atualizarIframe();
  }

  /** Só recarrega o iframe se a URL mudou (mudar de modo, por exemplo). */
  private atualizarIframe(): void {
    const slug = this.original.slug || 'previa';
    const edit = this.modo === 'editar' ? '&edit=1' : '';
    const url = `${this.prefixoLink}${encodeURIComponent(slug)}?preview=1${edit}`;
    if (url === this.ultimaUrl) return;
    this.ultimaUrl = url;
    this.iframeCarregando = true;
    this.iframeSrc = this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  aoCarregarIframe(): void {
    this.iframeCarregando = false;
  }

  /** Pede à página dentro do iframe para buscar os dados de novo (sem recarregar tudo). */
  recarregarIframe(): void {
    this.frame?.nativeElement.contentWindow?.postMessage(
      { origem: 'painel', tipo: 'recarregar' },
      window.location.origin,
    );
  }

  /** Mensagens que a página do cardápio manda quando o dono clica nela (modo edição). */
  @HostListener('window:message', ['$event'])
  aoReceberMensagem(e: MessageEvent): void {
    const janela = this.frame?.nativeElement.contentWindow;
    if (!janela || e.source !== janela || e.origin !== window.location.origin) return;
    const d = e.data;
    if (d?.origem !== 'cardapio-preview') return;

    switch (d.tipo) {
      case 'editar-produto':
        this.editarProduto(String(d.id));
        break;
      case 'novo-produto':
        this.novoProduto(typeof d.categoria === 'string' ? d.categoria : '');
        break;
      case 'editar-capa':
        this.inputBanner?.nativeElement.click();
        break;
      case 'editar-logo':
        this.inputLogo?.nativeElement.click();
        break;
    }
  }

  // ------------------------------------------------------------------
  // Produtos (editor visual)
  // ------------------------------------------------------------------
  editarProduto(id: string): void {
    const abrir = () => {
      const p = this.produtos.find((x) => x._id === id);
      if (!p) {
        this.aviso('Produto não encontrado. Recarregue a página e tente de novo.');
        return;
      }
      this.produtoEmEdicao = p;
      this.categoriaInicial = '';
      this.editorAberto = true;
    };
    if (this.produtos.some((x) => x._id === id)) abrir();
    else this.carregarProdutos(abrir); // cadastrado em outra aba: busca de novo
  }

  novoProduto(categoria = ''): void {
    this.produtoEmEdicao = null;
    this.categoriaInicial = categoria;
    this.editorAberto = true;
  }

  aoSalvarProduto(): void {
    this.editorAberto = false;
    this.carregarProdutos();
    this.recarregarIframe();
  }

  // ------------------------------------------------------------------
  // Configuração
  // ------------------------------------------------------------------
  /** Chave Pix nunca tem espaço: tira na hora, inclusive quando a pessoa cola. */
  onChavePix(valor: string): void {
    this.config.chavePix = valor.replace(/\s/g, '');
    delete this.erros['chavePix'];
  }

  onSlug(valor: string): void {
    this.config.slug = valor
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-/, '')
      .slice(0, 50);
    delete this.erros['slug'];
  }

  async salvar(): Promise<void> {
    if (this.salvando || !this.alterado) return;
    this.erros = {};

    const slugMudou =
      this.config.slug !== this.original.slug && !!this.original.slug;
    if (slugMudou) {
      const r = await Swal.fire({
        ...SWAL_BASE,
        icon: 'warning',
        title: 'Trocar o endereço?',
        text: 'O link antigo vai parar de funcionar. Se você já colocou na bio do Instagram ou do WhatsApp, vai precisar trocar lá também.',
        showCancelButton: true,
        confirmButtonText: 'Trocar mesmo assim',
        cancelButtonText: 'Voltar',
        confirmButtonColor: '#4f8cff',
      });
      if (!r.isConfirmed) return;
    }

    const corpo: Record<string, unknown> = {
      ativo: this.config.ativo,
      tagline: this.config.tagline,
      taxaEntrega: Number(this.config.taxaEntrega) || 0,
      pedidoMinimo: Number(this.config.pedidoMinimo) || 0,
      tempoEntrega: this.config.tempoEntrega,
      endereco: this.config.endereco,
      chavePix: this.config.chavePix,
    };
    if (this.config.slug) corpo['slug'] = this.config.slug;

    this.salvando = true;
    this.http
      .put<{ ok: boolean; config: ConfigCardapio }>('/api/cardapio-web/config', corpo)
      .subscribe({
        next: (res) => {
          this.salvando = false;
          this.config = { ...res.config };
          this.original = { ...res.config };

          // se a URL do iframe mudou ele recarrega sozinho; senão pede os dados de novo
          const antes = this.ultimaUrl;
          this.atualizarIframe();
          if (this.ultimaUrl === antes) this.recarregarIframe();

          Swal.fire({
            ...SWAL_BASE,
            icon: 'success',
            title: 'Salvo!',
            timer: 1200,
            showConfirmButton: false,
          });
        },
        error: (err) => {
          this.salvando = false;
          this.mostrarErro(err);
        },
      });
  }

  descartar(): void {
    this.config = { ...this.original };
    this.erros = {};
  }

  // ------------------------------------------------------------------
  // Upload de logo e capa (também acionado pelos botões dentro do cardápio)
  // ------------------------------------------------------------------
  escolherArquivo(event: Event, tipo: 'logo' | 'banner'): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!TIPOS_OK.includes(file.type)) {
      this.aviso('Formato não permitido. Use JPG, PNG ou WebP.');
      return;
    }
    if (file.size > TAMANHO_MAXIMO) {
      this.aviso('Imagem muito grande. O máximo é 5 MB.');
      return;
    }

    const form = new FormData();
    form.append(tipo, file);
    this.enviando = tipo;
    this.http
      .post<{ ok: boolean; url: string }>(`/api/cardapio-web/${tipo}`, form)
      .subscribe({
        next: (res) => {
          this.enviando = null;
          if (tipo === 'logo') {
            this.config.logoUrl = res.url;
            this.original.logoUrl = res.url;
          } else {
            this.config.bannerUrl = res.url;
            this.original.bannerUrl = res.url;
          }
          this.recarregarIframe();
        },
        error: (err) => {
          this.enviando = null;
          this.mostrarErro(err);
        },
      });
  }

  // ------------------------------------------------------------------
  // Link
  // ------------------------------------------------------------------
  async copiarLink(): Promise<void> {
    if (!this.linkPublico) return;
    try {
      await navigator.clipboard.writeText(this.linkPublico);
      Swal.fire({
        ...SWAL_BASE,
        icon: 'success',
        title: 'Link copiado!',
        timer: 1200,
        showConfirmButton: false,
      });
    } catch {
      this.aviso('Não consegui copiar. Selecione o link e copie manualmente.');
    }
  }

  abrirEmNovaAba(): void {
    if (this.linkPublico) window.open(this.linkPublico, '_blank', 'noopener');
  }

  // ------------------------------------------------------------------
  // Erros
  // ------------------------------------------------------------------
  private mostrarErro(err: any): void {
    const e = err?.error?.erro;
    if (e && typeof e === 'object') {
      for (const k of Object.keys(e)) {
        this.erros[k] = Array.isArray(e[k]) ? e[k][0] : String(e[k]);
      }
      this.painelAberto = true; // o erro é de um campo do painel
      return;
    }
    if (err?.status === 403) {
      this.bloqueado = true;
      return;
    }
    this.aviso(
      err?.error?.msg || (typeof e === 'string' ? e : 'Algo deu errado. Tente de novo.'),
    );
  }

  private aviso(texto: string): void {
    Swal.fire({
      ...SWAL_BASE,
      icon: 'error',
      title: 'Ops',
      text: texto,
      confirmButtonColor: '#4f8cff',
    });
  }
}