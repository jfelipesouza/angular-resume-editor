import { Component, input } from '@angular/core';
import { Curriculo } from '../models/curriculo.model';

/** Folha A4 com o currículo, no mesmo layout do PDF em LaTeX. É o que sai na impressão. */
@Component({
  selector: 'app-preview',
  template: `
    @let c = curriculo();
    <article class="folha" id="folha-curriculo">
      <header class="cv-cab">
        <h1>{{ c.nome }}</h1>
        <p class="cv-titulo">{{ c.titulo }}</p>
        <p class="cv-contato">
          @for (x of contatos(c); track $index) {
            @if ($index > 0) {<span class="sep">|</span>}
            @if (x.href) {<a [href]="x.href">{{ x.texto }}</a>} @else {<span>{{ x.texto }}</span>}
          }
        </p>
      </header>

      <h2>Resumo Profissional</h2>
      <p class="cv-resumo">{{ c.resumo }}</p>

      <h2>Experiência Profissional</h2>
      @for (e of c.experiencias; track e.id) {
        <section class="cv-exp">
          <div class="linha"><strong>{{ e.cargo }}</strong><em>{{ e.periodo }}</em></div>
          <div class="linha"><em>{{ e.empresa }}</em><small>{{ e.local }}</small></div>
          @for (s of e.secoes; track s.id) {
            @if (s.titulo) {<div class="cv-area">{{ s.titulo }}</div>}
            <ul>
              @for (i of s.itens; track i.id) {<li>{{ i.texto }}</li>}
            </ul>
          }
        </section>
      }

      <h2>Formação Acadêmica</h2>
      @for (f of c.formacao; track f.id) {
        <div class="linha"><span><strong>{{ f.curso }}</strong>, {{ f.instituicao }}</span><em>{{ f.periodo }}</em></div>
      }

      <h2>Competências Técnicas</h2>
      <table class="cv-comp">
        @for (k of c.competencias; track k.id) {
          <tr><th>{{ k.nome }}:</th><td>{{ k.itens.join(', ') }}</td></tr>
        }
      </table>

      <h2>Certificações e Idiomas</h2>
      <p>
        <strong>Certificações: </strong>
        @for (x of c.certificacoes; track $index) {
          @if ($index > 0) {<span> · </span>}
          @if ($index === 0) {<strong>{{ x }}</strong>} @else {<span>{{ x }}</span>}
        }
      </p>
      <p><strong>Idiomas: </strong>{{ c.idiomas.join(' · ') }}</p>
    </article>
  `,
})
export class PreviewComponent {
  readonly curriculo = input.required<Curriculo>();

  contatos(c: Curriculo) {
    const url = (s: string) => (s.startsWith('http') ? s : 'https://' + s);
    return [
      { texto: c.contato.local, href: '' },
      { texto: c.contato.email, href: c.contato.email ? 'mailto:' + c.contato.email : '' },
      { texto: c.contato.telefone, href: '' },
      { texto: c.contato.linkedin, href: c.contato.linkedin ? url(c.contato.linkedin) : '' },
      { texto: c.contato.github, href: c.contato.github ? url(c.contato.github) : '' },
    ].filter((x) => x.texto);
  }
}
