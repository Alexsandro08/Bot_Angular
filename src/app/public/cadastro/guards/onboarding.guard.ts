import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { switchMap, map, catchError } from 'rxjs/operators';
import { OnboardingApiService } from '../services/onboarding-api.service';
import { CheckoutApiService } from '../services/checkout-api.service';

@Injectable({ providedIn: 'root' })
export class OnboardingGuard implements CanActivate {
  constructor(
    private onboardingApi: OnboardingApiService,
    private checkoutApi: CheckoutApiService,
    private router: Router,
  ) {}

  canActivate(): Observable<boolean> {
    const emailPendente = this.checkoutApi.obterEmailPendente();

    if (emailPendente) {
      return this.checkoutApi.confirmar(emailPendente).pipe(
        switchMap(() => {
          this.checkoutApi.limparEmailPendente();
          return this.verificarStatus();
        }),
        catchError(() => {
          // Confirmação falhou (ex: pagamento ainda não autorizado) —
          // não limpa o email pendente, permite tentar de novo ao recarregar.
          this.router.navigate(['/']);
          return of(false);
        }),
      );
    }

    return this.verificarStatus();
  }

  private verificarStatus(): Observable<boolean> {
    return this.onboardingApi.status().pipe(
      map((status) => {
        if (status.autenticado) return true;
        this.router.navigate(['/']);
        return false;
      }),
      catchError(() => {
        this.router.navigate(['/']);
        return of(false);
      }),
    );
  }
}