import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CardapioArquivo {
  fotos: string[];
  pdf: string | null;
  ativo: boolean;
  podeAlternar: boolean;
  obrigatorio: boolean;
}

export interface ItemImportado {
  nome: string;
  preco: number;
  categoria: string;
  jaExiste?: boolean;
}

@Injectable({ providedIn: 'root' })
export class CardapioArquivoService {
  private apiUrl = '/api/cardapio-arquivo';

  constructor(private http: HttpClient) {}

  obter(): Observable<CardapioArquivo> {
    return this.http.get<CardapioArquivo>(this.apiUrl);
  }

  enviar(files: File[]): Observable<CardapioArquivo> {
    const form = new FormData();
    files.forEach((f) => form.append('arquivos', f));
    return this.http.post<CardapioArquivo>(this.apiUrl, form);
  }

  remover(tipo: 'foto' | 'pdf', url: string): Observable<CardapioArquivo> {
    return this.http.request<CardapioArquivo>('DELETE', this.apiUrl, {
      body: { tipo, url },
    });
  }

  definirAtivo(ativo: boolean): Observable<CardapioArquivo> {
    return this.http.put<CardapioArquivo>(`${this.apiUrl}/ativo`, { ativo });
  }

  statusImportacao(): Observable<{ pendente: boolean }> {
    return this.http.get<{ pendente: boolean }>(
      '/api/produtos/importar/status',
    );
  }

    lerProdutos(files: File[]): Observable<{ itens: ItemImportado[] }> {
    const form = new FormData();
    files.forEach((f) => form.append('arquivos', f));
    return this.http.post<{ itens: ItemImportado[] }>(
      '/api/produtos/importar/ler',
      form,
    );
  }

  confirmarProdutos(
    itens: ItemImportado[],
  ): Observable<{ criados: number; ignorados: string[] }> {
    return this.http.post<{ criados: number; ignorados: string[] }>(
      '/api/produtos/importar/confirmar',
      {
        itens: itens.map(({ nome, preco, categoria }) => ({
          nome,
          preco,
          categoria,
        })),
      },
    );
  }
}
