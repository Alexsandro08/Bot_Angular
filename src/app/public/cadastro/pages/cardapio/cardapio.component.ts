import { Component, OnInit } from '@angular/core';
import { HttpEventType } from '@angular/common/http';
import { Router } from '@angular/router';
import { OnboardingApiService } from '../../services/onboarding-api.service';
import { WizardStateService } from '../../services/wizard-state.service';

const MAX_ARQUIVOS = 10;
const MAX_TAMANHO_MB = 5;
const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'];
const TIPO_PDF = 'application/pdf';

@Component({
  selector: 'app-cardapio',
  templateUrl: './cardapio.component.html',
  styleUrls: ['./cardapio.component.scss'],
  standalone: false,
})
export class CardapioComponent implements OnInit {
  erro = '';
  enviando = false;
  mostrarAvisoPular = false;
  plano: 'basico' | 'pro' | null = null;

  constructor(
    public wizard: WizardStateService,
    private api: OnboardingApiService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.api.status().subscribe({
      next: (s) => (this.plano = s.plano ?? null),
      error: () => (this.plano = null),
    });
  }

  /** Só Pro pode pular. É conveniência de tela: o backend também barra no /finalizar. */
  get obrigatorio(): boolean {
    return this.plano !== 'pro';
  }

  ehPdf(file: File): boolean {
    return file.type === TIPO_PDF;
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;

    this.erro = '';
    const arquivosValidos: File[] = [];
    let pdfs = this.wizard.cardapioFotos.filter((f) =>
      this.ehPdf(f.file),
    ).length;

    for (const file of Array.from(input.files)) {
      const pdf = this.ehPdf(file);
      if (!pdf && !TIPOS_IMAGEM.includes(file.type)) {
        this.erro = `"${file.name}" não é válido (use JPG, PNG, WebP ou PDF).`;
        continue;
      }
      if (file.size > MAX_TAMANHO_MB * 1024 * 1024) {
        this.erro = `"${file.name}" é maior que ${MAX_TAMANHO_MB}MB.`;
        continue;
      }
      if (pdf) {
        if (pdfs >= 1) {
          this.erro = 'Envie apenas um PDF.';
          continue;
        }
        pdfs++;
      }
      arquivosValidos.push(file);
    }

    const totalDepois =
      this.wizard.cardapioFotos.length + arquivosValidos.length;
    if (totalDepois > MAX_ARQUIVOS) {
      this.erro = `Máximo de ${MAX_ARQUIVOS} arquivos. Remova algum antes de adicionar mais.`;
      return;
    }

    this.wizard.addFotos(arquivosValidos);
    input.value = ''; // permite selecionar o mesmo arquivo de novo se remover e re-adicionar
  }

  removerFoto(index: number): void {
    this.wizard.removeFoto(index);
  }

  solicitarPular(): void {
    if (this.obrigatorio) {
      this.erro = 'No seu plano o cardápio em foto ou PDF é obrigatório.';
      return;
    }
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
      error: (e: any) => {
        this.wizard.cardapioFotos.forEach((f) => (f.uploadStatus = 'erro'));
        this.enviando = false;
        this.erro =
          e?.error?.error || 'Falha ao enviar os arquivos. Tente novamente.';
      },
    });
  }
}
