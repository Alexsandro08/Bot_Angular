import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';

export type PlanoTipo = 'basico' | 'pro';

interface IniciarCheckoutResponse {
  checkoutUrl: string;
}

interface ConfirmarCheckoutResponse {
  sucesso?: boolean;
  status?: string;
  mensagem?: string;
}

export interface DadosAssinatura {
  planoTipo: PlanoTipo | null;
  assinaturaStatus: string;
  valor: number | null;
  proximoPagamento: string | null;
  expiraEm: string | null;
}

export interface PrecosPlanos {
  basico: { preco: number; trialDias: number };
  pro: { preco: number; trialDias: number };
}

interface CancelarResponse {
  ok: boolean;
  msg: string;
  expira_em: string;
}

const CHECKOUT_EMAIL_KEY = 'lunexia_checkout_email';

@Injectable({
  providedIn: 'root',
})
export class CheckoutApiService {
  private readonly baseUrl = '/api/checkout';

  constructor(private http: HttpClient) {}

  /**
   * O link de checkout do plano no Mercado Pago não preserva query params
   * customizados na volta (back_url é fixo no plano). Por isso guardamos
   * o email aqui, no sessionStorage, para recuperá-lo quando o usuário
   * retornar à tela de cadastro após pagar.
   */
  iniciar(
    planoTipo: PlanoTipo,
    email: string,
  ): Observable<IniciarCheckoutResponse> {
    return this.http
      .post<IniciarCheckoutResponse>(`${this.baseUrl}/iniciar`, {
        planoTipo,
        email,
      })
      .pipe(tap(() => sessionStorage.setItem(CHECKOUT_EMAIL_KEY, email)));
  }

  /**
   * Chamado quando o usuário volta do checkout do Mercado Pago. Confirma
   * o pagamento no backend, que cria o Tenant e seta o cookie httpOnly
   * `cadastro_session` (por isso o withCredentials).
   */
  confirmar(email: string): Observable<ConfirmarCheckoutResponse> {
    return this.http.post<ConfirmarCheckoutResponse>(
      `${this.baseUrl}/confirmar`,
      { email },
      { withCredentials: true },
    );
  }

  /** Email salvo ao iniciar o checkout, usado no retorno para confirmar. */
  obterEmailPendente(): string | null {
    return sessionStorage.getItem(CHECKOUT_EMAIL_KEY);
  }

  limparEmailPendente(): void {
    sessionStorage.removeItem(CHECKOUT_EMAIL_KEY);
  }

  obterAssinatura(): Observable<DadosAssinatura> {
    return this.http.get<DadosAssinatura>(`${this.baseUrl}/assinatura`);
  }

  /** Preços atuais dos planos, pra tela de pricing não hardcodar valores. */
  obterPrecos(): Observable<PrecosPlanos> {
    return this.http.get<PrecosPlanos>(`${this.baseUrl}/planos`);
  }

  cancelarAssinatura(): Observable<CancelarResponse> {
    return this.http.post<CancelarResponse>(`${this.baseUrl}/cancelar`, {});
  }
}
