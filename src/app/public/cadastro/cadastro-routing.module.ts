import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DadosRestauranteComponent } from './pages/dados-restaurante/dados-restaurante.component';
import { CardapioComponent } from './pages/cardapio/cardapio.component';
import { ConfirmacaoComponent } from './pages/confirmacao/confirmacao.component';
import { OnboardingGuard } from './guards/onboarding.guard';

const routes: Routes = [
  { path: '', redirectTo: 'dados-restaurante', pathMatch: 'full' },
  {
    path: 'dados-restaurante',
    component: DadosRestauranteComponent,
    canActivate: [OnboardingGuard],
  },
  {
    path: 'cardapio',
    component: CardapioComponent,
    canActivate: [OnboardingGuard],
  },
  {
    path: 'confirmacao',
    component: ConfirmacaoComponent,
    canActivate: [OnboardingGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CadastroRoutingModule {}