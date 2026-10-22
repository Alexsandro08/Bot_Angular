import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Produto } from '../../models/cardapio.models';

@Component({
  selector: 'app-produto-card',
  standalone: false,
  templateUrl: './produto-card.component.html',
  styleUrl: './produto-card.component.scss',
})
export class ProdutoCardComponent {
  @Input({ required: true }) produto!: Produto;
  @Output() abrir = new EventEmitter<Produto>();

  get inicial(): string {
    return this.produto.nome.charAt(0).toUpperCase();
  }
}
