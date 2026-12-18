import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of, throwError, timer } from 'rxjs';
import { delay, shareReplay, switchMap } from 'rxjs/operators';
import {
  PedidoRequest,
  PedidoResposta,
  RestaurantePublico,
} from '../models/cardapio.models';
import { environment } from '../../../../environments/environment';

/**
 * true  = dados de mentira, com fotos extras, adicionais e ingredientes (para ver o modal completo)
 * false = API real (o backend ainda NÃO devolve fotos/grupos/ingredientes: o modal fica simples)
 */
const USAR_MOCK = false;

/** AJUSTE: trocar pelo padrão de URL das suas outras services */
const API_URL = environment.apiUrl;

// Rota pública (sem login): GET {apiUrl}/api/public/cardapio/:slug
// Responde 404 se o restaurante não for Pro, estiver expirado ou tiver desligado o cardápio web.

const FOTO = (id: string) =>
  `https://images.unsplash.com/photo-${id}?w=640&q=80&auto=format&fit=crop`;

function montarMock(slug: string): RestaurantePublico {
  return {
    slug,
    nome: 'Burgueria Artesanal da Esquina',
    tagline: '🍔 Os melhores hambúrgueres da cidade, feitos com paixão.',
    // coloque banner.jpg e avatar.jpg em public/assets/ (se faltarem, a tela mostra o degradê e a inicial)
    banner: 'assets/banner.jpg',
    logo: 'assets/avatar.jpg',
    endereco: 'Rua das Flores, 120 - Centro, Campina Grande',
    aberto: true,
    horarioTexto: 'Aberto até as 23h',
    tempoEntrega: '35–45 min',
    taxaEntregaCentavos: 500,
    pedidoMinimoCentavos: 2000,
    whatsapp: '5583999999999',
    chavePix: 'pix@burgueriadaesquina.com.br',
    categorias: [
      { id: 'burgers', nome: 'Hambúrgueres' },
      { id: 'porcoes', nome: 'Porções' },
      { id: 'bebidas', nome: 'Bebidas' },
      { id: 'sobremesas', nome: 'Sobremesas' },
    ],
    produtos: [
      {
        id: 'p1',
        categoriaId: 'burgers',
        nome: 'X-Tudo Mega',
        precoCentavos: 3850,
        destaque: true,
        descricao:
          'Pão brioche, 2 carnes, cheddar, bacon, ovo, alface e tomate.',
        foto: FOTO('1568901346375-23c9450c58cd'),
        fotos: [
          FOTO('1568901346375-23c9450c58cd'),
          FOTO('1594212699903-ec8a3eca50f5'),
          FOTO('1550547660-d9450f859349'),
        ],
        ingredientes: ['Cebola', 'Tomate', 'Alface', 'Ovo', 'Bacon'],
        grupos: [
          {
            id: 'g-ponto',
            titulo: 'Ponto da carne',
            minimo: 1,
            maximo: 1,
            opcoes: [
              { id: 'mal', nome: 'Mal passada', precoCentavos: 0 },
              { id: 'ponto', nome: 'Ao ponto', precoCentavos: 0 },
              { id: 'bem', nome: 'Bem passada', precoCentavos: 0 },
            ],
          },
          {
            id: 'g-adic',
            titulo: 'Adicionais',
            minimo: 0,
            maximo: 5,
            opcoes: [
              { id: 'bacon', nome: 'Bacon extra', precoCentavos: 400 },
              { id: 'cheddar', nome: 'Cheddar cremoso', precoCentavos: 300 },
              { id: 'ovo', nome: 'Ovo', precoCentavos: 250 },
              { id: 'molho', nome: 'Molho da casa', precoCentavos: 200 },
            ],
          },
        ],
      },
      {
        id: 'p2',
        categoriaId: 'burgers',
        nome: 'Veggie Deluxe',
        precoCentavos: 3200,
        destaque: true,
        descricao:
          'Hambúrguer de grão de bico, queijo coalho, rúcula e molho pesto.',
        foto: FOTO('1594212699903-ec8a3eca50f5'),
        fotos: [
          FOTO('1594212699903-ec8a3eca50f5'),
          FOTO('1550547660-d9450f859349'),
        ],
        ingredientes: ['Rúcula', 'Molho pesto', 'Queijo coalho'],
      },
      {
        id: 'p3',
        categoriaId: 'burgers',
        nome: 'X-Salada',
        precoCentavos: 2500,
        descricao: 'Pão, carne, queijo, alface e tomate.',
        foto: FOTO('1550547660-d9450f859349'),
        ingredientes: ['Alface', 'Tomate', 'Queijo'],
      },
      {
        id: 'p4',
        categoriaId: 'burgers',
        nome: 'X-Bacon',
        precoCentavos: 2800,
        descricao: 'Hambúrguer com bacon crocante e cheddar derretido.',
      },
      {
        id: 'p5',
        categoriaId: 'porcoes',
        nome: 'Batata frita',
        precoCentavos: 1800,
        descricao: 'Porção crocante, com sal e páprica.',
        grupos: [
          {
            id: 'g-tam',
            titulo: 'Tamanho',
            minimo: 1,
            maximo: 1,
            opcoes: [
              { id: 'p', nome: 'Individual', precoCentavos: 0 },
              { id: 'g', nome: 'Para dividir', precoCentavos: 600 },
            ],
          },
          {
            id: 'g-mol',
            titulo: 'Molhos',
            minimo: 0,
            maximo: 2,
            opcoes: [
              { id: 'barbecue', nome: 'Barbecue', precoCentavos: 300 },
              { id: 'alho', nome: 'Maionese de alho', precoCentavos: 300 },
            ],
          },
        ],
      },
      {
        id: 'p6',
        categoriaId: 'porcoes',
        nome: 'Anéis de cebola',
        precoCentavos: 2200,
        descricao: 'Empanados na hora, acompanham molho barbecue.',
      },
      {
        id: 'p7',
        categoriaId: 'bebidas',
        nome: 'Refrigerante lata',
        precoCentavos: 600,
        descricao: '350 ml.',
        grupos: [
          {
            id: 'g-sabor',
            titulo: 'Sabor',
            minimo: 1,
            maximo: 1,
            opcoes: [
              { id: 'coca', nome: 'Coca-Cola', precoCentavos: 0 },
              { id: 'guarana', nome: 'Guaraná', precoCentavos: 0 },
              { id: 'fanta', nome: 'Fanta Laranja', precoCentavos: 0 },
            ],
          },
        ],
      },
      {
        id: 'p8',
        categoriaId: 'bebidas',
        nome: 'Suco natural',
        precoCentavos: 900,
        disponivel: false,
        descricao: 'Laranja ou maracujá, 400 ml.',
      },
      {
        id: 'p9',
        categoriaId: 'sobremesas',
        nome: 'Brownie com sorvete',
        precoCentavos: 1400,
        descricao: 'Brownie quente com uma bola de sorvete de creme.',
      },
    ],
  };
}

