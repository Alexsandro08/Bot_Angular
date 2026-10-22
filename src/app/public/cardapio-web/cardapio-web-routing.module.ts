import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CardapioPublicoComponent } from './pages/cardapio-publico/cardapio-publico.component';
import { CheckoutComponent } from './pages/checkout/checkout.component';

// Montado em app-routing como: { path: 'cardapio/:slug', loadChildren: ... }
const routes: Routes = [
  { path: '', component: CardapioPublicoComponent },
  { path: 'checkout', component: CheckoutComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CardapioWebRoutingModule {}
