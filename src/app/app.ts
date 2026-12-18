import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { CurriculoStore } from './services/curriculo.store';
import { PreviewComponent } from './components/preview.component';
import { VagaComponent } from './components/vaga.component';
import { RevisaoComponent } from './components/revisao.component';
import { EditorComponent } from './components/editor.component';
import { ConfigComponent } from './components/config.component';
import { UploadComponent } from './components/upload.component';
import { PdfViewerComponent } from './components/pdf-viewer.component';
import { gerarLatex } from './logic/latex';

type Aba = 'vaga' | 'revisao' | 'editor' | 'config';

@Component({
  selector: 'app-root',
  imports: [PreviewComponent, VagaComponent, RevisaoComponent, EditorComponent, ConfigComponent, UploadComponent, PdfViewerComponent],
  template: `
    <header class="topo">
      <div class="marca">
        <strong>Currículo IA</strong>
        <span>Adapte o currículo para cada vaga, sem inventar nada</span>
      </div>
      @if (store.iniciado()) {
        <div class="exportar">
          <button (click)="trocar()">Enviar outro PDF</button>
          <button (click)="pdf()">Baixar PDF</button>
          <button (click)="tex()">Baixar .tex</button>
        </div>
      }
    </header>

    @if (!store.iniciado()) {
      <app-upload />
    } @else {
    <main class="layout">
      <div class="coluna-esq">
        <nav class="abas">
          <button [class.ativa]="aba() === 'editor'" (click)="aba.set('editor')">
            Editar currículo
            @if (nPdf()) {<span class="badge">{{ nPdf() }}</span>}
          </button>
          <button [class.ativa]="aba() === 'vaga'" (click)="aba.set('vaga')">Vaga e IA</button>
          <button [class.ativa]="aba() === 'revisao'" (click)="aba.set('revisao')">
            Revisão
            @if (nErros()) {<span class="badge erro">{{ nErros() }}</span>}
            @else if (nAtencao()) {<span class="badge">{{ nAtencao() }}</span>}
          </button>
          <button [class.ativa]="aba() === 'config'" (click)="aba.set('config')">Configurações</button>
        </nav>

        @switch (aba()) {
          @case ('vaga') {<app-vaga (concluido)="aba.set('revisao')" />}
          @case ('revisao') {<app-revisao />}
          @case ('editor') {<app-editor />}
          @case ('config') {<app-config />}
        }
      </div>

      <div class="coluna-dir">
        <div class="seletor">
          Ver:
          @if (store.pdf()) {
            <button [class.ativo]="store.exibir() === 'pdf'" (click)="store.exibir.set('pdf')">PDF original</button>
          }
          <button [class.ativo]="store.exibir() === 'base'" (click)="store.exibir.set('base')">Currículo editado</button>
          <button
            [class.ativo]="store.exibir() === 'adaptado'"
            [disabled]="!store.adaptado()"
            (click)="store.exibir.set('adaptado')"
          >
            Adaptado para a vaga
          </button>
        </div>
        @if (store.exibir() === 'pdf' && store.pdf()) {
          <p class="legenda">{{ store.pdf()!.nome }} · somente leitura. As edições aparecem em "Currículo editado".</p>
          <app-pdf-viewer [dataUrl]="store.pdf()!.dataUrl" />
        } @else {
          <app-preview [curriculo]="store.atual()" />
        }
      </div>
    </main>
    }
  `,
})
export class App {
  readonly store = inject(CurriculoStore);
  readonly aba = signal<Aba>(this.store.adaptado() ? 'revisao' : 'editor');

  constructor() {
    // Logo após o upload, abre o editor para conferir o que foi extraído.
    let antes = this.store.iniciado();
    effect(() => {
      const agora = this.store.iniciado();
      if (agora && !antes) untracked(() => this.aba.set('editor'));
      antes = agora;
    });
  }

  trocar() {
    if (confirm('Enviar outro PDF? O currículo atual e a versão adaptada serão substituídos.')) this.store.recomecar();
  }

  readonly nErros = computed(() => this.store.alertas().filter((a) => a.nivel === 'erro').length);
  readonly nPdf = computed(() => this.store.alertasPdf().length);
  readonly nAtencao = computed(() => this.store.alertas().filter((a) => a.nivel === 'atencao').length);

  private nomeArquivo() {
    const sufixo = this.store.exibir() === 'adaptado' && this.store.adaptado() ? '_vaga' : '';
    return this.store.atual().nome.replace(/\s+/g, '_').normalize('NFD').replace(/[^\w-]/g, '') + sufixo;
  }

  /** Usa a impressão do navegador ("Salvar como PDF"): gera PDF com texto real, legível por ATS. */
  pdf() {
    const precisaTrocar = this.store.exibir() === 'pdf';
    if (precisaTrocar) this.store.exibir.set(this.store.adaptado() ? 'adaptado' : 'base');
    // Espera a pré-visualização aparecer antes de abrir a impressão.
    setTimeout(() => {
      const titulo = document.title;
      document.title = this.nomeArquivo();
      window.print();
      document.title = titulo;
    }, precisaTrocar ? 100 : 0);
  }

  tex() {
    const blob = new Blob([gerarLatex(this.store.atual())], { type: 'application/x-tex' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = this.nomeArquivo() + '.tex';
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
