import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { startWith } from 'rxjs/operators';
import {
  FormaPagamento, ItemCarrinho, PedidoRequest, PedidoResposta, RestaurantePublico, TipoEntrega,
} from '../../models/cardapio.models';
import { CardapioApiService } from '../../services/cardapio-api.service';
import { CarrinhoService } from '../../services/carrinho.service';
import { slugDaRota } from '../../../../utils/slug-da-rota';

/** Aceita (83) 99999-9999, 83999999999 etc.: só confere se tem 10 ou 11 dígitos. */
function telefoneValido(c: AbstractControl): ValidationErrors | null {
  const digitos = String(c.value ?? '').replace(/\D/g, '');
  return digitos.length === 10 || digitos.length === 11 ? null : { telefone: true };
}

@Component({
  selector: 'app-checkout',
  standalone: false,
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.scss',
})
export class CheckoutComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(CardapioApiService);
  private readonly carrinho = inject(CarrinhoService);
  private readonly titulo = inject(Title);
  private readonly fb = inject(FormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  private slug = '';

  r: RestaurantePublico | null = null;
  carregando = true;
  itens: ItemCarrinho[] = [];

  etapa: 'formulario' | 'enviado' = 'formulario';
  enviadoComo: FormaPagamento = 'pix';
  enviando = false;
  /** mensagem de erro do envio (vem do servidor quando possível) */
  erroEnvio = '';
  /** resposta do servidor: número do pedido e totais oficiais */
  resposta: PedidoResposta | null = null;
  /** telefone digitado, guardado para a tela de confirmação */
  telefoneEnviado = '';

  readonly form = this.fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.minLength(2)]],
    telefone: ['', [Validators.required, telefoneValido]],
    tipo: ['entrega' as TipoEntrega],
    rua: [''],
    numero: [''],
    bairro: [''],
    complemento: [''],
    pagamento: ['pix' as FormaPagamento],
    troco: [''],
  });

  ngOnInit(): void {
    this.slug = slugDaRota(this.route);
    this.carrinho.iniciar(this.slug);

    this.carrinho.itens$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(itens => (this.itens = itens));

    this.api
      .obter(this.slug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: r => {
          this.r = r;
          // sem chave Pix cadastrada, a opção Pix não existe para esse restaurante
          if (!r.chavePix && this.form.controls.pagamento.value === 'pix') {
            this.form.controls.pagamento.setValue('cartao');
          }
          this.titulo.setTitle(`Finalizar pedido | ${r.nome}`);
          this.carregando = false;
        },
        error: () => (this.carregando = false),
      });

    // Endereço só é obrigatório quando o pedido é para entrega
    this.form.controls.tipo.valueChanges
      .pipe(startWith(this.form.controls.tipo.value), takeUntilDestroyed(this.destroyRef))
      .subscribe(tipo => this.ajustarEndereco(tipo));
  }

  // ==== valores derivados ====

  get tipo(): TipoEntrega { return this.form.controls.tipo.value; }
  get pagamento(): FormaPagamento { return this.form.controls.pagamento.value; }
  get momento(): string { return this.tipo === 'entrega' ? 'entrega' : 'retirada'; }

  get subtotal(): number {
    return this.itens.reduce((s, i) => s + i.precoUnitarioCentavos * i.quantidade, 0);
  }
  get taxa(): number {
    return this.tipo === 'entrega' ? (this.r?.taxaEntregaCentavos ?? 0) : 0;
  }
  get total(): number { return this.subtotal + this.taxa; }
  get abaixoDoMinimo(): boolean {
    return !!this.r && this.subtotal < this.r.pedidoMinimoCentavos;
  }

  /** Linha de endereço do resumo; some o "undefined" enquanto a pessoa ainda não digitou. */
  get enderecoResumo(): string {
    const { rua, numero, bairro } = this.form.getRawValue();
    if (!rua) return 'Informe o endereço de entrega';
    return [numero ? `${rua}, ${numero}` : rua, bairro].filter(Boolean).join(' - ');
  }

  /** Sem isso o *ngFor recria a linha a cada clique no +/- e o botão perde o foco. */
  trackPorChave(_: number, item: ItemCarrinho): string {
    return item.chave;
  }

  nomesOpcoes(item: ItemCarrinho): string {
    return item.opcoes.map(o => (o.quantidade > 1 ? `${o.quantidade}x ` : '') + o.nome).join(', ');
  }

  invalido(campo: 'nome' | 'telefone' | 'rua' | 'numero' | 'bairro'): boolean {
    const c = this.form.controls[campo];
    return c.invalid && c.touched;
  }

  // ==== ações ====

  alterar(chave: string, delta: number): void {
    this.carrinho.alterarQuantidade(chave, delta);
  }

  enviar(): void {
    if (!this.r || this.enviando || !this.itens.length || this.abaixoDoMinimo) return;

    this.erroEnvio = '';
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('input.ng-invalid')?.focus());
      return;
    }

    const troco = this.trocoNumerico();
    if (troco === null) {
      this.erroEnvio = 'Valor do troco inválido. Digite só o valor, por exemplo 50.';
      return;
    }

    const forma = this.pagamento;
    const corpo = this.montarCorpo(troco);

    this.enviando = true;
    this.api
      .criarPedido(this.slug, corpo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.enviando = false;
          this.resposta = res;
          this.telefoneEnviado = this.form.controls.telefone.value;
          this.concluir(forma);
        },
        error: (e: HttpErrorResponse) => {
          this.enviando = false;
          this.erroEnvio = this.mensagemDeErro(e);
        },
      });
  }

  // ==== internos ====

  private concluir(forma: FormaPagamento): void {
    this.enviadoComo = forma;
    this.etapa = 'enviado';
    this.carrinho.limpar();
    window.scrollTo(0, 0);
  }

  private ajustarEndereco(tipo: TipoEntrega): void {
    for (const campo of ['rua', 'numero', 'bairro'] as const) {
      const c = this.form.controls[campo];
      if (tipo === 'entrega') c.setValidators(Validators.required);
      else c.clearValidators();
      c.updateValueAndValidity({ emitEvent: false });
    }
  }

  /**
   * undefined = sem troco (não é dinheiro ou campo vazio)
   * null      = valor digitado inválido
   * number    = reais
   */
  private trocoNumerico(): number | undefined | null {
    if (this.pagamento !== 'dinheiro') return undefined;
    const bruto = this.form.controls.troco.value.replace(/R\$|\s/gi, '');
    if (!bruto) return undefined;
    const n = Number(bruto.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  /** Só ESCOLHAS: o servidor ignora qualquer preço e recalcula tudo pelo banco. */
  private montarCorpo(troco: number | undefined): PedidoRequest {
    const v = this.form.getRawValue();
    const entrega = v.tipo === 'entrega';

    return {
      cliente: { nome: v.nome.trim(), whatsapp: v.telefone },
      entrega: entrega
        ? {
            tipo: 'entrega',
            rua: v.rua.trim(),
            numero: v.numero.trim(),
            bairro: v.bairro.trim(),
            ...(v.complemento.trim() ? { complemento: v.complemento.trim() } : {}),
          }
        : { tipo: 'retirada' },
      pagamento: {
        forma: v.pagamento,
        ...(troco !== undefined ? { trocoPara: troco } : {}),
      },
      itens: this.itens.map(i => ({
        produtoId: i.produto.id,
        quantidade: i.quantidade,
        ...(i.observacao ? { observacao: i.observacao.slice(0, 200) } : {}),
        ...(i.removidos.length ? { removidos: i.removidos } : {}),
        ...(i.opcoes.length
          ? {
              opcoes: i.opcoes.map(o => ({
                grupoId: o.grupoId,
                opcaoId: o.opcaoId,
                quantidade: o.quantidade,
              })),
            }
          : {}),
      })),
    };
  }

  private mensagemDeErro(e: HttpErrorResponse): string {
    if (e.status === 0) {
      return 'Sem conexão com o servidor. Verifique sua internet e tente de novo.';
    }
    const msg = e.error?.erro;
    if (typeof msg === 'string' && msg) return msg;
    return 'Não foi possível enviar o pedido. Tente novamente em instantes.';
  }
}