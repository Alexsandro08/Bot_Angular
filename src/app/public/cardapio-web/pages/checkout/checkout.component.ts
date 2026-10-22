import { Component, DestroyRef, ElementRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { startWith } from 'rxjs/operators';
import {
  FormaPagamento, ItemCarrinho, RestaurantePublico, TipoEntrega,
} from '../../models/cardapio.models';
import { CardapioApiService } from '../../services/cardapio-api.service';
import { CarrinhoService } from '../../services/carrinho.service';
import { formatarBRL } from '../../utils/moeda';
import { slugDaRota } from '../../utils/slug-da-rota';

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

  r: RestaurantePublico | null = null;
  carregando = true;
  itens: ItemCarrinho[] = [];

  etapa: 'formulario' | 'enviado' = 'formulario';
  enviadoComo: FormaPagamento = 'pix';
  enviando = false;
  copiado = false;
  falhaAoCopiar = false;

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
    const slug = slugDaRota(this.route);
    this.carrinho.iniciar(slug);

    this.carrinho.itens$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(itens => (this.itens = itens));

    this.api
      .obter(slug)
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

  async copiarChave(): Promise<void> {
    if (!this.r) return;
    this.falhaAoCopiar = false;
    try {
      await navigator.clipboard.writeText(this.r.chavePix);
      this.copiado = true;
      setTimeout(() => (this.copiado = false), 2200);
    } catch {
      this.falhaAoCopiar = true; // sem permissão de área de transferência
    }
  }

  enviar(): void {
    if (!this.r || this.enviando || !this.itens.length || this.abaixoDoMinimo) return;

    this.form.markAllAsTouched();
    if (this.form.invalid) {
      setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('input.ng-invalid')?.focus());
      return;
    }

    const forma = this.pagamento;
    if (forma === 'pix') {
      // TODO(ligar): antes de abrir o WhatsApp, registrar o pedido no backend como
      // "aguardando comprovante" para o bot casar o comprovante com o pedido.
      window.open(this.linkWhatsapp(), '_blank', 'noopener');
      this.concluir(forma);
      return;
    }

    // TODO(ligar): POST /api/public/cardapio/:slug/pedidos (dinheiro/cartão).
    // O backend recalcula o total com os preços do banco; o total daqui é só visual.
    this.enviando = true;
    setTimeout(() => {
      this.enviando = false;
      this.concluir(forma);
    }, 700);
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

  private linkWhatsapp(): string {
    return `https://wa.me/${this.r!.whatsapp}?text=${encodeURIComponent(this.montarMensagem())}`;
  }

  // TODO(ligar): este texto precisa ter um formato fixo que o bot saiba ler.
  private montarMensagem(): string {
    const v = this.form.getRawValue();
    const linhas: string[] = ['Olá! Quero fazer um pedido pelo cardápio.', '', '*Itens*'];

    for (const i of this.itens) {
      linhas.push(`${i.quantidade}x ${i.produto.nome} - ${formatarBRL(i.precoUnitarioCentavos * i.quantidade)}`);
      for (const o of i.opcoes) {
        linhas.push(`   + ${o.quantidade > 1 ? `${o.quantidade}x ` : ''}${o.nome} (${o.grupoTitulo})`);
      }
      if (i.removidos.length) linhas.push(`   Sem: ${i.removidos.join(', ')}`);
      if (i.observacao) linhas.push(`   Obs.: ${i.observacao}`);
    }

    linhas.push('', `Subtotal: ${formatarBRL(this.subtotal)}`);
    if (this.tipo === 'entrega') linhas.push(`Entrega: ${formatarBRL(this.taxa)}`);
    linhas.push(`*Total: ${formatarBRL(this.total)}*`, '', `*Cliente:* ${v.nome} (${v.telefone})`);

    if (this.tipo === 'entrega') {
      const compl = v.complemento ? ` (${v.complemento})` : '';
      linhas.push(`*Entrega em:* ${v.rua}, ${v.numero} - ${v.bairro}${compl}`);
    } else {
      linhas.push('*Retirada no local*');
    }

    linhas.push('*Pagamento:* Pix (comprovante em anexo)');
    return linhas.join('\n');
  }
}