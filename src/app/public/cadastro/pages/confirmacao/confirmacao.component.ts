import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { OnboardingApiService } from '../../services/onboarding-api.service';
import { WizardStateService } from '../../services/wizard-state.service';

@Component({
  selector: 'app-confirmacao',
  templateUrl: './confirmacao.component.html',
  styleUrls: ['./confirmacao.component.scss'],
  standalone: false,
})
export class ConfirmacaoComponent {
  finalizando = false;
  concluido = false;
  erro = '';

  constructor(
    public wizard: WizardStateService,
    private api: OnboardingApiService,
    private router: Router,
  ) {}

  confirmar(): void {
    this.finalizando = true;
    this.erro = '';

    this.api.finalizar().subscribe({
      next: () => {
        this.finalizando = false;
        this.concluido = true;
        this.wizard.limpar();
      },
      error: () => {
        this.finalizando = false;
        this.erro = 'Não foi possível concluir o cadastro. Tente novamente.';
      },
    });
  }

  irParaLogin(): void {
    this.router.navigate(['/login']);
  }
}