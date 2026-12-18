import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { SocketService } from '../../../../services/socket.service';
import { WhatsappStatusService } from '../../../../services/whatsapp-status.service'; 

@Component({
  selector: 'app-qr-modal',
  standalone: false,
  templateUrl: './qr-modal.component.html',
  styleUrls: ['./qr-modal.component.scss'],
})
export class QrModalComponent implements OnInit, OnDestroy {
  mostrar = false;
  qrUrl = '';
  carregando = true;
  conectado = false;
  erro = false;

  private subs: Subscription[] = [];
  private timeoutFechar?: ReturnType<typeof setTimeout>;
  private watchdog?: ReturnType<typeof setTimeout>;

  constructor(
    private socketService: SocketService,
    private whatsappStatus: WhatsappStatusService,
  ) {}

  // ---------- abrir/fechar: sempre avisa o resto do app (tour) ----------
  private abrir(): void {
    this.mostrar = true;
    this.whatsappStatus.set('conectando');
  }

  private fechar(): void {
    this.mostrar = false;
    this.whatsappStatus.set('livre');
  }

  // Se nem QR nem ready chegam em 90s, não deixa o spinner eterno.
  private armarWatchdog(): void {
    clearTimeout(this.watchdog);
    this.watchdog = setTimeout(() => {
      if (this.mostrar && this.carregando) {
        this.carregando = false;
        this.erro = true;
      }
    }, 90_000);
  }

  private limparWatchdog(): void {
    clearTimeout(this.watchdog);
  }

  private mostrarQr(url: string): void {
    this.limparWatchdog();
    this.abrir();
    this.carregando = false;
    this.conectado = false;
    this.erro = false;
    if (url.startsWith('data:image') || url.startsWith('http')) {
      this.qrUrl = url;
    } else {
      this.qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(url)}`;
    }
  }

  private mostrarCarregando(): void {
    this.carregando = true;
    this.qrUrl = '';
    this.erro = false;
    this.abrir();
    this.armarWatchdog();
  }

  ngOnInit(): void {
    this.subs.push(
      // Estado inicial: o servidor manda assim que o socket entra na sala.
      // Cobre recarregar a página, queda de rede e dashboard com bot já online.
      this.socketService
        .on('estado_whatsapp')
        .subscribe((e: { status: string; qr: string | null }) => {
          if (e.status === 'ready') {
            this.limparWatchdog();
            this.conectado = false;
            this.fechar();
            return;
          }
          if (e.status === 'qr' && e.qr) {
            this.mostrarQr(e.qr);
            return;
          }
          if (e.status === 'iniciando' || e.status === 'qr') {
            this.mostrarCarregando();
            return;
          }
          // desconectado: não trava o tour
          this.whatsappStatus.set('livre');
        }),

      this.socketService.on('qr_loading').subscribe(() => {
        if (this.conectado) return;
        this.mostrarCarregando();
      }),

      this.socketService.on('qr').subscribe((url: string) => {
        this.mostrarQr(url);
      }),

      this.socketService.on('ready').subscribe(() => {
        this.limparWatchdog();
        this.conectado = true;
        this.carregando = false;
        this.erro = false;
        clearTimeout(this.timeoutFechar);
        this.timeoutFechar = setTimeout(() => {
          this.fechar();
          this.conectado = false; // permite reabrir numa desconexão futura
        }, 2000);
      }),

      this.socketService.on('erro_inicializacao').subscribe(() => {
        this.limparWatchdog();
        this.abrir();
        this.carregando = false;
        this.conectado = false;
        this.erro = true;
      }),
    );
  }

  /** Botão da tela de erro: pede pro servidor criar a instância de novo. */
  tentarNovamente(): void {
    this.mostrarCarregando();
    this.socketService.identificar();
  }

  fecharModal(): void {
    this.erro = false;
    this.fechar();
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
    clearTimeout(this.timeoutFechar);
    clearTimeout(this.watchdog);
  }
}