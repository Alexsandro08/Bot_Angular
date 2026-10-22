import { Component, Input } from '@angular/core';

export type NomeIcone =
  | 'mais'
  | 'menos'
  | 'fechar'
  | 'sacola'
  | 'voltar'
  | 'copiar'
  | 'check'
  | 'lixeira'
  | 'whatsapp'
  | 'estrela'
  | 'pin'
  | 'talheres'
  | 'compartilhar'
  | 'esquerda'
  | 'direita'
  | 'usuario'
  | 'moto'
  | 'loja'
  | 'rua'
  | 'casa'
  | 'predio'
  | 'relogio'
  | 'escudo'
  | 'pix'
  | 'cartao'
  | 'dinheiro'
  | 'cadeado'
  | 'seta';

/** Ícones inline (SVG), sem depender de CDN. Herdam a cor do texto (currentColor). */
@Component({
  selector: 'app-cw-icone',
  standalone: false,
  template: `
    <svg
      [attr.width]="tamanho"
      [attr.height]="tamanho"
      viewBox="0 0 24 24"
      [attr.fill]="
        nome === 'estrela' || nome === 'pix' ? 'currentColor' : 'none'
      "
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <ng-container [ngSwitch]="nome">
        <path *ngSwitchCase="'mais'" d="M12 5v14M5 12h14" />
        <path *ngSwitchCase="'menos'" d="M5 12h14" />
        <path *ngSwitchCase="'fechar'" d="M18 6 6 18M6 6l12 12" />
        <path *ngSwitchCase="'voltar'" d="M19 12H5M12 19l-7-7 7-7" />
        <path *ngSwitchCase="'check'" d="M20 6 9 17l-5-5" />
        <path
          *ngSwitchCase="'sacola'"
          d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0"
        />
        <ng-container *ngSwitchCase="'copiar'">
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </ng-container>
        <path
          *ngSwitchCase="'lixeira'"
          d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"
        />
        <path
          *ngSwitchCase="'whatsapp'"
          d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"
        />
        <path *ngSwitchCase="'esquerda'" d="m15 18-6-6 6-6" />
        <path *ngSwitchCase="'direita'" d="m9 18 6-6-6-6" />
        <path
          *ngSwitchCase="'estrela'"
          d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
        />
        <ng-container *ngSwitchCase="'pin'">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </ng-container>
        <path
          *ngSwitchCase="'talheres'"
          d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"
        />
        <ng-container *ngSwitchCase="'compartilhar'">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
        </ng-container>
        <ng-container *ngSwitchCase="'usuario'">
          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </ng-container>
        <ng-container *ngSwitchCase="'moto'">
          <circle cx="18.5" cy="17.5" r="3.5" />
          <circle cx="5.5" cy="17.5" r="3.5" />
          <circle cx="15" cy="5" r="1" />
          <path d="M12 17.5V14l-3-3 4-3 2 3h2" />
        </ng-container>
        <ng-container *ngSwitchCase="'loja'">
          <path d="M3 9l1-5h16l1 5" />
          <path d="M4 9v11h16V9" />
          <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
          <path d="M10 20v-5h4v5" />
        </ng-container>
        <ng-container *ngSwitchCase="'rua'">
          <path d="M12 13v8M12 3v3" />
          <path
            d="M4 6a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h14a2 2 0 0 0 1.152-.365l3.424-2.317a1 1 0 0 0 0-1.635l-3.424-2.318A2 2 0 0 0 18 6z"
          />
        </ng-container>
        <path
          *ngSwitchCase="'casa'"
          d="M3 11 12 3l9 8M5 10v10h14V10M10 20v-6h4v6"
        />
        <ng-container *ngSwitchCase="'predio'">
          <rect x="5" y="3" width="14" height="18" rx="1" />
          <path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2" />
        </ng-container>
        <ng-container *ngSwitchCase="'relogio'">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </ng-container>
        <ng-container *ngSwitchCase="'escudo'">
          <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
          <path d="m9 12 2 2 4-4" />
        </ng-container>
        <path
          *ngSwitchCase="'pix'"
          d="M12 2.5l3 3-3 3-3-3zM12 15.5l3 3-3 3-3-3zM2.5 12l3-3 3 3-3 3zM15.5 12l3-3 3 3-3 3z"
        />
        <ng-container *ngSwitchCase="'cartao'">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20" />
        </ng-container>
        <ng-container *ngSwitchCase="'dinheiro'">
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <circle cx="12" cy="12" r="2.5" />
          <path d="M6 12h.01M18 12h.01" />
        </ng-container>
        <ng-container *ngSwitchCase="'cadeado'">
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </ng-container>
        <path *ngSwitchCase="'seta'" d="M5 12h14M12 5l7 7-7 7" />
      </ng-container>
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        line-height: 0;
      }
      svg {
        display: block;
      }
    `,
  ],
})
export class IconeComponent {
  @Input() nome: NomeIcone = 'mais';
  @Input() tamanho = 20;
}
