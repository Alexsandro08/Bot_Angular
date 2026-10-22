import { Component, OnInit } from '@angular/core';
import {
  CheckoutApiService,
  PlanoTipo,
  PrecosPlanos,
} from '../../../cadastro/services/checkout-api.service';

interface IniciarCheckoutResponse {
  checkoutUrl: string;
}

interface Plan {
  tipo?: PlanoTipo; // ausente = plano sem checkout automático (ex: Enterprise, sob consulta)
  name: string;
  desc: string;
  price?: string;
  priceSuffix?: string;
  consult?: string;
  features: string[];
  featured?: boolean;
  badge?: string;
  ctaLabel: string;
  ctaStyle: 'primary' | 'outline';
  contatoUrl?: string; // usado quando não há checkout (ex: WhatsApp/e-mail comercial)
}

@Component({
  selector: 'app-plans',
  standalone: false,
  templateUrl: './plans.component.html',
  styleUrl: './plans.component.scss',
})
export class PlansComponent implements OnInit {
  plans: Plan[] = [
    {
      tipo: 'basico',
      name: 'Starter',
      desc: 'Ideal para quem está começando',
      priceSuffix: '/mês',
      features: [
        'Pedidos via WhatsApp',
        'IA Inteligente',
        'Cardápio Digital',
        'Até 1.000 pedidos/mês',
        'Suporte por e-mail',
      ],
      ctaLabel: 'Começar grátis',
      ctaStyle: 'outline',
    },
    {
      tipo: 'pro',
      name: 'Pro',
      desc: 'Para restaurantes em crescimento',
      priceSuffix: '/mês',
      featured: true,
      badge: 'MAIS ESCOLHIDO',
      features: [
        'Tudo do plano Starter',
        'Relatórios e Dashboards',
        'Promoções e Cupons',
        'Até 5.000 pedidos/mês',
        'Suporte prioritário',
      ],
      ctaLabel: 'Começar grátis',
      ctaStyle: 'primary',
    },
    {
      name: 'Enterprise',
      desc: 'Para grandes operações',
      consult: 'Sob consulta',
      features: [
        'Tudo do plano Pro',
        'Pedidos ilimitados',
        'Integrações personalizadas',
        'Gerente de conta dedicado',
        'SLA e suporte 24/7',
      ],
      ctaLabel: 'Falar com especialista',
      ctaStyle: 'outline',
      contatoUrl:
        'https://wa.me/5500000000000?text=Quero%20saber%20mais%20sobre%20o%20plano%20Enterprise',
    },
  ];

  carregandoPrecos = true;

  /** Plano com o modal de e-mail aberto no momento (null = modal fechado) */
  planoSelecionado: Plan | null = null;
  email = '';
  enviando = false;
  erro = '';

  constructor(private checkoutApi: CheckoutApiService) {}
    ngOnInit(): void {
      this.checkoutApi.obterPrecos().subscribe({
        next: (precos: PrecosPlanos) => {
          const basico = this.plans.find((p) => p.tipo === 'basico');
          const pro = this.plans.find((p) => p.tipo === 'pro');
          if (basico) basico.price = this.formatarPreco(precos.basico.preco);
          if (pro) pro.price = this.formatarPreco(precos.pro.preco);
          this.carregandoPrecos = false;
        },
        error: () => {
          // fallback silencioso: mantém o card sem preço visível em vez de travar a página
          this.carregandoPrecos = false;
        },
      });
    }

  private formatarPreco(valor: number): string {
    return `R$ ${valor.toFixed(2).replace('.', ',')}`;
  }

  onCtaClick(plan: Plan): void {
    if (!plan.tipo) {
      // Enterprise ou qualquer plano futuro sem checkout: só direciona pro contato
      if (plan.contatoUrl) {
        window.open(plan.contatoUrl, '_blank');
      }
      return;
    }

    this.email = '';
    this.erro = '';
    this.planoSelecionado = plan;
  }

  fecharModal(): void {
    if (this.enviando) {
      return; // evita fechar no meio de uma requisição em andamento
    }
    this.planoSelecionado = null;
    this.erro = '';
  }

  confirmarEmail(): void {
    if (!this.planoSelecionado?.tipo) {
      return;
    }

    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email);
    if (!emailValido) {
      this.erro = 'Informe um e-mail válido para continuar.';
      return;
    }

    this.enviando = true;
    this.erro = '';

    this.checkoutApi.iniciar(this.planoSelecionado.tipo, this.email).subscribe({
      next: (res: IniciarCheckoutResponse) => {
        window.location.href = res.checkoutUrl;
      },
      error: () => {
        this.enviando = false;
        this.erro =
          'Não foi possível iniciar o pagamento. Tente novamente em instantes.';
      },
    });
  }
}
