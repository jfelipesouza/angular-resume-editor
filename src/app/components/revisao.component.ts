import { Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Caminho, definir, obter, valorDe } from '../logic/caminho';
import { CurriculoStore } from '../services/curriculo.store';
import { Alerta, diffPalavras } from '../logic/verificador';
import { Curriculo, Item } from '../models/curriculo.model';

@Component({
  selector: 'app-revisao',
  template: `
    @let a = store.adaptado();
    @if (!a) {
      <section class="painel">
        <h3>Nenhuma versão adaptada ainda</h3>
        <p class="dica">Cole uma vaga na aba <b>Vaga e IA</b> e clique em adaptar, ou crie uma versão para editar à mão.</p>
      </section>
    } @else {
      <section class="painel resumo-verif" [class.limpo]="!erros() && !atencoes()">
        @if (!erros() && !atencoes()) {
          <strong>✓ Verificação automática sem problemas.</strong>
        } @else {
          <strong>{{ erros() }} possível(is) invenção(ões)</strong> e <strong>{{ atencoes() }} ponto(s) de atenção</strong>.
        }
        <p class="dica">
          A verificação confere tecnologias, números, siglas, nomes, competências e de qual tópico real cada frase veio.
          Ela não entende o sentido das frases: leia as palavras <mark>destacadas</mark>, que são as que mudaram em relação
          ao original.
        </p>
        <div class="acoes">
          <button (click)="store.exibir.set('base')" [class.ativo]="store.exibir() === 'base'">Ver base</button>
          <button (click)="store.exibir.set('adaptado')" [class.ativo]="store.exibir() === 'adaptado'">Ver adaptado</button>
          <button class="perigo" (click)="descartar()">Descartar versão adaptada</button>
        </div>
      </section>

      <section class="painel">
        <h3>Título</h3>
        <input [value]="a.titulo" (input)="set(['titulo'], $event)" />
        <ng-container *ngTemplateOutlet="alertasTpl; context: { $implicit: porAlvo().get('titulo') }" />

        <h3>Resumo</h3>
        <textarea rows="6" [value]="a.resumo" (input)="set(['resumo'], $event)"></textarea>
        <p class="diff">
          @for (t of diff(store.base().resumo, a.resumo); track $index) {
            @if (t.novo) {<mark>{{ t.texto }}</mark>} @else {<span>{{ t.texto }}</span>}
          }
        </p>
        <button class="pequeno" (click)="restaurar('resumo')">Usar resumo da base</button>
        <ng-container *ngTemplateOutlet="alertasTpl; context: { $implicit: porAlvo().get('resumo') }" />
      </section>

      @for (e of a.experiencias; track e.id; let ei = $index) {
        <section class="painel">
          <h3>{{ e.cargo }} · {{ e.empresa }}</h3>
          @for (s of e.secoes; track s.id; let si = $index) {
            <div class="secao">
              <input
                class="subtitulo"
                placeholder="Subtítulo (opcional)"
                [value]="s.titulo"
                (input)="set(['experiencias', ei, 'secoes', si, 'titulo'], $event)"
              />
              @for (i of s.itens; track i.id; let ii = $index) {
                <div class="item" [class.com-erro]="temErro(i.id)">
                  <textarea
                    rows="3"
                    [value]="i.texto"
                    (input)="set(['experiencias', ei, 'secoes', si, 'itens', ii, 'texto'], $event)"
                  ></textarea>
                  <p class="diff">
                    @for (t of diff(textoOrigem(i), i.texto); track $index) {
                      @if (t.novo) {<mark>{{ t.texto }}</mark>} @else {<span>{{ t.texto }}</span>}
                    }
                  </p>
                  <details>
                    <summary>Baseado em {{ (i.origem ?? []).length }} tópico(s) da base</summary>
                    <ul class="origem">
                      @for (o of i.origem ?? []; track o) {
                        <li>{{ store.itensBase().get(o)?.texto ?? '(id inexistente: ' + o + ')' }}</li>
                      }
                    </ul>
                  </details>
                  <ng-container *ngTemplateOutlet="alertasTpl; context: { $implicit: porAlvo().get(i.id) }" />
                  <div class="acoes pequenas">
                    <button class="pequeno" (click)="mover(ei, si, ii, -1)" [disabled]="ii === 0">↑</button>
                    <button class="pequeno" (click)="mover(ei, si, ii, 1)" [disabled]="ii === s.itens.length - 1">↓</button>
                    <button class="pequeno" (click)="usarOriginal(ei, si, ii)" [disabled]="!textoOrigem(i)">
                      Usar texto original
                    </button>
                    <button class="pequeno perigo" (click)="remover(ei, si, ii)">Remover</button>
                  </div>
                </div>
              }
            </div>
          }
          @let fora = foraDaVersao(e.id);
          @if (fora.length) {
            <label class="adicionar">
              Adicionar tópico da base que ficou de fora:
              <select (change)="adicionar(ei, $event)">
                <option value="">Escolha…</option>
                @for (f of fora; track f.id) {<option [value]="f.id">{{ f.texto }}</option>}
              </select>
            </label>
          }
        </section>
      }

      <section class="painel">
        <h3>Competências</h3>
        @for (k of a.competencias; track k.id; let ki = $index) {
          <div class="comp-linha">
            <input class="comp-nome" [value]="k.nome" (input)="set(['competencias', ki, 'nome'], $event)" />
            <div class="chips">
              @for (x of k.itens; track x; let xi = $index) {
                <span class="chip">{{ x }}<button title="Remover" (click)="tirar(['competencias', ki, 'itens'], xi)">×</button></span>
              }
            </div>
          </div>
        }
        <ng-container *ngTemplateOutlet="alertasTpl; context: { $implicit: porAlvo().get('competencias') }" />
        <button class="pequeno" (click)="restaurar('competencias')">
          Restaurar competências da base
        </button>

        <h3>Certificações</h3>
        <div class="chips">
          @for (x of a.certificacoes; track x; let xi = $index) {
            <span class="chip">{{ x }}<button title="Remover" (click)="tirar(['certificacoes'], xi)">×</button></span>
          }
        </div>
        <ng-container *ngTemplateOutlet="alertasTpl; context: { $implicit: porAlvo().get('certificacoes') }" />
        <button class="pequeno" (click)="restaurar('certificacoes')">
          Restaurar certificações da base
        </button>
      </section>
    }

    <ng-template #alertasTpl let-lista>
      @for (al of lista ?? []; track $index) {
        <p class="alerta" [class.erro]="al.nivel === 'erro'">
          {{ al.nivel === 'erro' ? '⚠' : '•' }} {{ al.mensagem }}
          @for (t of al.termos; track t) {<code>{{ t }}</code>}
        </p>
      }
    </ng-template>
  `,
  imports: [NgTemplateOutlet],
})
export class RevisaoComponent {
  readonly store = inject(CurriculoStore);

