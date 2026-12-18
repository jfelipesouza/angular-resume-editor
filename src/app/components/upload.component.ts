import { Component, inject, signal } from '@angular/core';
import { CurriculoStore } from '../services/curriculo.store';
import { IaService, Provedor } from '../services/ia.service';
import { PdfCarregado, PdfService } from '../services/pdf.service';
import { extracaoBasica } from '../logic/extracao';
import { valorDe } from '../logic/caminho';

/** Tela inicial: envio do currículo em PDF. */
@Component({
  selector: 'app-upload',
  template: `
    @let cfg = store.config();
    <div class="upload">
      <div class="upload-texto">
        <h1>Seu currículo, ajustado para cada vaga. Sem inventar nada.</h1>
        <p>
          Envie o currículo em PDF. O site lê o arquivo aqui no seu navegador, organiza o conteúdo para você editar e
          depois adapta cada versão à descrição da vaga, sempre conferindo com o original.
        </p>
      </div>

      <label
        class="dropzone"
        [class.arrastando]="arrastando()"
        [class.ocupado]="etapa() !== ''"
        (dragover)="$event.preventDefault(); arrastando.set(true)"
        (dragleave)="arrastando.set(false)"
        (drop)="soltar($event)"
      >
        <input type="file" accept="application/pdf,.pdf" (change)="escolher($event)" hidden [disabled]="etapa() !== ''" />
        @if (etapa()) {
          <span class="spinner" aria-hidden="true"></span>
          <strong>{{ etapa() }}</strong>
        } @else {
          <svg viewBox="0 0 48 60" width="48" height="60" aria-hidden="true">
            <path d="M4 2h28l12 12v42a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="#fff" stroke="#143c78" stroke-width="2.5" />
            <path d="M32 2v12h12" fill="none" stroke="#143c78" stroke-width="2.5" />
            <rect x="9" y="36" width="30" height="13" rx="2" fill="#143c78" />
            <text x="24" y="46" text-anchor="middle" font-size="9" font-weight="700" fill="#fff" font-family="sans-serif">PDF</text>
          </svg>
          <strong>Arraste o PDF do currículo aqui</strong>
          <span>ou clique para escolher o arquivo</span>
        }
      </label>
      @if (erro()) {
        <p class="msg erro">{{ erro() }}</p>
        @if (pdfPendente()) {
          <button (click)="semIa()">Continuar sem IA (organização básica)</button>
        }
      }

      <section class="painel modo">
        <h3>Como organizar o conteúdo do PDF</h3>
        <div class="opcoes">
          <label class="opcao" [class.ativa]="modo() === 'ia'">
            <input type="radio" name="modo" [checked]="modo() === 'ia'" (change)="modo.set('ia')" />
            <span><b>Com IA</b> (recomendado): transcreve o texto fielmente em seções, experiências e tópicos.</span>
          </label>
          <label class="opcao" [class.ativa]="modo() === 'basico'">
            <input type="radio" name="modo" [checked]="modo() === 'basico'" (change)="modo.set('basico')" />
            <span><b>Sem IA</b>: separa pelas seções do PDF. Você ajusta as experiências no editor.</span>
          </label>
        </div>

        @if (modo() === 'ia') {
          <div class="grade2">
            <label>Serviço
              <select [value]="cfg.provedor" (change)="setProvedor($event)">
                <option value="gemini">Google Gemini (tem plano gratuito)</option>
                <option value="claude">Claude (Anthropic)</option>
              </select>
            </label>
            <label>Chave da API
              <input
                type="password"
                autocomplete="off"
                [placeholder]="cfg.provedor === 'gemini' ? 'Crie em aistudio.google.com' : 'Crie em console.anthropic.com'"
                [value]="cfg.provedor === 'gemini' ? cfg.chaveGemini : cfg.chaveClaude"
                (input)="setChave($event)"
              />
            </label>
          </div>
          <p class="dica">A chave fica salva só neste navegador. Nada passa por servidor nosso: não existe servidor.</p>
        }
      </section>
    </div>
  `,
})
export class UploadComponent {
  readonly store = inject(CurriculoStore);
  private readonly pdfs = inject(PdfService);
  private readonly ia = inject(IaService);

  readonly modo = signal<'ia' | 'basico'>('ia');
  readonly etapa = signal('');
  readonly erro = signal('');
  readonly arrastando = signal(false);
  readonly pdfPendente = signal<PdfCarregado | null>(null);

  setProvedor(e: Event) {
    this.store.config.update((c) => ({ ...c, provedor: valorDe(e) as Provedor }));
  }

  setChave(e: Event) {
    const v = valorDe(e).trim();
    this.store.config.update((c) => (c.provedor === 'gemini' ? { ...c, chaveGemini: v } : { ...c, chaveClaude: v }));
  }

  escolher(e: Event) {
    const input = e.target as HTMLInputElement;
    const arq = input.files?.[0];
    input.value = '';
    if (arq) void this.processar(arq);
  }

  soltar(e: DragEvent) {
    e.preventDefault();
    this.arrastando.set(false);
    const arq = e.dataTransfer?.files?.[0];
    if (arq && !this.etapa()) void this.processar(arq);
  }

  private async processar(arquivo: File) {
    this.erro.set('');
    this.pdfPendente.set(null);
    let pdf: PdfCarregado;
    try {
      this.etapa.set('Lendo o PDF…');
      pdf = await this.pdfs.carregarArquivo(arquivo);
    } catch (e) {
      this.etapa.set('');
      this.erro.set(e instanceof Error ? e.message : String(e));
      return;
    }

    if (this.modo() === 'basico') {
      this.etapa.set('');
      this.store.iniciarCom(pdf, extracaoBasica(pdf.texto));
      return;
    }

    if (!this.ia.temChave(this.store.config())) {
      this.etapa.set('');
      this.pdfPendente.set(pdf);
      this.erro.set('Informe a chave da API abaixo e envie o PDF de novo, ou continue sem IA.');
      return;
    }

    try {
      this.etapa.set('Organizando o conteúdo com IA…');
      const base = await this.ia.extrair(pdf.texto, this.store.config());
      this.store.iniciarCom(pdf, base);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.pdfPendente.set(pdf);
      this.erro.set(
        (msg.includes('Failed to fetch') ? 'Não foi possível conectar à API.' : msg) + ' Você pode tentar de novo ou continuar sem IA.',
      );
    } finally {
      this.etapa.set('');
    }
  }

  semIa() {
    const pdf = this.pdfPendente();
    if (pdf) this.store.iniciarCom(pdf, extracaoBasica(pdf.texto));
  }
}
