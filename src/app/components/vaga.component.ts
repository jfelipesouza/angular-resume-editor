import { Component, inject, output, signal } from '@angular/core';
import { CurriculoStore } from '../services/curriculo.store';
import { IaService } from '../services/ia.service';
import { limparListas, montarAdaptado } from '../logic/verificador';

@Component({
  selector: 'app-vaga',
  template: `
    <section class="painel">
      <h3>1. Cole a descrição da vaga</h3>
      <textarea
        class="vaga"
        rows="12"
        placeholder="Cole aqui o texto completo da vaga: responsabilidades, requisitos, diferenciais…"
        [value]="store.vaga()"
        (input)="store.vaga.set(val($event))"
      ></textarea>

      <div class="acoes">
        <button class="primario" (click)="adaptar()" [disabled]="carregando() || !store.vaga().trim()">
          {{ carregando() ? 'Adaptando…' : 'Adaptar com IA (' + nomeProvedor() + ')' }}
        </button>
        <button (click)="manual()" [disabled]="carregando()">Criar versão para editar à mão</button>
      </div>
      @if (erro()) {<p class="msg erro">{{ erro() }}</p>}
      @if (sucesso()) {<p class="msg ok">{{ sucesso() }}</p>}
      <p class="dica">
        A IA só pode reorganizar e reescrever o que já está na sua base. Depois, a aba <b>Revisão</b> confere tudo
        automaticamente e mostra o que mudou.
      </p>
    </section>

    @if (store.vaga().trim()) {
      @let cob = store.cobertura();
      <section class="painel">
        <h3>Palavras-chave da vaga</h3>
        <p class="dica">
          Comparando a vaga com a versão <b>{{ store.exibir() === 'adaptado' ? 'adaptada' : 'base' }}</b>:
          <b>{{ cob.percentual }}%</b> dos termos técnicos da vaga aparecem no currículo e estão comprovados na sua base.
        </p>
        <div class="barra"><div [style.width.%]="cob.percentual"></div></div>

        @if (cob.presentes.length) {
          <h4>No currículo</h4>
          <div class="chips">@for (t of cob.presentes; track t) {<span class="chip ok">{{ t }}</span>}</div>
        }
        @if (cob.naBaseForaDaVersao.length) {
          <h4>Você tem, mas não aparece nesta versão</h4>
          <div class="chips">@for (t of cob.naBaseForaDaVersao; track t) {<span class="chip aviso">{{ t }}</span>}</div>
          <p class="dica">Esses termos estão na sua base. Vale incluí-los na versão adaptada (aba Revisão).</p>
        }
        @if (cob.semComprovacao.length) {
          <h4>Aparecem na versão adaptada, mas não existem na sua base</h4>
          <div class="chips">@for (t of cob.semComprovacao; track t) {<span class="chip erro">{{ t }}</span>}</div>
          <p class="dica">Provável invenção da IA. Remova na aba <b>Revisão</b> (ou acrescente na base, se for verdade).</p>
        }
        @if (cob.ausentes.length) {
          <h4>Não estão no seu currículo</h4>
          <div class="chips">@for (t of cob.ausentes; track t) {<span class="chip falta">{{ t }}</span>}</div>
          <p class="dica">
            Não foram adicionados porque não constam na sua base. Se você realmente tem essa experiência, acrescente na
            aba <b>Editar currículo</b> e adapte de novo.
          </p>
        }
        @if (!cob.presentes.length && !cob.naBaseForaDaVersao.length && !cob.ausentes.length) {
          <p class="dica">Nenhum termo técnico conhecido foi encontrado no texto da vaga.</p>
        }
      </section>
    }

    @if (store.lacunas().length || store.observacoes().length) {
      <section class="painel">
        @if (store.lacunas().length) {
          <h3>Requisitos que a IA não encontrou na sua base</h3>
          <ul>@for (l of store.lacunas(); track $index) {<li>{{ l }}</li>}</ul>
        }
        @if (store.observacoes().length) {
          <h3>O que a IA priorizou</h3>
          <ul>@for (o of store.observacoes(); track $index) {<li>{{ o }}</li>}</ul>
        }
      </section>
    }
  `,
})
export class VagaComponent {
  readonly store = inject(CurriculoStore);
  private readonly ia = inject(IaService);
  readonly concluido = output<void>();

  readonly carregando = signal(false);
  readonly erro = signal('');
  readonly sucesso = signal('');

  val(e: Event) {
    return (e.target as HTMLTextAreaElement).value;
  }

  nomeProvedor() {
    return this.store.config().provedor === 'claude' ? 'Claude' : 'Gemini';
  }

  async adaptar() {
    this.erro.set('');
    this.sucesso.set('');
    this.carregando.set(true);
    try {
      const base = this.store.base();
      const resp = await this.ia.adaptar(base, this.store.vaga(), this.store.config());
      const bruto = montarAdaptado(base, resp);
      // Competências/certificações fora da base são descartadas antes de mostrar.
      this.store.definirAdaptado(limparListas(base, bruto), resp);
      const n = this.store.alertas().length;
      this.sucesso.set(
        n ? `Pronto. Há ${n} ponto(s) para conferir na aba Revisão.` : 'Pronto. Nenhum problema encontrado pela verificação.',
      );
      this.concluido.emit();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.erro.set(msg.includes('Failed to fetch') ? 'Não foi possível conectar à API. Verifique a internet e a chave.' : msg);
    } finally {
      this.carregando.set(false);
    }
  }

  manual() {
    this.store.copiarBaseParaAdaptado();
    this.sucesso.set('Versão para esta vaga criada a partir da base. Edite na aba Revisão.');
    this.concluido.emit();
  }
}
