import {
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
  HostListener,
} from '@angular/core';
import { firstValueFrom, Subscription } from 'rxjs';
import {
  ProdutosService,
  Produto,
  GrupoProduto,
} from '../../../../services/produtos.service';
import { AuthService } from '../../../../services/auth.service';
import { TourService } from '../../../../services/tour.service';
import { planoPro } from '../../../../utils/Plano';
import { ImportarProdutosService } from '../../../../services/importar-produtos.service';

import Swal from 'sweetalert2';

const CATEGORIAS = [
  'Lanches',
  'Bebidas',
  'Sobremesas',
  'Acompanhamentos',
  'Combos',
];

// Mesmos limites do backend (produtoCardapio.validator.ts)
const LIMITE_FOTOS = 5;
const LIMITE_INGREDIENTES = 20;
const LIMITE_GRUPOS = 10;
const LIMITE_OPCOES = 20;

const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANHO_MAXIMO_FOTO = 5 * 1024 * 1024;

interface ExtrasForm {
  fotos: string[];
  ingredientes: string[];
  grupos: GrupoProduto[];
  destaque: boolean;
  ordem: number;
}

@Component({
  selector: 'app-produtos',
  standalone: false,
  templateUrl: './produtos.component.html',
  styleUrl: './produtos.component.scss',
})
export class ProdutosComponent implements OnInit, AfterViewInit, OnDestroy {
  private tokenSub?: Subscription;

  produtos: Produto[] = [];
  modalAberto = false;
  editando = false;
  filtroCategoria = '';
  busca = '';
  indexAtual: string | null = null;
  categorias = CATEGORIAS;
  // dropdown
  dropdownAberto = false;
  // plano Pro: libera a seção "Cardápio Web" no modal
  temCardapioWeb = false;
  carregando = true;

  readonly limiteFotos = LIMITE_FOTOS;
  readonly limiteGrupos = LIMITE_GRUPOS;
  readonly limiteOpcoes = LIMITE_OPCOES;

  form: Partial<Produto> = {
    nome: '',
    preco: 0,
    quantidade: 0,
    status: 'Disponível',
    categoria: '',
    tempoPreparo: 0,
    descricao: '',
  };

  extras: ExtrasForm = this.extrasVazios();
  novoIngrediente = '';
  enviandoFoto = false;

  constructor(
    private produtosService: ProdutosService,
    private auth: AuthService,
    private tourService: TourService,
    private importar: ImportarProdutosService,
  ) {}

  ngAfterViewInit(): void {
    setTimeout(() => this.tourService.verificarEIniciar('produtos'), 800);
  }

  ngOnInit(): void {
    this.carregar();

    this.auth.getMe().subscribe({
      next: (me) => (this.temCardapioWeb = planoPro(me)),
      error: () => (this.temCardapioWeb = false),
    });

    // ✅ recarrega sempre que o token for renovado
    this.tokenSub = this.auth.tokenRenovado$.subscribe(() => {
      this.carregar();
    });
  }

  ngOnDestroy(): void {
    this.tokenSub?.unsubscribe();
  }

  carregar(): void {
    this.produtosService.listar().subscribe({
      next: (p) => {
        this.produtos = p;
        this.carregando = false;
      },
      error: () => {
        this.carregando = false;
      },
    });
  }

  importarDoCardapio(): void {
    this.importar.abrir().then((criados) => {
      if (criados > 0) this.carregar();
    });
  }

  private extrasVazios(): ExtrasForm {
    return {
      fotos: [],
      ingredientes: [],
      grupos: [],
      destaque: false,
      ordem: 0,
    };
  }

  abrirModal(id: string | null): void {
    this.indexAtual = id;
    this.editando = id !== null;
    this.novoIngrediente = '';
    this.extras = this.extrasVazios();

    if (id !== null) {
      const p = this.produtos.find((p) => p._id === id);
      if (!p) return;
      this.form = {
        nome: p.nome,
        preco: p.preco,
        quantidade: p.quantidade,
        status: p.status,
        categoria: p.categoria || '',
        tempoPreparo: p.tempoPreparo || 0,
        descricao: p.descricao || '',
      };
      if (this.temCardapioWeb) {
        this.extras = {
          fotos: [...(p.fotos ?? [])],
          ingredientes: [...(p.ingredientes ?? [])],
          // cópia profunda, com os _id: assim o id de grupo/opção não muda ao salvar
          grupos: JSON.parse(JSON.stringify(p.grupos ?? [])),
          destaque: p.destaque === true,
          ordem: p.ordem ?? 0,
        };
      }
    } else {
      this.form = {
        nome: '',
        preco: 0,
        quantidade: 0,
        status: 'Disponível',
        categoria: '',
        tempoPreparo: 0,
        descricao: '',
      };
    }
    this.modalAberto = true;
  }

