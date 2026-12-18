import { Injectable } from '@angular/core';
import type { PDFDocumentProxy } from 'pdfjs-dist';

export interface PdfCarregado {
  nome: string;
  /** Conteúdo do PDF em data URL (para reabrir depois sem pedir o arquivo de novo). */
  dataUrl: string;
  /** Texto extraído, com quebras de linha. */
  texto: string;
  paginas: number;
}

/** Leitura de PDF 100% no navegador, com pdf.js (carregado sob demanda). */
@Injectable({ providedIn: 'root' })
export class PdfService {
  private pdfjs?: typeof import('pdfjs-dist');

  private async lib() {
    if (!this.pdfjs) {
      this.pdfjs = await import('pdfjs-dist');
      // O worker é copiado para a raiz do site pelo angular.json.
      this.pdfjs.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.mjs';
    }
    return this.pdfjs;
  }

  async abrir(dados: ArrayBuffer | string): Promise<PDFDocumentProxy> {
    const lib = await this.lib();
    const bytes = typeof dados === 'string' ? dataUrlParaBytes(dados) : new Uint8Array(dados.slice(0));
    return lib.getDocument({ data: bytes }).promise;
  }

  async carregarArquivo(arquivo: File): Promise<PdfCarregado> {
    if (arquivo.type !== 'application/pdf' && !arquivo.name.toLowerCase().endsWith('.pdf'))
      throw new Error('O arquivo precisa ser um PDF.');
    if (arquivo.size > 10 * 1024 * 1024) throw new Error('O PDF passa de 10 MB. Envie um arquivo menor.');
    const buffer = await arquivo.arrayBuffer();
    const doc = await this.abrir(buffer);
    const texto = await this.extrairTexto(doc);
    const paginas = doc.numPages;
    await doc.loadingTask.destroy();
    if (texto.replace(/\s/g, '').length < 80)
      throw new Error(
        'Não encontrei texto neste PDF. Ele parece ser uma imagem escaneada. Exporte o currículo como PDF a partir do Word, Google Docs ou Overleaf e tente de novo.',
      );
    return { nome: arquivo.name, dataUrl: bytesParaDataUrl(new Uint8Array(buffer)), texto, paginas };
  }

  /** Junta o texto das páginas, respeitando quebras de linha. */
  async extrairTexto(doc: PDFDocumentProxy): Promise<string> {
    const paginas: string[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const conteudo = await page.getTextContent();
      let linha = '';
      let ultimoY: number | null = null;
      const linhas: string[] = [];
      for (const item of conteudo.items) {
        if (!('str' in item)) continue;
        const y = item.transform[5];
        if (ultimoY !== null && Math.abs(y - ultimoY) > 2 && linha.trim()) {
          linhas.push(linha.trim());
          linha = '';
        }
        linha += item.str;
        if (item.hasEOL) {
          linhas.push(linha.trim());
          linha = '';
        }
        ultimoY = y;
      }
      if (linha.trim()) linhas.push(linha.trim());
      paginas.push(linhas.filter(Boolean).join('\n'));
    }
    return paginas.join('\n\n');
  }
}

function bytesParaDataUrl(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return 'data:application/pdf;base64,' + btoa(bin);
}

function dataUrlParaBytes(url: string): Uint8Array {
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
