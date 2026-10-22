import { Component } from '@angular/core';
import { HttpEventType } from '@angular/common/http';
import { Router } from '@angular/router';
import { OnboardingApiService } from '../../services/onboarding-api.service';
import { WizardStateService } from '../../services/wizard-state.service';

const MAX_FOTOS = 10;
const MAX_TAMANHO_MB = 5;
const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp'];

@Component({
  selector: 'app-cardapio',
  templateUrl: './cardapio.component.html',
  styleUrls: ['./cardapio.component.scss'],
  standalone: false,
})
export class CardapioComponent {
  erro = '';
  enviando = false;
  mostrarAvisoPular = false;

  constructor(
    public wizard: WizardStateService,
    private api: OnboardingApiService,
    private router: Router,
  ) {}

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;

    this.erro = '';
    const arquivosValidos: File[] = [];

    for (const file of Array.from(input.files)) {
      if (!TIPOS_ACEITOS.includes(file.type)) {
        this.erro = `"${file.name}" não é uma imagem válida (use JPG, PNG ou WebP).`;
        continue;
      }
      if (file.size > MAX_TAMANHO_MB * 1024 * 1024) {
        this.erro = `"${file.name}" é maior que ${MAX_TAMANHO_MB}MB.`;
        continue;
      }
      arquivosValidos.push(file);
    }

    const totalDepois =
      this.wizard.cardapioFotos.length + arquivosValidos.length;
    if (totalDepois > MAX_FOTOS) {
      this.erro = `Máximo de ${MAX_FOTOS} fotos. Remova alguma antes de adicionar mais.`;
      return;
    }

    this.wizard.addFotos(arquivosValidos);
    input.value = ''; // permite selecionar o mesmo arquivo de novo se remover e re-adicionar
  }

  removerFoto(index: number): void {
    this.wizard.removeFoto(index);
  }

  solicitarPular(): void {
    this.mostrarAvisoPular = true;
  }

  cancelarPular(): void {
    this.mostrarAvisoPular = false;
  }

  confirmarPular(): void {
    this.wizard.cardapioPulado = true;
    this.mostrarAvisoPular = false;
    this.router.navigate(['/cadastro/confirmacao']);
  }

  enviar(): void {
    if (!this.wizard.cardapioFotos.length) {
      this.solicitarPular();
      return;
    }

    this.enviando = true;
    this.erro = '';
    const files = this.wizard.cardapioFotos.map((f) => f.file);

    this.api.enviarCardapio(files).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          const progresso = Math.round((event.loaded / event.total) * 100);
          this.wizard.cardapioFotos.forEach((f) => (f.progresso = progresso));
        }
        if (event.type === HttpEventType.Response) {
          this.wizard.cardapioFotos.forEach(
            (f) => (f.uploadStatus = 'sucesso'),
          );
          this.enviando = false;
          this.router.navigate(['/cadastro/confirmacao']);
        }
      },
      error: () => {
        this.wizard.cardapioFotos.forEach((f) => (f.uploadStatus = 'erro'));
        this.enviando = false;
        this.erro = 'Falha ao enviar as fotos. Tente novamente.';
      },
    });
  }
}
