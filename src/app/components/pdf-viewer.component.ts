import { Component, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { PdfService } from '../services/pdf.service';

/** Mostra as páginas de um PDF desenhadas com pdf.js (funciona igual em qualquer navegador). */
@Component({
  selector: 'app-pdf-viewer',
  template: `
    @if (erro()) {
      <p class="msg erro">{{ erro() }}</p>
    }
    @if (carregando()) {
      <p class="dica">Abrindo o PDF…</p>
    }
    <div class="pdf-paginas" #paginas></div>
  `,
})
export class PdfViewerComponent {
  readonly dataUrl = input.required<string>();
  private readonly pdf = inject(PdfService);
  private readonly paginas = viewChild.required<ElementRef<HTMLDivElement>>('paginas');
  readonly carregando = signal(false);
  readonly erro = signal('');
  private geracao = 0;

  constructor() {
    effect(() => {
      const url = this.dataUrl();
      const alvo = this.paginas().nativeElement;
      void this.desenhar(url, alvo);
    });
  }

  private async desenhar(url: string, alvo: HTMLDivElement) {
    const minha = ++this.geracao;
    alvo.replaceChildren();
    this.erro.set('');
    if (!url) {
      this.erro.set('O arquivo do PDF não está mais salvo neste navegador. Envie o PDF de novo para vê-lo aqui.');
      return;
    }
    this.carregando.set(true);
    try {
      const doc = await this.pdf.abrir(url);
      const larguraCss = 794; // largura de uma folha A4 a 96 dpi
      for (let p = 1; p <= doc.numPages; p++) {
        if (minha !== this.geracao) break;
        const page = await doc.getPage(p);
        const base = page.getViewport({ scale: 1 });
        const escala = (larguraCss / base.width) * Math.min(window.devicePixelRatio || 1, 2);
        const vp = page.getViewport({ scale: escala });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        canvas.className = 'pdf-pagina';
        canvas.setAttribute('aria-label', `Página ${p} do PDF`);
        alvo.appendChild(canvas);
        await page.render({ canvas, viewport: vp }).promise;
      }
      await doc.loadingTask.destroy();
    } catch (e) {
      this.erro.set('Não foi possível mostrar o PDF: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      if (minha === this.geracao) this.carregando.set(false);
    }
  }
}
