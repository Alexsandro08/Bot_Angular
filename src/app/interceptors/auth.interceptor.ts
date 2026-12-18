import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpErrorResponse,
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private auth: AuthService) {}

  intercept(
    req: HttpRequest<any>,
    next: HttpHandler,
  ): Observable<HttpEvent<any>> {
    const token = this.auth.getToken();
    const authReq = token ? this.addToken(req, token) : req;

    return next.handle(authReq).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 401 && !req.url.includes('/auth/')) {
          return this.handle401(req, next);
        }
        return throwError(() => err);
      }),
    );
  }

  private addToken(req: HttpRequest<any>, token: string): HttpRequest<any> {
    return req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    });
  }

  private handle401(req: HttpRequest<any>, next: HttpHandler) {
    // renovarToken() é compartilhado: se várias requisições tomam 401 juntas
    // (ou o timer/socket já estão renovando), todas aproveitam o mesmo refresh.
    return this.auth.renovarToken().pipe(
      // O catchError fica ANTES do switchMap, só pro refresh. Antes ele ficava
      // depois e pegava também o erro da requisição repetida: um 400/404/500
      // nela, com o token já renovado, deslogava o usuário.
      catchError((err) => {
        this.auth.logout();
        return throwError(() => err);
      }),
      switchMap((token) => next.handle(this.addToken(req, token))),
    );
  }
}