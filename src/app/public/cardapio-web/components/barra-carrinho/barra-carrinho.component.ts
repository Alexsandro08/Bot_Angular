import { Component, inject } from '@angular/core';
import { CarrinhoService } from '../../services/carrinho.service';

@Component({
  selector: 'app-barra-carrinho',
  standalone: false,
  templateUrl: './barra-carrinho.component.html',
  styleUrl: './barra-carrinho.component.scss',
})
export class BarraCarrinhoComponent {
  readonly carrinho = inject(CarrinhoService);
}
