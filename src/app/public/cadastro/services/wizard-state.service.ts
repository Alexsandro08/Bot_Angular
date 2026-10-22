import { Injectable } from '@angular/core';

export interface DadosRestaurante {
  nome: string;
  telefone: string;
  cep: string;
  rua: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: string;
  cnpj?: string;
  categoria: string;
  tomBot: string;
}

export interface CardapioFoto {
  file: File;
  previewUrl: string;
  uploadStatus: 'pendente' | 'enviando' | 'sucesso' | 'erro';
  progresso: number;
}

/**
 * Guarda o estado do wizard SOMENTE em memória (propriedades de instância).
 * Nunca grava em localStorage/sessionStorage - se a pessoa der refresh,
 * o rascunho não salvo se perde (mas a sessão no backend, via cookie
 * httpOnly, continua válida).
 */
@Injectable({
  providedIn: 'root',
})
export class WizardStateService {
  dadosRestaurante: Partial<DadosRestaurante> = {};
  cardapioFotos: CardapioFoto[] = [];
  cardapioPulado = false;

  setDadosRestaurante(dados: Partial<DadosRestaurante>): void {
    this.dadosRestaurante = { ...this.dadosRestaurante, ...dados };
  }

  addFotos(files: File[]): void {
    const novasFotos: CardapioFoto[] = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      uploadStatus: 'pendente',
      progresso: 0,
    }));
    this.cardapioFotos = [...this.cardapioFotos, ...novasFotos];
  }

  removeFoto(index: number): void {
    URL.revokeObjectURL(this.cardapioFotos[index].previewUrl);
    this.cardapioFotos = this.cardapioFotos.filter((_, i) => i !== index);
  }

  limpar(): void {
    this.cardapioFotos.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    this.dadosRestaurante = {};
    this.cardapioFotos = [];
    this.cardapioPulado = false;
  }
}
