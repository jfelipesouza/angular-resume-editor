import { Component, inject } from '@angular/core';
import { CurriculoStore } from '../services/curriculo.store';
import { Curriculo, novoId } from '../models/curriculo.model';
import { Caminho, definir, obter, valorDe } from '../logic/caminho';

/** Edição da BASE: a fonte da verdade usada pela IA e pela verificação. */
@Component({
  selector: 'app-editor',
  template: `
    @let c = store.base();
    <section class="painel destaque">
      <p class="dica">
        Esta é a sua <b>base de fatos</b>, extraída do PDF. A IA nunca acrescenta nada além do que está aqui, e a
        verificação compara tudo com este conteúdo. Confira com o PDF original ao lado e corrija o que precisar. Se você
        tem uma experiência ou tecnologia que não aparece, acrescente aqui.
      </p>
    </section>

    @if (store.pdf()) {
      @let conf = store.alertasPdf();
      <section class="painel" [class.resumo-verif]="true" [class.limpo]="!conf.length">
        <h3>Conferência com o PDF</h3>
        @if (!conf.length) {
          <p class="dica">✓ Todo o conteúdo abaixo foi encontrado no PDF enviado.</p>
        } @else {
          <p class="dica">Estes trechos têm palavras que não estão no PDF. Pode ser erro de leitura ou algo que você acrescentou:</p>
          @for (al of conf; track $index) {
            <p class="alerta" [class.erro]="al.nivel === 'erro'">
              <b>{{ al.local }}:</b> {{ al.mensagem }}
              @for (t of al.termos; track t) {<code>{{ t }}</code>}
            </p>
          }
        }
      </section>
    }

    <section class="painel">
      <h3>Diagnóstico rápido</h3>
      <ul class="diagnostico">
        @for (d of store.diagnostico(); track $index) {
          <li [class.ok]="d.ok">{{ d.ok ? '✓' : '!' }} <span>{{ d.texto }}</span></li>
        }
      </ul>
    </section>

    <section class="painel">
      <h3>Cabeçalho</h3>
      <label>Nome <input [value]="c.nome" (input)="set(['nome'], $event)" /></label>
      <label>Título <input [value]="c.titulo" (input)="set(['titulo'], $event)" /></label>
      <div class="grade2">
        <label>Local <input [value]="c.contato.local" (input)="set(['contato', 'local'], $event)" /></label>
        <label>E-mail <input [value]="c.contato.email" (input)="set(['contato', 'email'], $event)" /></label>
        <label>Telefone <input [value]="c.contato.telefone" (input)="set(['contato', 'telefone'], $event)" /></label>
        <label>LinkedIn <input [value]="c.contato.linkedin" (input)="set(['contato', 'linkedin'], $event)" /></label>
        <label>GitHub <input [value]="c.contato.github" (input)="set(['contato', 'github'], $event)" /></label>
      </div>
      <label>Resumo <textarea rows="6" [value]="c.resumo" (input)="set(['resumo'], $event)"></textarea></label>
    </section>

    @for (e of c.experiencias; track e.id; let ei = $index) {
      <section class="painel">
        <div class="cab-bloco">
          <h3>Experiência {{ ei + 1 }}</h3>
          <button class="pequeno" (click)="moverExp(ei, -1)" [disabled]="ei === 0">↑</button>
          <button class="pequeno" (click)="moverExp(ei, 1)" [disabled]="ei === c.experiencias.length - 1">↓</button>
          <button class="pequeno perigo" (click)="tirar(['experiencias'], ei)">Remover experiência</button>
        </div>
        <div class="grade2">
          <label>Cargo <input [value]="e.cargo" (input)="set(['experiencias', ei, 'cargo'], $event)" /></label>
          <label>Empresa <input [value]="e.empresa" (input)="set(['experiencias', ei, 'empresa'], $event)" /></label>
          <label>Período <input [value]="e.periodo" (input)="set(['experiencias', ei, 'periodo'], $event)" /></label>
          <label>Local / observação <input [value]="e.local" (input)="set(['experiencias', ei, 'local'], $event)" /></label>
        </div>
        @for (s of e.secoes; track s.id; let si = $index) {
          <div class="secao">
            <div class="cab-bloco">
              <input
                class="subtitulo"
                placeholder="Subtítulo da seção (opcional), ex.: Back-end"
                [value]="s.titulo"
                (input)="set(['experiencias', ei, 'secoes', si, 'titulo'], $event)"
              />
              <button class="pequeno perigo" (click)="tirar(['experiencias', ei, 'secoes'], si)">Remover seção</button>
            </div>
            @for (i of s.itens; track i.id; let ii = $index) {
              <div class="item-base">
                <textarea
                  rows="2"
                  [value]="i.texto"
                  (input)="set(['experiencias', ei, 'secoes', si, 'itens', ii, 'texto'], $event)"
                ></textarea>
                <button class="pequeno perigo" title="Remover tópico" (click)="tirar(['experiencias', ei, 'secoes', si, 'itens'], ii)">
                  ×
                </button>
              </div>
            }
            <button class="pequeno" (click)="novoItem(ei, si)">+ Tópico</button>
          </div>
        }
        <button class="pequeno" (click)="novaSecao(ei)">+ Seção</button>
      </section>
    }
    <button (click)="novaExperiencia()">+ Experiência</button>

    <section class="painel">
      <h3>Formação</h3>
      @for (f of c.formacao; track f.id; let fi = $index) {
        <div class="grade3">
          <input placeholder="Curso" [value]="f.curso" (input)="set(['formacao', fi, 'curso'], $event)" />
          <input placeholder="Instituição" [value]="f.instituicao" (input)="set(['formacao', fi, 'instituicao'], $event)" />
          <div class="item-base">
            <input placeholder="Período" [value]="f.periodo" (input)="set(['formacao', fi, 'periodo'], $event)" />
            <button class="pequeno perigo" (click)="tirar(['formacao'], fi)">×</button>
          </div>
        </div>
      }
      <button class="pequeno" (click)="novaFormacao()">+ Formação</button>
    </section>

    <section class="painel">
      <h3>Competências <small>(itens separados por vírgula)</small></h3>
      @for (k of c.competencias; track k.id; let ki = $index) {
        <div class="comp-linha">
          <input class="comp-nome" [value]="k.nome" (input)="set(['competencias', ki, 'nome'], $event)" />
          <input [value]="k.itens.join(', ')" (change)="setLista(['competencias', ki, 'itens'], $event, ',')" />
          <button class="pequeno perigo" (click)="tirar(['competencias'], ki)">×</button>
        </div>
      }
      <button class="pequeno" (click)="novaCategoria()">+ Categoria</button>
    </section>

    <section class="painel">
      <h3>Certificações <small>(uma por linha; a primeira sai em negrito)</small></h3>
      <textarea rows="6" [value]="c.certificacoes.join('\\n')" (change)="setLista(['certificacoes'], $event, '\\n')"></textarea>
      <h3>Idiomas <small>(um por linha)</small></h3>
      <textarea rows="3" [value]="c.idiomas.join('\\n')" (change)="setLista(['idiomas'], $event, '\\n')"></textarea>
    </section>

    <section class="painel">
      <h3>Backup</h3>
      <div class="acoes">
        <button (click)="exportar()">Exportar base (JSON)</button>
        <label class="botao">Importar base (JSON)<input type="file" accept="application/json" (change)="importar($event)" hidden /></label>
      </div>
    </section>
  `,
})
export class EditorComponent {
  readonly store = inject(CurriculoStore);

