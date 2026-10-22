import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { CadastroRoutingModule } from './cadastro-routing.module';
import { DadosRestauranteComponent } from './pages/dados-restaurante/dados-restaurante.component';
import { CardapioComponent } from './pages/cardapio/cardapio.component';
import { ConfirmacaoComponent } from './pages/confirmacao/confirmacao.component';
import { WizardShellComponent } from './components/wizard-shell/wizard-shell.component';

@NgModule({
  declarations: [
    DadosRestauranteComponent,
    CardapioComponent,
    ConfirmacaoComponent,
    WizardShellComponent,
  ],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    CadastroRoutingModule,
  ],
})
export class CadastroModule {}
