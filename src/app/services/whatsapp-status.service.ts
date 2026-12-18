import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type EstadoWhatsapp = 'desconhecido' | 'conectando' | 'livre';

/**
 * Diz se o modal do QR está ocupando a tela.
 * O tour só começa quando o estado for 'livre'.
 */
@Injectable({ providedIn: 'root' })
export class WhatsappStatusService {
  private estado = new BehaviorSubject<EstadoWhatsapp>('desconhecido');
  estado$ = this.estado.asObservable();

  constructor() {
    // Rede de segurança: se ninguém informou o estado em 10s (por exemplo, a
    // página aberta não monta o modal do QR), não deixa o tour travado.
    setTimeout(() => {
      if (this.estado.value === 'desconhecido') this.estado.next('livre');
    }, 10_000);
  }

  set(e: EstadoWhatsapp): void {
    this.estado.next(e);
  }
}