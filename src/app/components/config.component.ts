import { Component, inject } from '@angular/core';
import { CurriculoStore } from '../services/curriculo.store';
import { ConfigIA } from '../services/ia.service';
import { valorDe } from '../logic/caminho';

@Component({
  selector: 'app-config',
  template: `
    @let cfg = store.config();
    <section class="painel">
      <h3>Serviço de IA</h3>
      <div class="acoes">
        <button [class.ativo]="cfg.provedor === 'gemini'" (click)="set('provedor', 'gemini')">Google Gemini</button>
        <button [class.ativo]="cfg.provedor === 'claude'" (click)="set('provedor', 'claude')">Claude (Anthropic)</button>
      </div>

      @if (cfg.provedor === 'gemini') {
        <label>Chave da API do Gemini
          <input type="password" autocomplete="off" [value]="cfg.chaveGemini" (input)="set('chaveGemini', val($event))" />
        </label>
        <label>Modelo <input [value]="cfg.modeloGemini" (input)="set('modeloGemini', val($event))" /></label>
        <p class="dica">
          Crie uma chave gratuita no Google AI Studio (aistudio.google.com, menu "Get API key"). O plano gratuito costuma
          bastar para uso pessoal. Se o modelo padrão deixar de existir, troque pelo nome de um modelo atual.
        </p>
      } @else {
        <label>Chave da API da Claude
          <input type="password" autocomplete="off" [value]="cfg.chaveClaude" (input)="set('chaveClaude', val($event))" />
        </label>
        <label>Modelo <input [value]="cfg.modeloClaude" (input)="set('modeloClaude', val($event))" /></label>
        <p class="dica">Crie a chave em console.anthropic.com. O uso da API é cobrado por consumo.</p>
      }
    </section>

    <section class="painel">
      <h3>Privacidade</h3>
      <p class="dica">
        Não há servidor: tudo fica salvo só neste navegador (localStorage). A chave é enviada apenas para a API escolhida,
        junto com o seu currículo (sem e-mail e telefone) e a descrição da vaga. Use em um computador pessoal; qualquer
        pessoa com acesso a este navegador consegue ver a chave.
      </p>
      <button class="perigo" (click)="apagarChaves()">Apagar chaves salvas</button>
    </section>
  `,
})
export class ConfigComponent {
  readonly store = inject(CurriculoStore);

  val(e: Event) {
    return valorDe(e).trim();
  }

  set<K extends keyof ConfigIA>(k: K, v: ConfigIA[K]) {
    this.store.config.update((c) => ({ ...c, [k]: v }));
  }

  apagarChaves() {
    this.store.config.update((c) => ({ ...c, chaveClaude: '', chaveGemini: '' }));
  }
}