  salvar(): void {
    // Plano Básico: o corpo é o mesmo de sempre (sem os campos extras).
    // Assim, quem caiu do Pro edita nome/preço sem perder fotos e opções.
    const corpo: Partial<Produto> = { ...this.form };

    if (this.temCardapioWeb) {
      const problema = this.validarExtras();
      if (problema) {
        Swal.fire({
          title: 'Confira os dados',
          text: problema,
          icon: 'warning',
          confirmButtonText: 'Ok',
        });
        return;
      }
      Object.assign(corpo, this.extrasParaEnvio());
    }

    const obs =
      this.editando && this.indexAtual
        ? this.produtosService.editar(this.indexAtual, corpo)
        : this.produtosService.adicionar(corpo);

    obs.subscribe({
      next: (res: any) => {
        if (res.ok) {
          this.fecharModal();
          this.carregar();
          Swal.fire({
            title: 'Salvo!',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false,
          });
        }
      },
      error: (err: any) => {
        // Backend retorna { erro: { campo: ["mensagem"] } } (400/409)
        // ou { erro: "mensagem" } (403, plano não inclui).
        const bruto = err?.error?.erro;
        let mensagem = 'Não foi possível salvar o produto. Tente novamente.';
        if (typeof bruto === 'string') {
          mensagem = bruto;
        } else if (bruto && typeof bruto === 'object') {
          mensagem =
            (
              Object.values(bruto as Record<string, string[]>)[0] as string[]
            )?.[0] || mensagem;
        }

        Swal.fire({
          title: 'Ops!',
          text: mensagem,
          icon: 'error',
          confirmButtonText: 'Entendi',
        });
      },
    });
  }

  fecharModal() {
    this.modalAberto = false;
  }

  deletar(id: string): void {
    Swal.fire({
      title: 'Remover produto?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sim, remover',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff4757',
    }).then((r: any) => {
      if (r.isConfirmed) {
        this.produtosService.deletar(id).subscribe(() => {
          this.carregar();
          Swal.fire({
            title: 'Removido!',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false,
          });
        });
      }
    });
  }

  // ------------------------------------------------------------------
  // Cardápio Web (Pro): fotos
  // ------------------------------------------------------------------
  async onFotos(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const arquivos = Array.from(input.files ?? []);
    input.value = '';
    if (!arquivos.length || this.enviandoFoto) return;

    const vagas = LIMITE_FOTOS - this.extras.fotos.length;
    if (vagas <= 0) {
      this.aviso(`O limite é de ${LIMITE_FOTOS} fotos por produto.`);
      return;
    }

    const avisos: string[] = [];
    if (arquivos.length > vagas) {
      avisos.push(`Só cabem mais ${vagas} foto(s); as outras foram ignoradas.`);
    }

    this.enviandoFoto = true;
    try {
      for (const file of arquivos.slice(0, vagas)) {
        if (!TIPOS_FOTO.includes(file.type)) {
          avisos.push(`"${file.name}": use JPG, PNG ou WebP.`);
          continue;
        }
        if (file.size > TAMANHO_MAXIMO_FOTO) {
          avisos.push(`"${file.name}": passa de 5 MB.`);
          continue;
        }
        try {
          const res = await firstValueFrom(
            this.produtosService.enviarFoto(file),
          );
          this.extras.fotos.push(res.url);
        } catch (err: any) {
          avisos.push(
            `"${file.name}": ${err?.error?.msg || err?.error?.erro || 'não foi possível enviar.'}`,
          );
        }
      }
    } finally {
      this.enviandoFoto = false;
    }
    if (avisos.length) this.aviso(avisos.join('\n'));
  }

  removerFoto(i: number): void {
    this.extras.fotos.splice(i, 1);
  }

  /** A primeira foto é a capa do card no cardápio. */
  tornarCapa(i: number): void {
    const [foto] = this.extras.fotos.splice(i, 1);
    this.extras.fotos.unshift(foto);
  }

  // ------------------------------------------------------------------
  // Cardápio Web (Pro): ingredientes
  // ------------------------------------------------------------------
  adicionarIngrediente(): void {
    const nome = this.novoIngrediente.trim();
    if (!nome) return;
    const repetido = this.extras.ingredientes.some(
      (i) => i.toLowerCase() === nome.toLowerCase(),
    );
    if (!repetido && this.extras.ingredientes.length < LIMITE_INGREDIENTES) {
      this.extras.ingredientes.push(nome);
    }
    this.novoIngrediente = '';
  }

  removerIngrediente(i: number): void {
    this.extras.ingredientes.splice(i, 1);
  }