  readonly erros = computed(() => this.store.alertas().filter((a) => a.nivel === 'erro').length);
  readonly atencoes = computed(() => this.store.alertas().filter((a) => a.nivel === 'atencao').length);
  readonly porAlvo = computed(() => {
    const m = new Map<string, Alerta[]>();
    for (const a of this.store.alertas()) m.set(a.alvo, [...(m.get(a.alvo) ?? []), a]);
    return m;
  });

  editar(fn: (c: Curriculo) => unknown) {
    this.store.alterarAdaptado((c) => void fn(c));
  }

  set(caminho: Caminho, e: Event) {
    this.editar((c) => definir(c, caminho, valorDe(e)));
  }

  tirar(caminho: Caminho, indice: number) {
    this.editar((c) => (obter(c, caminho) as unknown[]).splice(indice, 1));
  }

  restaurar(campo: 'resumo' | 'competencias' | 'certificacoes') {
    this.editar((c) => definir(c, [campo], structuredClone(this.store.base()[campo])));
  }

  diff(antes: string, depois: string) {
    return diffPalavras(antes, depois);
  }

  textoOrigem(i: Item): string {
    return (i.origem ?? [])
      .map((o) => this.store.itensBase().get(o)?.texto ?? '')
      .filter(Boolean)
      .join(' ');
  }

  temErro(id: string) {
    return (this.porAlvo().get(id) ?? []).some((a) => a.nivel === 'erro');
  }

  mover(ei: number, si: number, ii: number, d: number) {
    this.editar((c) => {
      const itens = c.experiencias[ei].secoes[si].itens;
      [itens[ii], itens[ii + d]] = [itens[ii + d], itens[ii]];
    });
  }

  usarOriginal(ei: number, si: number, ii: number) {
    this.editar((c) => {
      const it = c.experiencias[ei].secoes[si].itens[ii];
      it.texto = this.textoOrigem(it);
    });
  }

  remover(ei: number, si: number, ii: number) {
    this.editar((c) => {
      const e = c.experiencias[ei];
      e.secoes[si].itens.splice(ii, 1);
      e.secoes = e.secoes.filter((s) => s.itens.length);
    });
  }

  foraDaVersao(expId: string) {
    const a = this.store.adaptado();
    const usados = new Set(
      a?.experiencias.find((e) => e.id === expId)?.secoes.flatMap((s) => s.itens.flatMap((i) => i.origem ?? [])) ?? [],
    );
    const eb = this.store.base().experiencias.find((e) => e.id === expId);
    return eb ? eb.secoes.flatMap((s) => s.itens).filter((i) => !usados.has(i.id)) : [];
  }

  adicionar(ei: number, ev: Event) {
    const sel = ev.target as HTMLSelectElement;
    const id = sel.value;
    sel.value = '';
    const orig = this.store.itensBase().get(id);
    if (!orig) return;
    this.editar((c) => {
      const e = c.experiencias[ei];
      if (!e.secoes.length) e.secoes.push({ id: `${e.id}-as1`, titulo: '', itens: [] });
      e.secoes[e.secoes.length - 1].itens.push({ id: `${e.id}-m${Date.now()}`, texto: orig.texto, origem: [id] });
    });
  }

  descartar() {
    if (confirm('Descartar a versão adaptada? A base continua intacta.')) this.store.descartarAdaptado();
  }
}
