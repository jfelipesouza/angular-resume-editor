import { computed, effect, Injectable, signal } from '@angular/core';
import { Curriculo, RespostaIA } from '../models/curriculo.model';
import { calcularCobertura } from '../logic/cobertura';
import { indiceItens, verificar } from '../logic/verificador';
import { conferirComPdf, curriculoVazio, diagnosticar } from '../logic/extracao';
import { CONFIG_PADRAO, ConfigIA } from './ia.service';
import { PdfCarregado } from './pdf.service';

const CHAVE = 'curriculo-ia:v2';
const CHAVE_PDF = 'curriculo-ia:pdf';

interface Estado {
  base: Curriculo;
  adaptado: Curriculo | null;
  vaga: string;
  lacunas: string[];
  observacoes: string[];
  config: ConfigIA;
  /** Metadados do PDF (o arquivo em si fica em outra chave, por ser grande). */
  pdfInfo: Omit<PdfCarregado, 'dataUrl'> | null;
}

function ler<T>(chave: string, padrao: T): T {
  try {
    const v = localStorage.getItem(chave);
    return v ? (JSON.parse(v) as T) : padrao;
  } catch {
    return padrao;
  }
}

/** Estado da aplicação, guardado no localStorage do navegador. */
@Injectable({ providedIn: 'root' })
export class CurriculoStore {
  private readonly salvo = ler<Partial<Estado>>(CHAVE, {});

  readonly base = signal<Curriculo>(this.salvo.base ?? curriculoVazio());
  readonly adaptado = signal<Curriculo | null>(this.salvo.adaptado ?? null);
  readonly vaga = signal<string>(this.salvo.vaga ?? '');
  readonly lacunas = signal<string[]>(this.salvo.lacunas ?? []);
  readonly observacoes = signal<string[]>(this.salvo.observacoes ?? []);
  readonly config = signal<ConfigIA>({ ...CONFIG_PADRAO, ...(this.salvo.config ?? {}) });
  readonly pdf = signal<PdfCarregado | null>(
    this.salvo.pdfInfo ? { ...this.salvo.pdfInfo, dataUrl: ler<string>(CHAVE_PDF, '') } : null,
  );

  /** O site começa pela tela de upload enquanto não houver currículo. */
  readonly iniciado = computed(() => {
    const b = this.base();
    return !!(b.nome || b.resumo || b.experiencias.length);
  });

  /** Qual versão aparece na pré-visualização e na exportação. */
  readonly exibir = signal<'pdf' | 'base' | 'adaptado'>(this.salvo.adaptado ? 'adaptado' : 'base');

  readonly atual = computed<Curriculo>(() =>
    this.exibir() === 'adaptado' && this.adaptado() ? this.adaptado()! : this.base(),
  );

  readonly alertas = computed(() => {
    const a = this.adaptado();
    return a ? verificar(this.base(), a) : [];
  });

  /** Conferência da base com o texto do PDF enviado. */
  readonly alertasPdf = computed(() => {
    const p = this.pdf();
    return p ? conferirComPdf(this.base(), p.texto) : [];
  });

  readonly diagnostico = computed(() => diagnosticar(this.base(), this.pdf()?.paginas ?? null));

  readonly cobertura = computed(() => calcularCobertura(this.vaga(), this.base(), this.atual()));

  readonly itensBase = computed(() => indiceItens(this.base()));

  constructor() {
    // Remove dados da versão antiga, que vinha com um currículo de exemplo.
    try {
      localStorage.removeItem('curriculo-ia:v1');
    } catch {
      /* sem acesso ao armazenamento */
    }
    effect(() => {
      const p = this.pdf();
      const estado: Estado = {
        base: this.base(),
        adaptado: this.adaptado(),
        vaga: this.vaga(),
        lacunas: this.lacunas(),
        observacoes: this.observacoes(),
        config: this.config(),
        pdfInfo: p ? { nome: p.nome, texto: p.texto, paginas: p.paginas } : null,
      };
      try {
        localStorage.setItem(CHAVE, JSON.stringify(estado));
      } catch {
        /* armazenamento indisponível: segue só em memória */
      }
    });
    effect(() => {
      const p = this.pdf();
      try {
        if (p?.dataUrl) localStorage.setItem(CHAVE_PDF, JSON.stringify(p.dataUrl));
        else localStorage.removeItem(CHAVE_PDF);
      } catch {
        /* PDF grande demais para o localStorage: fica só nesta sessão */
      }
    });
  }

  /** Começa do zero com um novo PDF e o currículo extraído dele. */
  iniciarCom(pdf: PdfCarregado, base: Curriculo) {
    this.pdf.set(pdf);
    this.base.set(base);
    this.adaptado.set(null);
    this.lacunas.set([]);
    this.observacoes.set([]);
    this.exibir.set('pdf');
  }

  /** Volta para a tela de upload (mantém a vaga e as configurações). */
  recomecar() {
    this.pdf.set(null);
    this.base.set(curriculoVazio());
    this.descartarAdaptado();
  }

  alterarBase(fn: (c: Curriculo) => void) {
    const c = structuredClone(this.base());
    fn(c);
    this.base.set(c);
  }

  alterarAdaptado(fn: (c: Curriculo) => void) {
    const a = this.adaptado();
    if (!a) return;
    const c = structuredClone(a);
    fn(c);
    this.adaptado.set(c);
  }

  definirAdaptado(c: Curriculo, r?: RespostaIA) {
    this.adaptado.set(c);
    this.lacunas.set(r?.lacunas ?? []);
    this.observacoes.set(r?.observacoes ?? []);
    this.exibir.set('adaptado');
  }

  /** Cria uma versão para a vaga copiando a base, para editar à mão sem IA. */
  copiarBaseParaAdaptado() {
    const c = structuredClone(this.base());
    for (const e of c.experiencias) for (const s of e.secoes) for (const i of s.itens) i.origem = [i.id];
    this.definirAdaptado(c);
  }

  descartarAdaptado() {
    this.adaptado.set(null);
    this.lacunas.set([]);
    this.observacoes.set([]);
    if (this.exibir() === 'adaptado') this.exibir.set('base');
  }
}