  private editar(fn: (c: Curriculo) => unknown) {
    this.store.alterarBase((c) => void fn(c));
  }

  set(caminho: Caminho, e: Event) {
    this.editar((c) => definir(c, caminho, valorDe(e)));
  }

  setLista(caminho: Caminho, e: Event, sep: string) {
    const itens = valorDe(e)
      .split(sep)
      .map((x) => x.trim())
      .filter(Boolean);
    this.editar((c) => definir(c, caminho, itens));
  }

  tirar(caminho: Caminho, indice: number) {
    if (!confirm('Remover este item?')) return;
    this.editar((c) => (obter(c, caminho) as unknown[]).splice(indice, 1));
  }

  moverExp(i: number, d: number) {
    this.editar((c) => {
      const x = c.experiencias;
      [x[i], x[i + d]] = [x[i + d], x[i]];
    });
  }

  novoItem(ei: number, si: number) {
    this.editar((c) => c.experiencias[ei].secoes[si].itens.push({ id: novoId(c.experiencias[ei].id + '-b'), texto: '' }));
  }

  novaSecao(ei: number) {
    this.editar((c) => {
      const e = c.experiencias[ei];
      e.secoes.push({ id: novoId(e.id + '-s'), titulo: '', itens: [{ id: novoId(e.id + '-b'), texto: '' }] });
    });
  }

  novaExperiencia() {
    this.editar((c) => {
      const id = novoId('exp');
      c.experiencias.push({
        id,
        cargo: '',
        empresa: '',
        periodo: '',
        local: '',
        secoes: [{ id: id + '-s1', titulo: '', itens: [{ id: id + '-b1', texto: '' }] }],
      });
    });
  }

  novaFormacao() {
    this.editar((c) => c.formacao.push({ id: novoId('form'), curso: '', instituicao: '', periodo: '' }));
  }

  novaCategoria() {
    this.editar((c) => c.competencias.push({ id: novoId('c'), nome: 'Nova categoria', itens: [] }));
  }

  exportar() {
    const blob = new Blob([JSON.stringify(this.store.base(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'curriculo-base.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async importar(e: Event) {
    const arq = (e.target as HTMLInputElement).files?.[0];
    if (!arq) return;
    try {
      const c = JSON.parse(await arq.text()) as Curriculo;
      if (!c.nome || !Array.isArray(c.experiencias)) throw new Error();
      this.store.base.set(c);
    } catch {
      alert('Arquivo inválido. Use um JSON exportado por este site.');
    }
  }
}
