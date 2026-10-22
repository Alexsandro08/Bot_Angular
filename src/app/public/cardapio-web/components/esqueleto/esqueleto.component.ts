import { Component, Input } from '@angular/core';

/** Bloco cinza animado usado enquanto o cardápio carrega. */
@Component({
  selector: 'app-cw-esqueleto',
  standalone: false,
  template: `<div class="sk" [style.height.px]="altura" [style.width]="largura" [style.border-radius.px]="raio"></div>`,
  styles: [`
    :host { display: block; }
    .sk {
      background: linear-gradient(90deg, #EAECEF 25%, #F4F5F7 50%, #EAECEF 75%);
      background-size: 200% 100%;
      animation: brilho 1.4s linear infinite;
    }
    @keyframes brilho { to { background-position: -200% 0; } }
    @media (prefers-reduced-motion: reduce) { .sk { animation: none; } }
  `],
})
export class EsqueletoComponent {
  @Input() altura = 16;
  @Input() largura = '100%';
  @Input() raio = 10;
}
