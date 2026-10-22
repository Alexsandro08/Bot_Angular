import {
  Component,
  ElementRef,
  Input,
  QueryList,
  ViewChildren,
} from '@angular/core';

@Component({
  selector: 'app-wizard-shell',
  templateUrl: './wizard-shell.component.html',
  styleUrls: ['./wizard-shell.component.scss'],
  standalone: false,
})
export class WizardShellComponent {
  /** Passo ativo no momento: 1, 2 ou 3 */
  @Input() activeStep = 1;

  @ViewChildren('line') lines?: QueryList<ElementRef<HTMLElement>>;

  /**
   * Anima a(s) linha(s) anteriores ao passo informado preenchendo de verde.
   * Chamado pela página antes de navegar pra próxima etapa.
   */
  fillLinesUpTo(step: number): void {
    this.lines?.forEach((line, index) => {
      if (index < step - 1) {
        line.nativeElement.classList.add('filled');
      }
    });
  }
}
