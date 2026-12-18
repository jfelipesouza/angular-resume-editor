import { Curriculo } from '../models/curriculo.model';

/** Escapa caracteres especiais do LaTeX. */
const MAPA_LATEX: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '#': '\\#',
  $: '\\$',
  '%': '\\%',
  '&': '\\&',
  _: '\\_',
  '{': '\\{',
  '}': '\\}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
  '|': '\\textbar{}',
  '·': '$\\cdot$',
  '–': '--',
  '—': '---',
};

export function esc(s: string): string {
  return s.replace(/[\\#$%&_{}~^|·–—]/g, (ch) => MAPA_LATEX[ch]);
}

function link(texto: string, prefixo = 'https://'): string {
  const url = texto.startsWith('http') ? texto : prefixo + texto;
  return `\\href{${url.replace(/([#%])/g, '\\$1')}}{${esc(texto)}}`;
}

/** Gera o .tex no mesmo layout do currículo original (compila com pdflatex / Overleaf). */
export function gerarLatex(c: Curriculo): string {
  const contato = [
    c.contato.local && esc(c.contato.local),
    c.contato.email && `\\href{mailto:${c.contato.email}}{${esc(c.contato.email)}}`,
    c.contato.telefone && esc(c.contato.telefone),
    c.contato.linkedin && link(c.contato.linkedin),
    c.contato.github && link(c.contato.github),
  ]
    .filter(Boolean)
    .join(' \\;\\textbar\\;\n  ');

  const exps = c.experiencias
    .map((e) => {
      const secoes = e.secoes
        .map((s) => {
          const tit = s.titulo ? `\\area{${esc(s.titulo)}}\n` : '';
          const itens = s.itens.map((i) => `  \\item ${esc(i.texto)}`).join('\n');
          return `${tit}\\begin{itemize}\n${itens}\n\\end{itemize}`;
        })
        .join('\n');
      return `\\experiencia{${esc(e.cargo)}}{${esc(e.empresa)}}{${esc(e.periodo)}}{${esc(e.local)}}\n${secoes}`;
    })
    .join('\n\\vspace{3pt}\n\n');

  const formacao = c.formacao
    .map((f) => `\\textbf{${esc(f.curso)}}, ${esc(f.instituicao)} \\hfill \\textit{${esc(f.periodo)}}`)
    .join('\\\\\n');

  const comp = c.competencias.map((k) => `  \\textbf{${esc(k.nome)}:} & ${esc(k.itens.join(', '))} \\\\`).join('\n');

  const certs = c.certificacoes
    .map((x, i) => (i === 0 ? `\\textbf{${esc(x)}}` : esc(x)))
    .join(' $\\cdot$ ');

  return `% Currículo gerado pelo Currículo IA
% Compilar com pdflatex (funciona direto no Overleaf)
\\documentclass[10pt,a4paper]{article}

\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage{lmodern}
\\usepackage[a4paper,top=1.4cm,bottom=1.4cm,left=1.6cm,right=1.6cm]{geometry}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\usepackage[hidelinks]{hyperref}
\\usepackage{xcolor}
\\usepackage{tabularx}

\\definecolor{destaque}{RGB}{20,60,120}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\renewcommand{\\familydefault}{\\sfdefault}

\\titleformat{\\section}{\\large\\bfseries\\color{destaque}\\scshape}{}{0em}{}[\\vspace{-6pt}\\color{destaque}\\rule{\\linewidth}{0.6pt}]
\\titlespacing*{\\section}{0pt}{9pt}{5pt}
\\setlist[itemize]{leftmargin=1.2em, itemsep=1pt, topsep=2pt, parsep=0pt, label=\\textbullet}

\\newcommand{\\experiencia}[4]{%
  \\textbf{#1} \\hfill \\textit{#3}\\\\
  \\textit{#2} \\hfill {\\small #4}\\vspace{1pt}}
\\newcommand{\\area}[1]{\\vspace{2pt}{\\small\\bfseries\\color{destaque}#1}}

\\begin{document}

\\begin{center}
  {\\LARGE\\bfseries ${esc(c.nome)}}\\\\[3pt]
  {\\large ${esc(c.titulo)}}\\\\[4pt]
  \\small
  ${contato}
\\end{center}

\\section{Resumo Profissional}
${esc(c.resumo)}

\\section{Experiência Profissional}

${exps}

\\section{Formação Acadêmica}
${formacao}

\\section{Competências Técnicas}
\\begin{tabularx}{\\linewidth}{@{}l X@{}}
${comp}
\\end{tabularx}

\\section{Certificações e Idiomas}
\\textbf{Certificações:} ${certs}\\\\[2pt]
\\textbf{Idiomas:} ${esc(c.idiomas.join(' · '))}

\\end{document}
`;
}
