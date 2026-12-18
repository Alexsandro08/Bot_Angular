import {
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnInit,
  Output,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';
import {
  ProdutosService,
  Produto,
  GrupoProduto,
  CATEGORIAS_PRODUTO,
} from '../../../../services/produtos.service';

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

/**
 * Formulário de produto num modal só, usado pela tela Produtos e pelo editor
 * visual do Cardápio Web. Quem o abre decide o que fazer depois de salvar.
 */
@Component({
  selector: 'app-produto-editor',
  standalone: false,
  templateUrl: './produto-editor.component.html',
  styleUrl: './produto-editor.component.scss',
})
export class ProdutoEditorComponent implements OnInit {
  /** null = produto novo */
  @Input() produto: Produto | null = null;
  /** Nome da categoria já selecionada num produto novo (vem do "+ Novo produto" de cada seção) */
  @Input() categoriaInicial = '';
  /** Plano Pro: libera a seção "Cardápio Web" (fotos, ingredientes, opções...) */
  @Input() temCardapioWeb = false;

  @Output() salvo = new EventEmitter<Produto | undefined>();
  @Output() fechar = new EventEmitter<void>();

  editando = false;
  salvando = false;
  enviandoFoto = false;
  novoIngrediente = '';

  categorias: string[] = [...CATEGORIAS_PRODUTO];

  readonly limiteFotos = LIMITE_FOTOS;
  readonly limiteGrupos = LIMITE_GRUPOS;
  readonly limiteOpcoes = LIMITE_OPCOES;

  form: Partial<Produto> = this.formVazio('');
  extras: ExtrasForm = this.extrasVazios();

  constructor(private produtosService: ProdutosService) {}

  ngOnInit(): void {
    const p = this.produto;
    this.editando = !!p?._id;

    if (p) {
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
          // cópia profunda, com os _id: o id de grupo/opção não muda ao salvar
          grupos: JSON.parse(JSON.stringify(p.grupos ?? [])),
          destaque: p.destaque === true,
          ordem: p.ordem ?? 0,
        };
      }
    } else {
      this.form = this.formVazio(this.categoriaInicial);
    }

    // categoria que não está na lista fixa (ex.: "Outros") não pode ficar em branco no select
    const cat = this.form.categoria;
    if (cat && !this.categorias.includes(cat)) this.categorias.push(cat);
  }

  @HostListener('document:keydown.escape')
  aoApertarEsc(): void {
    if (Swal.isVisible() || this.salvando || this.enviandoFoto) return;
    this.fechar.emit();
  }

  private formVazio(categoria: string): Partial<Produto> {
    return {
      nome: '',
      preco: 0,
      quantidade: 0,
      status: 'Disponível',
      categoria,
      tempoPreparo: 0,
      descricao: '',
    };
  }

  private extrasVazios(): ExtrasForm {
    return { fotos: [], ingredientes: [], grupos: [], destaque: false, ordem: 0 };
  }

  // ------------------------------------------------------------------
  // Salvar
  // ------------------------------------------------------------------
  salvar(): void {
    if (this.salvando) return;

    // Plano Básico: o corpo é o mesmo de sempre (sem os campos extras).
    // Assim, quem caiu do Pro edita nome/preço sem perder fotos e opções.
    const corpo: Partial<Produto> = { ...this.form };

    if (this.temCardapioWeb) {
      const problema = this.validarExtras();
      if (problema) {
        this.aviso('Confira os dados', problema);
        return;
      }
      Object.assign(corpo, this.extrasParaEnvio());
    }

    const obs =
      this.editando && this.produto?._id
        ? this.produtosService.editar(this.produto._id, corpo)
        : this.produtosService.adicionar(corpo);

    this.salvando = true;
    obs.subscribe({
      next: (res: any) => {
        this.salvando = false;
        if (res.ok) {
          Swal.fire({
            title: 'Salvo!',
            icon: 'success',
            timer: 1200,
            showConfirmButton: false,
          });
          this.salvo.emit(res.produto);
        }
      },
      error: (err: any) => {
        this.salvando = false;
        // Backend retorna { erro: { campo: ["mensagem"] } } (400/409)
        // ou { erro: "mensagem" } (403, plano não inclui).
        const bruto = err?.error?.erro;
        let mensagem = 'Não foi possível salvar o produto. Tente novamente.';
        if (typeof bruto === 'string') {
          mensagem = bruto;
        } else if (bruto && typeof bruto === 'object') {
          mensagem =
            (Object.values(bruto as Record<string, string[]>)[0] as string[])?.[0] ||
            mensagem;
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

  // ------------------------------------------------------------------
  // Fotos
  // ------------------------------------------------------------------
  async onFotos(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const arquivos = Array.from(input.files ?? []);
    input.value = '';
    if (!arquivos.length || this.enviandoFoto) return;

    const vagas = LIMITE_FOTOS - this.extras.fotos.length;
    if (vagas <= 0) {
      this.aviso('Atenção', `O limite é de ${LIMITE_FOTOS} fotos por produto.`);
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
          const res = await firstValueFrom(this.produtosService.enviarFoto(file));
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
    if (avisos.length) this.aviso('Atenção', avisos.join('\n'));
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
  // Ingredientes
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
  // Grupos de opções e adicionais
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
      if (max < 1) return `O máximo do grupo "${titulo}" deve ser pelo menos 1.`;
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

  private aviso(titulo: string, texto: string): void {
    Swal.fire({
      title: titulo,
      text: texto,
      icon: 'warning',
      confirmButtonText: 'Ok',
    });
  }
}