import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import {
  Observable,
  tap,
  map,
  finalize,
  shareReplay,
  BehaviorSubject,
  Subject,
} from 'rxjs';
import { environment } from '../../environments/environment';


@Injectable({ providedIn: 'root' })
export class AuthService {
  private apiUrl = environment.apiUrl;
  private refreshTimer: any;

  // auth.service.ts
  isRefreshing = false;
  refreshSubject = new BehaviorSubject<string | null>(null);
  tokenRenovado$ = new Subject<void>();

  /** Emite no logout. O SocketService usa pra derrubar a conexão. */
  logoutEvento$ = new Subject<void>();

  // refresh em andamento (compartilhado por timer, interceptor e socket)
  private refreshEmAndamento$?: Observable<string>;

  constructor(
    private http: HttpClient,
    private router: Router,
  ) {}

  // JWT usa base64url (- e _). O atob() só aceita base64 comum, e quebra
  // (e derrubava o usuário no logout) quando o payload tem esses caracteres.
  private lerPayload(token: string): any {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    return JSON.parse(atob(padded));
  }

  iniciarRefreshAutomatico(): void {
    const token = this.getToken();
    if (!token) {
      console.log('[Refresh] Sem token, abortando');
      return;
    }

    try {
      const payload = this.lerPayload(token);
      const expMs = payload.exp * 1000;
      const agora = Date.now();
      const tempoRestante = expMs - agora;
      const renovarEm = tempoRestante - 60 * 1000;

      console.log(
        '[Refresh] Token expira em:',
        new Date(expMs).toLocaleTimeString(),
      );
      console.log(
        '[Refresh] Renovar em:',
        Math.round(renovarEm / 1000),
        'segundos',
      );

      if (renovarEm <= 0) {
        console.log('[Refresh] Token já expirado ou próximo, renovando agora');
        // renovarToken() já reagenda o timer quando termina
        this.renovarToken().subscribe({ error: () => this.logout() });
        return;
      }

      clearTimeout(this.refreshTimer);
      this.refreshTimer = setTimeout(() => {
        console.log('[Refresh] Executando refresh automático...');
        this.renovarToken().subscribe({ error: () => this.logout() });
      }, renovarEm);
    } catch (err) {
      console.error('[Refresh] Erro ao parsear token:', err);
      this.logout();
    }
  }

  login(login: string, senha: string): Observable<any> {
    return this.http
      .post(
        `${this.apiUrl}/auth/login`,
        { login, senha },
        { withCredentials: true },
      )
      .pipe(
        tap((res: any) => {
          if (res.ok) {
            sessionStorage.setItem('accessToken', res.accessToken);
            this.iniciarRefreshAutomatico(); // ← adiciona
          }
        }),
      );
  }

  /** Chamada crua ao /auth/refresh. Prefira renovarToken(). */
  refresh(): Observable<any> {
    return this.http
      .post(`${this.apiUrl}/auth/refresh`, {}, { withCredentials: true })
      .pipe(
        tap((res: any) => {
          console.log('[refresh] resposta:', res);
          if (res.accessToken) {
            sessionStorage.setItem('accessToken', res.accessToken);
            console.log('[refresh] emitindo tokenRenovado$'); // ← adiciona
            this.tokenRenovado$.next(); // ✅ notifica
          }
        }),
      );
  }

  /**
   * Renova o token SEM disparar dois refresh em paralelo: se já tem um em
   * andamento (timer, interceptor ou socket), todo mundo aproveita o mesmo.
   * Se o backend gira o refresh token a cada uso, dois refresh simultâneos
   * fariam o segundo falhar e deslogar o usuário.
   * Quando termina, reagenda o refresh automático.
   */
  renovarToken(): Observable<string> {
    if (!this.refreshEmAndamento$) {
      this.isRefreshing = true;
      this.refreshSubject.next(null);

      this.refreshEmAndamento$ = this.refresh().pipe(
        map((res: any) => {
          if (!res?.accessToken) throw new Error('refresh sem accessToken');
          return res.accessToken as string;
        }),
        tap((t) => {
          this.refreshSubject.next(t);
          this.iniciarRefreshAutomatico();
        }),
        finalize(() => {
          this.isRefreshing = false;
          this.refreshEmAndamento$ = undefined;
        }),
        shareReplay(1),
      );
    }
    return this.refreshEmAndamento$;
  }

  logout(): void {
    clearTimeout(this.refreshTimer); // senão o timer da sessão anterior continua vivo
    this.http
      .post(`${this.apiUrl}/auth/logout`, {}, { withCredentials: true })
      .subscribe();
    sessionStorage.removeItem('accessToken');
    this.logoutEvento$.next(); // derruba o socket
    this.router.navigate(['/login']);
  }

  getMe(): Observable<any> {
    return this.http.get(`${this.apiUrl}/api/me`, { withCredentials: true });
  }

  getToken(): string | null {
    return sessionStorage.getItem('accessToken');
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }
}