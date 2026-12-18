import { HttpClient, HttpEvent, HttpEventType, HttpHeaders, HttpRequest } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of, timer } from 'rxjs';
import { delay, map, take } from 'rxjs/operators';
import { DadosRestaurante } from './wizard-state.service';

interface CsrfResponse {
  csrfToken: string;
}

interface OnboardingStatusResponse {
  autenticado: boolean;
  restauranteJaPreenchido: boolean;
  cardapioJaEnviado: boolean;
  plano?: 'basico' | 'pro';
}

/**
 * TODO: mudar pra false assim que o backend real (/api/onboarding/*) estiver pronto.
 * Enquanto true, nenhuma chamada de verdade é feita - tudo é simulado em memória,
 * permitindo testar o fluxo completo do wizard sem precisar do servidor rodando.
 */
const MOCK_MODE = false;

@Injectable({
  providedIn: 'root',
})
export class OnboardingApiService {
  private readonly baseUrl = '/api/onboarding';
  private csrfToken: string | null = null;

  constructor(private http: HttpClient) {}

  iniciarSessao(): Observable<CsrfResponse> {
    if (MOCK_MODE) {
      return of({ csrfToken: 'mock-csrf-token' }).pipe(delay(200));
    }
    return this.http.get<CsrfResponse>(`${this.baseUrl}/csrf`, {
      withCredentials: true,
    });
  }

  status(): Observable<OnboardingStatusResponse> {
    if (MOCK_MODE) {
      return of({
        autenticado: true,
        restauranteJaPreenchido: false,
        cardapioJaEnviado: false,
      }).pipe(delay(200));
    }
    return this.http.get<OnboardingStatusResponse>(`${this.baseUrl}/status`, {
      withCredentials: true,
      headers: this.headersComCsrf(),
    });
  }

  salvarDadosRestaurante(dados: Partial<DadosRestaurante>): Observable<void> {
    if (MOCK_MODE) {
      console.log('[MOCK] salvarDadosRestaurante:', dados);
      return of(undefined).pipe(delay(500));
    }
    return this.http.patch<void>(`${this.baseUrl}/restaurante`, dados, {
      withCredentials: true,
      headers: this.headersComCsrf(),
    });
  }

  enviarCardapio(files: File[]): Observable<HttpEvent<unknown>> {
    if (MOCK_MODE) {
      console.log('[MOCK] enviarCardapio:', files.map((f) => f.name));
      // Simula progresso de 0 a 100% em passos de 20%, depois responde sucesso e completa
      return timer(0, 100).pipe(
        take(6), // 0%, 20%, 40%, 60%, 80%, 100%
        map((tick) => {
          const progresso = tick * 20;
          if (progresso < 100) {
            return {
              type: HttpEventType.UploadProgress,
              loaded: progresso,
              total: 100,
            } as HttpEvent<unknown>;
          }
          return { type: HttpEventType.Response, body: {} } as HttpEvent<unknown>;
        }),
      );
    }

    const formData = new FormData();
    files.forEach((file) => formData.append('fotos', file));

    const req = new HttpRequest('POST', `${this.baseUrl}/cardapio`, formData, {
      withCredentials: true,
      headers: new HttpHeaders(this.headersComCsrf()),
      reportProgress: true,
    });

    return this.http.request(req);
  }

  finalizar(): Observable<void> {
    if (MOCK_MODE) {
      console.log('[MOCK] finalizar cadastro');
      return of(undefined).pipe(delay(600));
    }
    return this.http.post<void>(`${this.baseUrl}/finalizar`, {}, {
      withCredentials: true,
      headers: this.headersComCsrf(),
    });
  }

  setCsrfToken(token: string): void {
    this.csrfToken = token;
  }

  private headersComCsrf(): Record<string, string> {
    return this.csrfToken ? { 'X-Csrf-Token': this.csrfToken } : {};
  }
}