import { Component, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { OnboardingApiService } from '../../services/onboarding-api.service';
import { WizardStateService } from '../../services/wizard-state.service';
import { WizardShellComponent } from '../../components/wizard-shell/wizard-shell.component';

interface ViaCepResponse {
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
}

interface EstadoIbge {
  sigla: string;
  nome: string;
}

@Component({
  selector: 'app-dados-restaurante',
  templateUrl: './dados-restaurante.component.html',
  styleUrls: ['./dados-restaurante.component.scss'],
  standalone: false,
})
export class DadosRestauranteComponent implements OnInit {
  @ViewChild(WizardShellComponent) shell?: WizardShellComponent;

  form: FormGroup;
  enviando = false;
  buscandoCep = false;
  erro = '';
  tooltipTomAberto = false;

  ufs: EstadoIbge[] = [];

  constructor(
    private fb: FormBuilder,
    private api: OnboardingApiService,
    private wizard: WizardStateService,
    private router: Router,
    private http: HttpClient,
  ) {
    this.form = this.fb.group({
      nome: ['', [Validators.required, Validators.minLength(2)]],
      telefone: ['', [Validators.required, Validators.pattern(/^\d{10,11}$/)]],
      cep: ['', [Validators.required, Validators.pattern(/^\d{8}$/)]],
      rua: ['', Validators.required],
      numero: ['', Validators.required],
      bairro: ['', Validators.required],
      cidade: ['', Validators.required],
      uf: ['', [Validators.required, Validators.maxLength(2)]],
      cnpj: [''],
      categoria: ['', Validators.required],
      tomBot: ['', Validators.required],
    });

    this.form.get('cep')?.valueChanges.subscribe((valor) => {
      // Remove qualquer caractere não numérico (autofill do navegador às vezes
      // insere hífen, o que quebrava a validação silenciosamente)
      const limpo = (valor ?? '').replace(/\D/g, '');
      if (limpo !== valor) {
        this.form.get('cep')?.setValue(limpo, { emitEvent: false });
      }

      const errors = this.form.get('cep')?.errors;
      if (
        errors?.['cepNaoEncontrado'] ||
        errors?.['cepFalhaBusca'] ||
        errors?.['cepInvalido']
      ) {
        this.form.get('cep')?.setErrors(null);
      }
    });
  }

  ngOnInit(): void {
    // A confirmação da assinatura e a checagem de sessão já foram feitas
    // pelo OnboardingGuard antes desta rota ser liberada — aqui só resta
    // abrir a sessão de onboarding (buscar o csrfToken).
    this.iniciarSessao();
    this.carregarEstados();

    if (Object.keys(this.wizard.dadosRestaurante).length) {
      this.form.patchValue(this.wizard.dadosRestaurante);
    }
  }

  private iniciarSessao(): void {
    this.api.iniciarSessao().subscribe({
      next: (res) => this.api.setCsrfToken(res.csrfToken),
      error: () => this.router.navigate(['/']),
    });
  }

  private carregarEstados(): void {
    this.http
      .get<
        EstadoIbge[]
      >('https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome')
      .subscribe({
        next: (estados) => (this.ufs = estados),
        error: () => {
          this.ufs = [
            { sigla: 'AC', nome: 'Acre' },
            { sigla: 'AL', nome: 'Alagoas' },
            { sigla: 'AP', nome: 'Amapá' },
            { sigla: 'AM', nome: 'Amazonas' },
            { sigla: 'BA', nome: 'Bahia' },
            { sigla: 'CE', nome: 'Ceará' },
            { sigla: 'DF', nome: 'Distrito Federal' },
            { sigla: 'ES', nome: 'Espírito Santo' },
            { sigla: 'GO', nome: 'Goiás' },
            { sigla: 'MA', nome: 'Maranhão' },
            { sigla: 'MT', nome: 'Mato Grosso' },
            { sigla: 'MS', nome: 'Mato Grosso do Sul' },
            { sigla: 'MG', nome: 'Minas Gerais' },
            { sigla: 'PA', nome: 'Pará' },
            { sigla: 'PB', nome: 'Paraíba' },
            { sigla: 'PR', nome: 'Paraná' },
            { sigla: 'PE', nome: 'Pernambuco' },
            { sigla: 'PI', nome: 'Piauí' },
            { sigla: 'RJ', nome: 'Rio de Janeiro' },
            { sigla: 'RN', nome: 'Rio Grande do Norte' },
            { sigla: 'RS', nome: 'Rio Grande do Sul' },
            { sigla: 'RO', nome: 'Rondônia' },
            { sigla: 'RR', nome: 'Roraima' },
            { sigla: 'SC', nome: 'Santa Catarina' },
            { sigla: 'SP', nome: 'São Paulo' },
            { sigla: 'SE', nome: 'Sergipe' },
            { sigla: 'TO', nome: 'Tocantins' },
          ];
        },
      });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      console.log(
        'Formulário inválido. Campos com erro:',
        this.form.errors,
        Object.entries(this.form.controls)
          .filter(([, control]) => control.invalid)
          .map(([nome, control]) => ({ campo: nome, erros: control.errors })),
      );
      return;
    }

    this.enviando = true;
    this.erro = '';
    const dados = this.form.value;

    this.api.salvarDadosRestaurante(dados).subscribe({
      next: () => {
        this.wizard.setDadosRestaurante(dados);
        this.shell?.fillLinesUpTo(2);

        setTimeout(() => {
          this.enviando = false;
          this.router.navigate(['/cadastro/cardapio']);
        }, 550);
      },
      error: () => {
        this.enviando = false;
        this.erro = 'Não foi possível salvar. Tente novamente em instantes.';
      },
    });
  }

  buscarEndereco(): void {
    const cepControl = this.form.get('cep');
    const cepDigitado = cepControl?.value ?? '';
    const cep = cepDigitado.replace(/\D/g, '');

    if (cep.length !== 8) {
      cepControl?.markAsTouched();
      cepControl?.setErrors({ ...cepControl.errors, cepInvalido: true });
      return;
    }

    this.buscandoCep = true;
    this.erro = '';

    this.http
      .get<ViaCepResponse>(`https://viacep.com.br/ws/${cep}/json/`)
      .subscribe({
        next: (res) => {
          this.buscandoCep = false;
          if (res.erro) {
            cepControl?.setErrors({ cepNaoEncontrado: true });
            cepControl?.markAsTouched();
            return;
          }
          this.form.patchValue({
            rua: res.logradouro,
            bairro: res.bairro,
            cidade: res.localidade,
            uf: res.uf,
          });
        },
        error: () => {
          this.buscandoCep = false;
          cepControl?.setErrors({ cepFalhaBusca: true });
          cepControl?.markAsTouched();
        },
      });
  }
}