  // ------------------------------------------------------------------
  // Cardápio Web (Pro): grupos de opções e adicionais
  // ------------------------------------------------------------------
  adicionarGrupo(tipo: 'obrigatorio' | 'adicionais'): void {
    if (this.extras.grupos.length >= LIMITE_GRUPOS) return;
    this.extras.grupos.push(
      tipo === 'obrigatorio'
        ? {
            titulo: '',
            minimo: 1,
            maximo: 1,
            opcoes: [
              { nome: '', preco: 0 },
              { nome: '', preco: 0 },
            ],
          }
        : {
            titulo: 'Adicionais',
            minimo: 0,
            maximo: 3,
            opcoes: [{ nome: '', preco: 0 }],
          },
    );
  }

  removerGrupo(i: number): void {
    this.extras.grupos.splice(i, 1);
  }

  adicionarOpcao(g: GrupoProduto): void {
    if (g.opcoes.length < LIMITE_OPCOES) g.opcoes.push({ nome: '', preco: 0 });
  }

  removerOpcao(g: GrupoProduto, i: number): void {
    if (g.opcoes.length > 1) g.opcoes.splice(i, 1);
  }

  resumoGrupo(g: GrupoProduto): string {
    const min = Number(g.minimo) || 0;
    const max = Number(g.maximo) || 0;
    if (min >= 1 && min === max) {
      return `Obrigatório: o cliente escolhe ${max === 1 ? '1 opção' : max + ' opções'}`;
    }
    if (min >= 1) return `Obrigatório: de ${min} a ${max}`;
    return `Opcional: até ${max}`;
  }

  /** Devolve a mensagem do primeiro problema, ou null se está tudo certo. */
  private validarExtras(): string | null {
    const titulos = new Set<string>();
    for (const g of this.extras.grupos) {
      const titulo = g.titulo?.trim();
      if (!titulo) return 'Dê um título a todos os grupos de opções.';
      if (titulos.has(titulo.toLowerCase())) {
        return `Há dois grupos com o título "${titulo}".`;
      }
      titulos.add(titulo.toLowerCase());

      if (g.opcoes.some((o) => !o.nome?.trim())) {
        return `Preencha o nome de todas as opções do grupo "${titulo}".`;
      }
      const nomes = g.opcoes.map((o) => o.nome.trim().toLowerCase());
      if (new Set(nomes).size !== nomes.length) {
        return `O grupo "${titulo}" tem opções com o mesmo nome.`;
      }
      const min = Number(g.minimo) || 0;
      const max = Number(g.maximo) || 0;
      if (max < 1)
        return `O máximo do grupo "${titulo}" deve ser pelo menos 1.`;
      if (min > max) {
        return `No grupo "${titulo}", o mínimo não pode ser maior que o máximo.`;
      }
    }
    return null;
  }

  private extrasParaEnvio(): Partial<Produto> {
    return {
      fotos: this.extras.fotos,
      ingredientes: this.extras.ingredientes,
      grupos: this.extras.grupos.map((g) => ({
        ...(g._id ? { _id: g._id } : {}),
        titulo: g.titulo.trim(),
        minimo: Number(g.minimo) || 0,
        maximo: Number(g.maximo) || 1,
        opcoes: g.opcoes.map((o) => ({
          ...(o._id ? { _id: o._id } : {}),
          nome: o.nome.trim(),
          preco: Number(o.preco) || 0,
        })),
      })),
      destaque: this.extras.destaque,
      ordem: Math.max(0, Math.floor(Number(this.extras.ordem) || 0)),
    };
  }

  private aviso(texto: string): void {
    Swal.fire({
      title: 'Atenção',
      text: texto,
      icon: 'warning',
      confirmButtonText: 'Ok',
    });
  }

  // filtro + busca

  normalizar(texto: string): string {
    return texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[-\s]/g, '');
  }

  get produtosFiltrados() {
    return this.produtos.filter((p) => {
      const nomeProduto = this.normalizar(p.nome);
      const busca = this.normalizar(this.busca || '');

      const matchBusca = nomeProduto.includes(busca);

      const matchCategoria =
        !this.filtroCategoria || p.categoria === this.filtroCategoria;

      return matchBusca && matchCategoria;
    });
  }

  // dropdown
  toggleDropdown() {
    this.dropdownAberto = !this.dropdownAberto;
  }

  selecionarCategoria(cat: string) {
    this.filtroCategoria = cat;
    this.dropdownAberto = false;
  }

  @HostListener('document:click', ['$event'])
  clickOutside(event: Event) {
    const element = event.target as HTMLElement;

    if (!element.closest('.dropdown')) {
      this.dropdownAberto = false;
    }
  }
}
