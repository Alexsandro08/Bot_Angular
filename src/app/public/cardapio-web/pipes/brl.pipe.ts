import { Pipe, PipeTransform } from '@angular/core';
import { formatarBRL } from '../../../utils/moeda';

@Pipe({ name: 'brl', standalone: false })
export class BrlPipe implements PipeTransform {
  transform(centavos: number | null | undefined): string {
    return formatarBRL(centavos ?? 0);
  }
}
