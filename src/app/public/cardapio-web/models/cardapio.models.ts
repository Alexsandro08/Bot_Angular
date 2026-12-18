// ====================================================================
// Tipos do cardápio web
// ====================================================================

export interface Categoria {
  id: string;
  nome: string;
}

/** Uma opção dentro de um grupo (ex.: "Bacon extra", "Ao ponto"). Preço 0 = sem custo. */
export interface OpcaoProduto {
  id: string;
  nome: string;
  precoCentavos: number;
}

/**
 * Grupo de escolhas do produto, no estilo iFood.
 * minimo 1 + maximo 1  -> escolha obrigatória de uma opção (ponto da carne, tamanho)
 * minimo 0 + maximo N  -> adicionais opcionais, até N unidades no total
 */
export interface GrupoOpcoes {
  id: string;
  titulo: string;
  minimo: number;
  maximo: number;
  opcoes: OpcaoProduto[];
}

export interface Produto {
  id: string;
  nome: string;
  descricao: string;
  /** Sempre em centavos (3850 = R$ 38,50), evita erro de ponto flutuante */
  precoCentavos: number;
  foto?: string;
  /** Galeria (a primeira costuma ser a mesma de `foto`). Ausente = só `foto`. */
  fotos?: string[];
  /** Ingredientes que o cliente pode pedir para retirar (sem custo) */
  ingredientes?: string[];
  grupos?: GrupoOpcoes[];
  categoriaId: string;
  destaque?: boolean;
  /** false = esgotado (o card aparece, mas não dá para adicionar). Ausente = disponível. */
  disponivel?: boolean;
}

export interface RestaurantePublico {
  slug: string;
  nome: string;
  tagline: string;
  logo?: string;
  banner?: string;
  endereco?: string;
  /** Só aparece na tela quando existir (ainda não há sistema de avaliações) */
  avaliacao?: { nota: number; quantidade: number };
  aberto: boolean;
  horarioTexto: string;
  tempoEntrega: string;
  taxaEntregaCentavos: number;
  pedidoMinimoCentavos: number;
  /** Somente dígitos, com DDI. Ex.: 5583999999999 */
  whatsapp: string;
  chavePix: string;
  categorias: Categoria[];
  produtos: Produto[];
}

export interface OpcaoEscolhida {
  grupoId: string;
  grupoTitulo: string;
  opcaoId: string;
  nome: string;
  precoCentavos: number;
  quantidade: number;
}

export interface ItemCarrinho {
  /** produto + opções + retiradas + observação: combinações diferentes viram linhas separadas */
  chave: string;
  produto: Produto;
  quantidade: number;
  observacao: string;
  opcoes: OpcaoEscolhida[];
  /** nomes dos ingredientes que o cliente pediu para retirar */
  removidos: string[];
  /** preço de UMA unidade já com os adicionais (base + opções) */
  precoUnitarioCentavos: number;
}

export type FormaPagamento = 'pix' | 'cartao' | 'dinheiro';
export type TipoEntrega = 'entrega' | 'retirada';

// ==== pedido (POST /api/public/cardapio/:slug/pedidos) ====

export interface PedidoRequest {
  cliente: { nome: string; whatsapp: string };
  entrega: {
    tipo: TipoEntrega;
    rua?: string;
    numero?: string;
    bairro?: string;
    complemento?: string;
  };
  /** trocoPara em reais, só para dinheiro */
  pagamento: { forma: FormaPagamento; trocoPara?: number };
  itens: {
    produtoId: string;
    quantidade: number;
    observacao?: string;
    removidos?: string[];
    opcoes?: { grupoId: string; opcaoId: string; quantidade: number }[];
  }[];
}

/** Valores calculados pelo SERVIDOR: são esses que valem, não os da tela. */
export interface PedidoResposta {
  numPedido: number;
  pagamento: string;
  tipo: TipoEntrega;
  subtotalCentavos: number;
  taxaEntregaCentavos: number;
  totalCentavos: number;
  trocoParaCentavos?: number;
}