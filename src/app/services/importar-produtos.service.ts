import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';
import {
  CardapioArquivoService,
  ItemImportado,
} from './cardapio-arquivo.service';
import { CATEGORIAS_PRODUTO } from './produtos.service';

const BASE = {
  showCancelButton: true,
  cancelButtonText: 'Cancelar',
  background: '#252936',
  color: '#fff',
};

@Injectable({ providedIn: 'root' })
export class ImportarProdutosService {
  constructor(private api: CardapioArquivoService) {}

  /** Fluxo completo: escolher arquivo → ler → revisar → criar. Resolve com a quantidade criada. */
  async abrir(): Promise<number> {
    const itens = await this.escolherELer();
    if (!itens) return 0;
    return this.revisar(itens);
  }

  private esc(t: string): string {
    return t.replace(
      /[&<>"']/g,
      (c) =>
        (
          ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
          }) as Record<string, string>
        )[c],
    );
  }

  /** Reduz a foto antes de enviar: menos pixels = menos tokens para o modelo ler. */
  private async reduzirImagem(file: File, ladoMax = 1400): Promise<File> {
    if (!file.type.startsWith('image/')) return file;
    try {
      const bmp = await createImageBitmap(file);
      const escala = Math.min(1, ladoMax / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * escala);
      canvas.height = Math.round(bmp.height * escala);
      canvas
        .getContext('2d')!
        .drawImage(bmp, 0, 0, canvas.width, canvas.height);
      bmp.close();
      const blob: Blob | null = await new Promise((r) =>
        canvas.toBlob(r, 'image/jpeg', 0.75),
      );
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', {
        type: 'image/jpeg',
      });
    } catch {
      return file;
    }
  }

  private async escolherELer(): Promise<ItemImportado[] | null> {
    const r: any = await Swal.fire({
      ...BASE,
      width: '520px',
      title: 'Importar produtos do cardápio',
      html: `
        <p style="color:#8892a4; font-size:13px; margin:0 0 14px; text-align:left;">
          Escolha as fotos (até 6) ou 1 PDF do cardápio. O arquivo só é lido para
          criar os produtos, <b>não fica salvo</b>.
        </p>
        <input id="imp-arquivos" type="file" multiple
               accept="image/jpeg,image/png,image/webp,application/pdf"
               style="width:100%; padding:10px; border:1px dashed #363b4a; border-radius:8px; color:#8892a4;">
      `,
      confirmButtonText: 'Ler cardápio',
      confirmButtonColor: '#4f8cff',
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      preConfirm: async () => {
        const files = Array.from(
          (document.getElementById('imp-arquivos') as HTMLInputElement)
            ?.files ?? [],
        );
        if (!files.length) {
          Swal.showValidationMessage('Escolha pelo menos um arquivo.');
          return false;
        }
        if (files.length > 6) {
          Swal.showValidationMessage('Escolha no máximo 6 arquivos.');
          return false;
        }
        if (files.filter((f) => f.type === 'application/pdf').length > 1) {
          Swal.showValidationMessage('Envie apenas um PDF.');
          return false;
        }
        try {
          const prontos = await Promise.all(
            files.map((f) => this.reduzirImagem(f)),
          );
          const grande = prontos.find((f) => f.size > 5 * 1024 * 1024);
          if (grande) {
            Swal.showValidationMessage(`"${grande.name}" é maior que 5 MB.`);
            return false;
          }
          const resp = await firstValueFrom(this.api.lerProdutos(prontos));
          return resp.itens;
        } catch (e: any) {
          Swal.showValidationMessage(
            e?.error?.erro || 'Não foi possível ler o cardápio agora.',
          );
          return false;
        }
      },
    });
    return r.isConfirmed && Array.isArray(r.value) ? r.value : null;
  }

  private async revisar(itens: ItemImportado[]): Promise<number> {
    if (!itens.length) {
      await Swal.fire({
        ...BASE,
        showCancelButton: false,
        icon: 'info',
        title: 'Nenhum item encontrado',
        text: 'Não conseguimos ler itens e preços nesse cardápio. Você pode cadastrar pelo botão Novo Produto.',
        confirmButtonColor: '#4f8cff',
      });
      return 0;
    }

    const categorias: string[] = [...CATEGORIAS_PRODUTO, 'Outros'];
    const campo =
      'padding:6px 8px; border-radius:6px; border:1px solid #363b4a; background:#1b1e29; color:#fff; font-size:13px;';

    const linhas = itens
      .map((it, i) => {
        const lista = categorias.includes(it.categoria)
          ? categorias
          : [...categorias, it.categoria];
        const opcoes = lista
          .map(
            (c) =>
              `<option value="${this.esc(c)}" ${c === it.categoria ? 'selected' : ''}>${this.esc(c)}</option>`,
          )
          .join('');
        return `
        <tr>
          <td style="padding:4px;"><input type="checkbox" id="imp-ck-${i}" ${it.jaExiste ? '' : 'checked'}></td>
          <td style="padding:4px;">
            <input id="imp-nome-${i}" value="${this.esc(it.nome)}" style="${campo} width:100%;">
            ${it.jaExiste ? '<small style="color:#f5a623;">já existe nos seus produtos</small>' : ''}
          </td>
          <td style="padding:4px;"><input id="imp-preco-${i}" value="${it.preco.toFixed(2).replace('.', ',')}" style="${campo} width:80px; text-align:right;"></td>
          <td style="padding:4px;"><select id="imp-cat-${i}" style="${campo}">${opcoes}</select></td>
        </tr>`;
      })
      .join('');

    const r: any = await Swal.fire({
      ...BASE,
      width: '760px',
      title: 'Confira os produtos encontrados',
      html: `
        <p style="color:#f5a623; font-size:13px; margin:0 0 12px; text-align:left;">
          ⚠️ A leitura automática pode errar nomes e preços. Corrija o que precisar
          e desmarque o que não quiser criar. O preço aqui é o que o cliente paga.
        </p>
        <div style="max-height:360px; overflow:auto; text-align:left;">
          <table style="width:100%; border-collapse:collapse; font-size:13px;">
            <thead><tr style="color:#8892a4; text-align:left;">
              <th></th><th>Nome</th><th>Preço (R$)</th><th>Categoria</th>
            </tr></thead>
            <tbody>${linhas}</tbody>
          </table>
        </div>`,
      confirmButtonText: 'OK, criar produtos',
      cancelButtonText: 'Agora não',
      confirmButtonColor: '#2ed573',
      showLoaderOnConfirm: true,
      preConfirm: () => {
        const escolhidos: ItemImportado[] = [];
        for (let i = 0; i < itens.length; i++) {
          const marcado = (
            document.getElementById(`imp-ck-${i}`) as HTMLInputElement
          )?.checked;
          if (!marcado) continue;
          const nome = (
            document.getElementById(`imp-nome-${i}`) as HTMLInputElement
          ).value.trim();
          const preco = parseFloat(
            (
              document.getElementById(`imp-preco-${i}`) as HTMLInputElement
            ).value
              .replace(/[^\d.,]/g, '')
              .replace(',', '.'),
          );
          const categoria = (
            document.getElementById(`imp-cat-${i}`) as HTMLSelectElement
          ).value;
          if (!nome || !Number.isFinite(preco) || preco <= 0) {
            Swal.showValidationMessage(
              `Confira o nome e o preço da linha ${i + 1}.`,
            );
            return false;
          }
          escolhidos.push({ nome, preco, categoria });
        }
        if (!escolhidos.length) {
          Swal.showValidationMessage('Marque pelo menos um item.');
          return false;
        }
        return firstValueFrom(this.api.confirmarProdutos(escolhidos)).catch(
          (e: any) => {
            Swal.showValidationMessage(
              e?.error?.erro || 'Não foi possível criar os produtos.',
            );
            return false;
          },
        );
      },
    });

    if (!(r.isConfirmed && r.value)) return 0;

    const ign = r.value.ignorados?.length
      ? ` ${r.value.ignorados.length} já existiam e foram ignorados.`
      : '';
    await Swal.fire({
      ...BASE,
      showCancelButton: false,
      icon: 'success',
      title: `${r.value.criados} produtos criados`,
      text: `Confira na lista.${ign} No plano Pro, descrição e fotos você completa no Cardápio Web.`,
      confirmButtonColor: '#4f8cff',
    });
    return r.value.criados as number;
  }
}
