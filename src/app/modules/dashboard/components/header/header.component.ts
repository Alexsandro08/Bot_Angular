import {
  Component,
  OnInit,
  OnDestroy,
  HostListener,
  Input,
  Output,
  EventEmitter,
  ViewChild,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { SocketService } from '../../../../services/socket.service';
import { AuthService } from '../../../../services/auth.service';
import { LojaService } from '../../../../services/loja.service';
import { AudioService } from '../../../../services/audio.service';
import { SuporteService } from '../../../../services/suporte.service';
import { ImageCropperComponent } from '../image-cropper/image-cropper.component';
import { CheckoutApiService } from '../../../../public/cadastro/services/checkout-api.service';
import { TourService } from '../../../../services/tour.service';
import {
  CardapioArquivoService,
  CardapioArquivo,
} from '../../../../services/cardapio-arquivo.service';

declare var Swal: any;

const DIAS_SEMANA = [
  { label: 'Dom', valor: 'dom' },
  { label: 'Seg', valor: 'seg' },
  { label: 'Ter', valor: 'ter' },
  { label: 'Qua', valor: 'qua' },
  { label: 'Qui', valor: 'qui' },
  { label: 'Sex', valor: 'sex' },
  { label: 'Sáb', valor: 'sab' },
];

const MOTIVOS_FECHAMENTO = [
  { valor: 'estoque', emoji: '📦', label: 'Estoque esgotado' },
  { valor: 'imprevisto', emoji: '🙏', label: 'Imprevisto' },
  { valor: 'manutencao', emoji: '🔧', label: 'Manutenção' },
];

const MOTIVOS_AVISO = [
  { valor: 'folga', emoji: '🌴', label: 'Folga' },
  { valor: 'feriado', emoji: '🎉', label: 'Feriado' },
  { valor: 'limpar', emoji: '✅', label: 'Remover aviso ativo' },
];

const SWAL_BASE = {
  showCancelButton: true,
  cancelButtonText: 'Cancelar',
  background: '#252936',
  color: '#fff',
};

@Component({
  selector: 'app-header',
  standalone: false,
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent implements OnInit, OnDestroy {
  @Input() paginaAtual = 'dashboard';
  @Output() paginaMudou = new EventEmitter<string>();

  nomeRestaurante = '';
  botOnline = false;
  lojaAberta = false;
  horario: any = null;
  alertaFechamento = false;
  mostrarInfo = false;
  menuAberto = false;
  configMenuAberto = false;
  logoUrl: string | null = null;
  temCardapioWeb: boolean | null = null;

  private subs: Subscription[] = [];

  constructor(
    private socketService: SocketService,
    private authService: AuthService,
    private lojaService: LojaService,
    private http: HttpClient,
    private checkoutApi: CheckoutApiService,
    private audioService: AudioService,
    private suporteService: SuporteService,
    private cardapioArquivoApi: CardapioArquivoService,
    private tourService: TourService,
  ) {}

  get somAtivo(): boolean {
    return this.audioService.somAtivo;
  }
  get chamadosAberto(): number {
    return this.suporteService.chamadosAbertos;
  }

  ngOnInit(): void {
    this.authService.getMe().subscribe((res: any) => {
      if (res?.nome) this.nomeRestaurante = res.nome;
      this.temCardapioWeb = this.planoPro(res ?? {});
    });
    this.carregarLogo();

    this.subs.push(
      this.socketService.on('ready').subscribe(() => (this.botOnline = true)),
      this.socketService
        .on('qr_loading')
        .subscribe(() => (this.botOnline = false)),
      this.socketService
        .on('disconnected')
        .subscribe(() => (this.botOnline = false)),
      this.lojaService.aberta$.subscribe((a) => (this.lojaAberta = a)),
      this.lojaService.horario$.subscribe((h) => (this.horario = h)),
      this.lojaService.alertaAmarelo$.subscribe(
        (a) => (this.alertaFechamento = a),
      ),
    );
  }

  gerenciarAssinatura(): void {
    this.mostrarInfo = false;

    this.checkoutApi.obterAssinatura().subscribe({
      next: (dados) => {
        const nomePlano = dados.planoTipo === 'pro' ? 'Pro' : 'Básico';

        const proximaData = dados.proximoPagamento
          ? new Date(dados.proximoPagamento).toLocaleDateString('pt-BR')
          : '—';

        const valorFormatado = dados.valor
          ? `R$ ${dados.valor.toFixed(2)}`
          : '—';

        const status = dados.assinaturaStatus || 'ativo';

        Swal.fire({
          width: '570px',
          padding: '0',

          showCloseButton: true,
          showConfirmButton: true,
          showDenyButton: true,
          showCancelButton: true,

          confirmButtonText: `
          <i class="bi bi-arrow-up-right"></i>
          Fazer upgrade
        `,

          denyButtonText: `
          <i class="bi bi-slash-circle"></i>
          Cancelar assinatura
        `,

          cancelButtonText: `
          <i class="bi bi-x-lg"></i>
          Fechar
        `,

          html: `
          <div class="assinatura-header">

            <div class="assinatura-header-icon">
              <i class="bi bi-gem"></i>
            </div>

            <div class="assinatura-header-content">
              <h2>Gerenciar assinatura</h2>

              <p>
                Atualize seu plano para continuar aproveitando
                todos os recursos do sistema.
              </p>
            </div>

          </div>

          <div class="assinatura-plano">

            <div class="assinatura-plano-icon">
              <i class="bi bi-gem"></i>
            </div>

            <div class="assinatura-plano-info">

              <span class="assinatura-label">
                Plano atual
              </span>

              <h3>${nomePlano}</h3>

              <div class="assinatura-detalhes">

                <div class="assinatura-detalhe">
                  <i class="bi bi-currency-dollar"></i>

                  <span>
                    Valor:
                    <strong>${valorFormatado}/mês</strong>
                  </span>
                </div>

                <div class="assinatura-detalhe">
                  <i class="bi bi-calendar3"></i>

                  <span>
                    Próxima cobrança:
                    <strong>${proximaData}</strong>
                  </span>
                </div>

                <div class="assinatura-detalhe">
                  <i class="bi bi-lightning-charge-fill"></i>

                  <span>
                    Status:
                    <strong class="assinatura-status">
                      ${status}
                    </strong>
                  </span>
                </div>

              </div>

            </div>

          </div>
        `,

          customClass: {
            popup: 'assinatura-popup',

            htmlContainer: 'assinatura-html',

            actions: 'assinatura-actions',

            confirmButton: 'assinatura-btn-upgrade',

            denyButton: 'assinatura-btn-cancel',

            cancelButton: 'assinatura-btn-close',
          },

          buttonsStyling: false,

          background: '#20283b',

          color: '#fff',

          backdrop: `
          rgba(7, 12, 24, 0.76)
        `,

          allowOutsideClick: true,
        }).then((r: any) => {
          if (r.isDenied) {
            this.confirmarCancelamento();
          }

          if (r.isConfirmed) {
            Swal.fire({
              title: 'Em breve!',
              text: 'Upgrade de plano ainda não disponível.',
              icon: 'info',
              confirmButtonColor: '#4f8cff',
              background: '#252936',
              color: '#fff',
            });
          }
        });
      },

      error: () => {
        Swal.fire({
          title: 'Erro',
          text: 'Não foi possível carregar sua assinatura.',
          icon: 'error',
          confirmButtonColor: '#4f8cff',
          background: '#252936',
          color: '#fff',
        });
      },
    });
  }

  private confirmarCancelamento(): void {
    Swal.fire({
      title: 'Cancelar assinatura?',
      text: 'Você continuará com acesso até o fim do período já pago. Após isso, o bot para de funcionar.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sim, cancelar',
      cancelButtonText: 'Voltar',
      confirmButtonColor: '#e74c3c',
      background: '#252936',
      color: '#fff',
    }).then((r: any) => {
      if (r.isConfirmed) {
        this.checkoutApi.cancelarAssinatura().subscribe({
          next: (res) => {
            Swal.fire({
              title: 'Assinatura cancelada',
              text: res.msg,
              icon: 'success',
              confirmButtonColor: '#4f8cff',
            });
          },
          error: () => {
            Swal.fire(
              'Erro',
              'Não foi possível cancelar agora. Tente novamente.',
              'error',
            );
          },
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  navegar(pagina: string): void {
    this.paginaMudou.emit(pagina);
  }
  private planoPro(r: {
    planoTipo?: string;
    expira_em?: string | Date;
  }): boolean {
    return (
      r.planoTipo === 'pro' &&
      !!r.expira_em &&
      new Date(r.expira_em).getTime() > Date.now()
    );
  }

  abrirCardapioWeb(): void {
    if (this.temCardapioWeb === null) return;
    if (this.temCardapioWeb) {
      this.navegar('cardapio-web');
      return;
    }
    Swal.fire({
      ...SWAL_BASE,
      icon: 'info',
      title: 'Cardápio Web é do plano Pro',
      text: 'Seus clientes pedem por um link com fotos, observações e carrinho.',
      confirmButtonText: 'Ver minha assinatura',
      cancelButtonText: 'Agora não',
      confirmButtonColor: '#4f8cff',
    }).then((r: any) => {
      if (r.isConfirmed) this.gerenciarAssinatura();
    });
  }

  toggleMenu(): void {
    this.menuAberto = !this.menuAberto;
  }

  fecharMenu(): void {
    this.menuAberto = false;
  }

  toggleConfigMenu(): void {
    this.configMenuAberto = !this.configMenuAberto;
  }

  fecharConfigMenu(): void {
    this.configMenuAberto = false;
  }

  toggleAvatarInfo(): void {
    this.mostrarInfo = !this.mostrarInfo;
  }
  toggleSom(): void {
    this.audioService.inicializar();
    this.audioService.toggleSom(!this.audioService.somAtivo);
  }

  verTourNovamente(): void {
    this.tourService.resetarTodos();
    this.tourService.iniciar('dashboard');
  }

  @HostListener('document:click', ['$event'])
  clickFora(event: Event): void {
    const el = event.target as HTMLElement;
    if (!el.closest('.config-wrapper')) this.configMenuAberto = false;
    if (!el.closest('.avatar-bot')) this.mostrarInfo = false;
  }

  carregarLogo(): void {
    this.http.get<{ url: string | null }>('/api/logo').subscribe({
      next: (res) => (this.logoUrl = res.url),
      error: () => (this.logoUrl = null),
    });
  }

  // ✅ chamado pelo EventEmitter do ImageCropperComponent
  onLogoAtualizada(url: string): void {
    this.logoUrl = url;
  }

  uploadLogo(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      this.cropper.abrir(e.target?.result as string);
    };
    reader.readAsDataURL(file);
    (event.target as HTMLInputElement).value = '';
  }

  // referência ao componente filho
  @ViewChild('cropper') cropper!: ImageCropperComponent;

  toggleLoja(): void {
    if (this.lojaAberta) {
      this.abrirSwalMotivos(
        'Fechar a loja?',
        'Selecione o motivo do fechamento:',
        MOTIVOS_FECHAMENTO,
        (motivo) => {
          this.http.post('/api/loja/motivo', { motivo }).subscribe({
            next: () => this.lojaService.fecharLoja(),
            error: () => this.lojaService.fecharLoja(),
          });
        },
      );
    } else {
      Swal.fire({
        title: 'Abrir a loja?',
        text: 'Os clientes poderão fazer pedidos.',
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sim, abrir!',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#2ed573',
      }).then((r: any) => {
        if (r.isConfirmed) {
          this.http.delete('/api/loja/motivo').subscribe();
          this.lojaService.abrirLoja();
        }
      });
    }
  }

  abrirMotivoFechamento(): void {
    this.abrirSwalMotivos(
      'Aviso de fechamento',
      'Selecione o motivo — o bot avisará os clientes automaticamente.',
      MOTIVOS_AVISO,
      (motivo) => {
        if (motivo === 'limpar') {
          this.http.delete('/api/loja/motivo').subscribe();
        } else {
          this.http.post('/api/loja/motivo', { motivo }).subscribe();
        }
      },
    );
  }

  private abrirSwalMotivos(
    titulo: string,
    descricao: string,
    motivos: typeof MOTIVOS_FECHAMENTO,
    callback: (motivo: string) => void,
  ): void {
    const botoesHtml = motivos
      .map(
        (m) => `
        <button type="button" id="motivo-${m.valor}" style="
          width:100%; padding:12px 16px; border-radius:10px; font-size:14px;
          font-weight:600; cursor:pointer; border:1px solid #363b4a;
          background:#1b1e29; color:#8892a4; text-align:left;
          display:flex; align-items:center; gap:10px; margin-bottom:8px;
        ">${m.emoji} ${m.label}</button>
      `,
      )
      .join('');

    Swal.fire({
      title: titulo,
      html: `<p style="color:#8892a4; font-size:13px; margin-bottom:16px;">${descricao}</p>${botoesHtml}`,
      showConfirmButton: false,
      ...SWAL_BASE,
      didOpen: () => {
        motivos.forEach((m) => {
          const btn = document.getElementById(`motivo-${m.valor}`);
          btn?.addEventListener('click', (e) => {
            e.stopPropagation();
            setTimeout(() => {
              Swal.close();
              callback(m.valor);
            }, 300);
          });
        });
      },
    });
  }

  // ===== Cardápio por foto/PDF =====

  abrirCardapioArquivo(erro = ''): void {
    this.cardapioArquivoApi.obter().subscribe({
      next: (d) => this.mostrarCardapioArquivo(d, erro),
      error: () =>
        Swal.fire({
          ...SWAL_BASE,
          showCancelButton: false,
          icon: 'error',
          title: 'Erro',
          text: 'Não foi possível carregar o cardápio.',
          confirmButtonColor: '#4f8cff',
        }),
    });
  }

  private mostrarCardapioArquivo(d: CardapioArquivo, erro = ''): void {
    const esc = (t: string) =>
      t.replace(
        /[&<>"']/g,
        (c) =>
          (
            ({
              '&': '&amp;',
              '<': '&lt;',
              '>': '&gt;',
              '"': '&quot;',
              "'": '&#39;',
            }) as Record<string, string>
          )[c],
      );

    const itens: { tipo: 'foto' | 'pdf'; url: string }[] = [
      ...d.fotos.map((url) => ({ tipo: 'foto' as const, url })),
      ...(d.pdf ? [{ tipo: 'pdf' as const, url: d.pdf }] : []),
    ];

    const itensHtml = itens
      .map(
        (it, i) => `
        <div style="position:relative; width:78px; height:78px; border-radius:10px; overflow:hidden;
                    border:1px solid #363b4a; background:#1b1e29; display:flex;
                    align-items:center; justify-content:center;">
          ${
            it.tipo === 'foto'
              ? `<img src="${esc(it.url)}" alt="" style="width:100%; height:100%; object-fit:cover;">`
              : `<span style="font-size:13px; font-weight:700; color:#4f8cff;"><i class="bi bi-file-earmark-pdf"></i> PDF</span>`
          }
          <button type="button" id="arq-rm-${i}" title="Remover" style="position:absolute; top:4px; right:4px;
                  width:20px; height:20px; border-radius:50%; border:none; background:rgba(0,0,0,.6);
                  color:#fff; font-size:13px; line-height:1; cursor:pointer;">×</button>
        </div>`,
      )
      .join('');

    const toggleHtml = d.podeAlternar
      ? `<label style="display:flex; align-items:center; gap:12px; margin:14px 0; cursor:pointer; text-align:left;">
           <span style="position:relative; width:46px; height:26px; flex-shrink:0;">
             <input id="arq-ativo" type="checkbox" role="switch" ${d.ativo ? 'checked' : ''}
                    style="position:absolute; inset:0; width:100%; height:100%; margin:0; opacity:0; cursor:pointer; z-index:1;">
             <span id="arq-trilho" style="position:absolute; inset:0; border-radius:999px;
                   background:${d.ativo ? '#2ed573' : '#363b4a'}; transition:background .2s;"></span>
             <span id="arq-bolinha" style="position:absolute; top:3px; left:${d.ativo ? '23px' : '3px'};
                   width:20px; height:20px; border-radius:50%; background:#fff; transition:left .2s;"></span>
           </span>
           <span>Enviar foto/PDF quando o cliente pedir o cardápio<br>
             <small style="color:#8892a4;">Desligado, o bot envia o link do cardápio web (se ele estiver ativo).</small>
           </span>
         </label>`
      : `<p style="margin:14px 0; font-size:12.5px; color:#8892a4; text-align:left;">
           No seu plano atual o cardápio em foto/PDF é obrigatório e fica sempre ativo.
         </p>`;

    Swal.fire({
      ...SWAL_BASE,
      width: '560px',
      title: 'Cardápio por foto/PDF',
      html: `
        <p style="color:#8892a4; font-size:13px; margin:0 0 14px; text-align:left;">
          É o que o bot envia quando o cliente escolhe "Ver cardápio".
        </p>
        ${
          itens.length
            ? `<div style="display:flex; flex-wrap:wrap; gap:10px;">${itensHtml}</div>`
            : `<p style="font-size:13px; color:#8892a4;">Nenhum arquivo enviado ainda.</p>`
        }
        ${toggleHtml}
        <label for="arq-input" style="display:block; padding:14px; border:1.5px dashed #363b4a;
               border-radius:10px; cursor:pointer; color:#8892a4; font-size:13px;">
          <i class="bi bi-upload"></i> Enviar fotos (JPG, PNG, WebP) ou 1 PDF, até 5 MB cada
        </label>
        <input id="arq-input" type="file" multiple hidden
               accept="image/jpeg,image/png,image/webp,application/pdf">
        ${erro ? `<p style="margin:12px 0 0; color:#ff6b6b; font-size:13px;">${esc(erro)}</p>` : ''}
      `,
      showCancelButton: false,
      showConfirmButton: false,
      showCloseButton: true,
      didOpen: () => {
        const refazer = (novo: CardapioArquivo) =>
          this.mostrarCardapioArquivo(novo);
        const falhar = (e: any) =>
          this.abrirCardapioArquivo(
            e?.error?.erro || 'Não foi possível concluir. Tente novamente.',
          );

        document
          .getElementById('arq-input')
          ?.addEventListener('change', (ev) => {
            const files = Array.from(
              (ev.target as HTMLInputElement).files ?? [],
            );
            if (!files.length) return;
            const grande = files.find((f) => f.size > 5 * 1024 * 1024);
            if (grande) {
              this.mostrarCardapioArquivo(
                d,
                `"${grande.name}" é maior que 5 MB.`,
              );
              return;
            }
            Swal.showLoading();
            this.cardapioArquivoApi
              .enviar(files)
              .subscribe({ next: refazer, error: falhar });
          });

        document
          .getElementById('arq-ativo')
          ?.addEventListener('change', (ev) => {
            const campo = ev.target as HTMLInputElement;
            const ligado = campo.checked;

            // resposta visual imediata; o modal é redesenhado com o estado real do servidor
            const trilho = document.getElementById('arq-trilho');
            const bolinha = document.getElementById('arq-bolinha');
            if (trilho)
              trilho.style.background = ligado ? '#2ed573' : '#363b4a';
            if (bolinha) bolinha.style.left = ligado ? '23px' : '3px';
            campo.disabled = true;

            this.cardapioArquivoApi
              .definirAtivo(ligado)
              .subscribe({ next: refazer, error: falhar });
          });

        itens.forEach((it, i) => {
          document
            .getElementById(`arq-rm-${i}`)
            ?.addEventListener('click', () => {
              Swal.showLoading();
              this.cardapioArquivoApi
                .remover(it.tipo, it.url)
                .subscribe({ next: refazer, error: falhar });
            });
        });
      },
    });
  }

  editarHorario(): void {
    const h = this.lojaService.horario;

    const diasHtml = DIAS_SEMANA.map((d) => {
      const ativo =
        h?.dias?.includes(d.valor) ??
        ['seg', 'ter', 'qua', 'qui', 'sex'].includes(d.valor);
      return `
        <button type="button" id="dia-${d.valor}" style="
          padding:8px 10px; border-radius:8px; font-size:12px; font-weight:600;
          cursor:pointer; border:1px solid ${ativo ? '#4f8cff' : '#363b4a'};
          background:${ativo ? 'rgba(79,140,255,0.15)' : '#1b1e29'};
          color:${ativo ? '#4f8cff' : '#888'}; flex:1;
        " class="${ativo ? 'dia-ativo' : ''}">${d.label}</button>
      `;
    }).join('');

    Swal.fire({
      title: 'Editar Horário',
      html: `
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:10px;">
          <div>
            <label style="font-size:12px; color:#888; display:block; margin-bottom:6px;">Abertura</label>
            <input id="swal-abertura" type="time" value="${h?.abertura || '08:00'}"
              style="width:100%; padding:10px; border-radius:8px; border:1px solid #363b4a; background:#1b1e29; color:white; font-size:16px; text-align:center;">
          </div>
          <div>
            <label style="font-size:12px; color:#888; display:block; margin-bottom:6px;">Fechamento</label>
            <input id="swal-fechamento" type="time" value="${h?.fechamento || '22:00'}"
              style="width:100%; padding:10px; border-radius:8px; border:1px solid #363b4a; background:#1b1e29; color:white; font-size:16px; text-align:center;">
          </div>
        </div>
        <div style="margin-top:16px;">
          <label style="font-size:12px; color:#888; display:block; margin-bottom:10px; text-align:left;">Dias de funcionamento</label>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">${diasHtml}</div>
        </div>
      `,
      confirmButtonText: 'Salvar',
      confirmButtonColor: '#4f8cff',
      ...SWAL_BASE,
      didOpen: () => {
        DIAS_SEMANA.forEach((d) => {
          const btn = document.getElementById(`dia-${d.valor}`);
          btn?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const ativo = btn.classList.contains('dia-ativo');
            btn.classList.toggle('dia-ativo');
            btn.style.border = ativo
              ? '1px solid #363b4a'
              : '1px solid #4f8cff';
            btn.style.background = ativo ? '#1b1e29' : 'rgba(79,140,255,0.15)';
            btn.style.color = ativo ? '#888' : '#4f8cff';
          });
        });
      },
      preConfirm: () => {
        const abertura = (
          document.getElementById('swal-abertura') as HTMLInputElement
        ).value;
        const fechamento = (
          document.getElementById('swal-fechamento') as HTMLInputElement
        ).value;
        const dias = DIAS_SEMANA.filter((d) =>
          document
            .getElementById(`dia-${d.valor}`)
            ?.classList.contains('dia-ativo'),
        ).map((d) => d.valor);

        if (!abertura || !fechamento) {
          Swal.showValidationMessage('Preencha os dois horários!');
          return false;
        }
        if (!dias.length) {
          Swal.showValidationMessage('Selecione pelo menos um dia!');
          return false;
        }
        return { abertura, fechamento, dias };
      },
    }).then((r: any) => {
      if (r.isConfirmed) {
        this.lojaService.definirHorario(r.value);
        Swal.fire({
          title: 'Horário atualizado!',
          icon: 'success',
          timer: 1500,
          showConfirmButton: false,
        });
      }
    });
  }
}
