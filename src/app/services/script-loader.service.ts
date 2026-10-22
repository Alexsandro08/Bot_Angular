import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ScriptLoaderService {
  private carregados = new Map<string, Promise<void>>();

  /**
   * Injeta uma tag <script> no <head> e resolve quando ela termina de
   * carregar. Chamadas repetidas para a mesma URL reaproveitam a mesma
   * promise (não injeta duas vezes nem recarrega desnecessariamente).
   */
  carregar(src: string): Promise<void> {
    const existente = this.carregados.get(src);
    if (existente) {
      return existente;
    }

    const promise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () =>
        reject(new Error(`Falha ao carregar script: ${src}`));
      document.head.appendChild(script);
    });

    this.carregados.set(src, promise);
    return promise;
  }

  /** Carrega vários scripts em paralelo e resolve quando todos terminarem. */
  carregarTodos(srcs: string[]): Promise<void[]> {
    return Promise.all(srcs.map((src) => this.carregar(src)));
  }
}
