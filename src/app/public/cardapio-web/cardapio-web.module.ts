import { DOCUMENT, CommonModule } from '@angular/common';
import { Inject, NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { CardapioWebRoutingModule } from './cardapio-web-routing.module';
import { BarraCarrinhoComponent } from './components/barra-carrinho/barra-carrinho.component';
import { EsqueletoComponent } from './components/esqueleto/esqueleto.component';
import { IconeComponent } from './components/icone/icone.component';
import { ProdutoCardComponent } from './components/produto-card/produto-card.component';
import { ProdutoModalComponent } from './components/produto-modal/produto-modal.component';
import { CardapioPublicoComponent } from './pages/cardapio-publico/cardapio-publico.component';
import { CheckoutComponent } from './pages/checkout/checkout.component';
import { BrlPipe } from './pipes/brl.pipe';

const URL_FONTE =
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap';

@NgModule({
  declarations: [
    CardapioPublicoComponent,
    CheckoutComponent,
    ProdutoCardComponent,
    ProdutoModalComponent,
    BarraCarrinhoComponent,
    IconeComponent,
    EsqueletoComponent,
    BrlPipe,
  ],
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, CardapioWebRoutingModule],
})
export class CardapioWebModule {
  /** A fonte só carrega quando alguém abre o cardápio (landing e dashboard não pagam por ela). */
  constructor(@Inject(DOCUMENT) doc: Document) {
    if (doc.getElementById('cw-fonte')) return;
    const link = doc.createElement('link');
    link.id = 'cw-fonte';
    link.rel = 'stylesheet';
    link.href = URL_FONTE;
    doc.head.appendChild(link);
  }
}