@Injectable({ providedIn: 'root' })
export class CardapioApiService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, Observable<RestaurantePublico>>();

  /** Guarda a resposta por slug para o checkout não refazer a chamada. */
  obter(slug: string): Observable<RestaurantePublico> {
    let requisicao = this.cache.get(slug);
    if (!requisicao) {
      requisicao = this.buscar(slug).pipe(
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.cache.set(slug, requisicao);
    }
    return requisicao;
  }

  obterPreview(): Observable<RestaurantePublico> {
    return this.http.get<RestaurantePublico>(
      `${API_URL}/api/cardapio-web/preview`,
    );
  }

  criarPedido(slug: string, corpo: PedidoRequest): Observable<PedidoResposta> {
    if (USAR_MOCK) {
      return of({
        numPedido: 1234,
        pagamento: corpo.pagamento.forma,
        tipo: corpo.entrega.tipo,
        subtotalCentavos: 0,
        taxaEntregaCentavos: 0,
        totalCentavos: 0,
      }).pipe(delay(700));
    }
    return this.http.post<PedidoResposta>(
      `${API_URL}/api/public/cardapio/${encodeURIComponent(slug)}/pedidos`,
      corpo,
    );
  }

  private buscar(slug: string): Observable<RestaurantePublico> {
    if (USAR_MOCK) {
      // Para testar a tela de "não encontrado": /cardapio/inexistente
      if (slug === 'inexistente') {
        return timer(500).pipe(
          switchMap(() => throwError(() => new Error('404'))),
        );
      }
      return of(montarMock(slug)).pipe(delay(500));
    }
    return this.http.get<RestaurantePublico>(
      `${API_URL}/api/public/cardapio/${encodeURIComponent(slug)}`,
    );
  }
}
