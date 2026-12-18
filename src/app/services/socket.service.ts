import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service'; // ajusta o caminho
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SocketService {
  private socket: Socket;
  private querIdentificar = false;
  private renovandoToken = false;
  private tentativasAuth = 0;

  constructor(private auth: AuthService) {
    this.socket = io(environment.apiUrl || window.location.origin, {
      // TODO produção: trocar pela URL do environment
      autoConnect: false, // só conecta depois do login (precisa do token)
      withCredentials: true,
      transports: ['websocket', 'polling'],
      // Função, não valor fixo: roda a cada tentativa de conexão, então
      // uma reconexão sempre usa o token mais recente.
      auth: (cb) => cb({ token: this.auth.getToken() }),
    });

    // Em TODA conexão (inclusive reconexão após queda de rede) entra na sala
    // de novo. A sala é perdida quando o socket cai.
    this.socket.on('connect', () => {
      this.tentativasAuth = 0;
      if (this.querIdentificar) this.socket.emit('identificar');
    });

    this.socket.on('connect_error', (err) => {
      console.warn('Socket: erro de conexão:', err.message);
      if (err.message === 'não autorizado') this.tratarNaoAutorizado();
      // 'assinatura expirada': não adianta renovar token, não tenta de novo
    });

    // Logout: derruba a conexão, que guarda a identidade de quem logou.
    this.auth.logoutEvento$.subscribe(() => this.disconnect());
  }

  /**
   * O servidor recusou o token (vencido, por exemplo depois do notebook
   * dormir). O socket.io não tenta de novo sozinho, então renova e reconecta.
   * Máximo de 1 tentativa por rodada, pra não entrar em loop.
   */
  private tratarNaoAutorizado(): void {
    if (this.renovandoToken) return;
    if (this.tentativasAuth >= 1) {
      console.warn('Socket: token recusado de novo após renovar, desistindo');
      return;
    }
    this.tentativasAuth++;
    this.renovandoToken = true;

    const reconectar = () => {
      this.renovandoToken = false;
      this.socket.connect();
    };

    // renovarToken() é compartilhado: se o interceptor ou o timer já estão
    // renovando, aproveita a mesma requisição (nada de dois refresh em paralelo)
    this.auth.renovarToken().subscribe({
      next: reconectar,
      error: () => {
        this.renovandoToken = false;
        this.auth.logout();
      },
    });
  }

  /**
   * Conecta (se preciso) e entra na sala do restaurante.
   * O id agora sai do token no servidor; o argumento é mantido só pra não
   * quebrar quem já chama identificar(id) e é ignorado.
   */
  identificar(_restauranteId?: unknown): void {
    this.querIdentificar = true;
    if (this.socket.connected) {
      this.socket.emit('identificar');
    } else {
      this.socket.connect(); // o handler de 'connect' emite o identificar
    }
  }

  on(event: string): Observable<any> {
    return new Observable((observer) => {
      const handler = (data: any) => {
        observer.next(data);
      };
      // REMOVIDO: this.socket.off(event) ← apagava listeners de outros componentes
      this.socket.on(event, handler);
      return () => this.socket.off(event, handler);
    });
  }

  emit(event: string, data?: any): void {
    this.socket.emit(event, data);
  }

  disconnect(): void {
    this.querIdentificar = false;
    this.socket.disconnect();
  }
}