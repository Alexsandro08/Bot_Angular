import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

/** Categorias disponíveis no cadastro de produto (tela Produtos e editor do cardápio web). */
export const CATEGORIAS_PRODUTO = [
  'Lanches',
  'Bebidas',
  'Sobremesas',
  'Acompanhamentos',
  'Combos',
];

export interface OpcaoProduto {
  _id?: string;
  nome: string;
  preco: number; // reais
}

export interface GrupoProduto {
  _id?: string;
  titulo: string;
  minimo: number;
  maximo: number;
  opcoes: OpcaoProduto[];
}

export interface Produto {
  _id?: string;
  nome: string;
  preco: number;
  quantidade: number;
  status: string;
  categoria?: string;
  tempoPreparo?: number;
  descricao?: string;
  // só usados pelo cardápio web (plano Pro)
  fotos?: string[];
  ingredientes?: string[];
  grupos?: GrupoProduto[];
  destaque?: boolean;
  ordem?: number;
}

@Injectable({ providedIn: 'root' })
export class ProdutosService {
  private apiUrl = '/api/produtos';

  constructor(private http: HttpClient) {}

  listar(): Observable<Produto[]> {
    return this.http.get<Produto[]>(this.apiUrl, { withCredentials: true });
  }

  adicionar(produto: Partial<Produto>): Observable<any> {
    return this.http.post(this.apiUrl, produto, { withCredentials: true });
  }

  editar(id: string, produto: Partial<Produto>): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, produto, { withCredentials: true });
  }

  deletar(id: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`, { withCredentials: true });
  }

  /** Plano Pro. Devolve só a URL; ela entra no produto quando o dono salva. */
  enviarFoto(file: File): Observable<{ ok: boolean; url: string }> {
    const form = new FormData();
    form.append('foto', file);
    return this.http.post<{ ok: boolean; url: string }>(
      `${this.apiUrl}/fotos`,
      form,
      { withCredentials: true },
    );
  }
}