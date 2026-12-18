import { CategoriaCompetencia, Curriculo, Experiencia } from '../models/curriculo.model';
import { normalizar, termosEncontrados } from './termos';
import { Alerta } from './verificador';

/** Currículo vazio, ponto de partida antes do upload. */
export function curriculoVazio(): Curriculo {
  return {
    nome: '',
    titulo: '',
    contato: { local: '', email: '', telefone: '', linkedin: '', github: '' },
    resumo: '',
    experiencias: [],
    formacao: [],
    competencias: [],
    certificacoes: [],
    idiomas: [],
  };
}

// ===================== Extração com IA =====================

export const INSTRUCOES_EXTRACAO = `Você converte o texto extraído de um currículo em PDF para JSON estruturado.
REGRAS:
1. TRANSCREVA fielmente. Não reescreva, não melhore, não corrija, não resuma e não traduza. Copie as frases como estão.
2. Não invente nada: se um campo não existir no texto, deixe "" ou [].
3. Cada tópico (bullet) de uma experiência vira um item de "itens". Se a experiência tiver subtítulos (ex.: "Back-end"), crie uma seção para cada um; senão, use uma seção com título "".
4. Competências: agrupe como o currículo agrupa; se não houver grupos, use uma categoria "Competências".
5. O texto pode ter ordem embaralhada por causa do layout em colunas. Reorganize, mas sem mudar as palavras.
6. "titulo" é a linha de cargo/headline abaixo do nome, se existir.
Responda APENAS com JSON válido, sem markdown, neste formato:
{
  "nome": "", "titulo": "",
  "contato": { "local": "", "email": "", "telefone": "", "linkedin": "", "github": "" },
  "resumo": "",
  "experiencias": [ { "cargo": "", "empresa": "", "periodo": "", "local": "", "secoes": [ { "titulo": "", "itens": ["texto do tópico"] } ] } ],
  "formacao": [ { "curso": "", "instituicao": "", "periodo": "" } ],
  "competencias": [ { "nome": "", "itens": [""] } ],
  "certificacoes": [""],
  "idiomas": [""]
}`;

export function pedidoExtracao(textoPdf: string): string {
  return `TEXTO EXTRAÍDO DO PDF:\n"""\n${textoPdf}\n"""\n\nConverta para o JSON pedido, transcrevendo fielmente.`;
}

interface ExtracaoIA {
  nome?: string;
  titulo?: string;
  contato?: Partial<Curriculo['contato']>;
  resumo?: string;
  experiencias?: {
    cargo?: string;
    empresa?: string;
    periodo?: string;
    local?: string;
    secoes?: { titulo?: string; itens?: (string | { texto?: string })[] }[];
  }[];
  formacao?: { curso?: string; instituicao?: string; periodo?: string }[];
  competencias?: { nome?: string; itens?: string[] }[];
  certificacoes?: string[];
  idiomas?: string[];
}

const s = (x: unknown) => (typeof x === 'string' ? x.trim() : '');

/** Normaliza a resposta da IA e gera ids estáveis. */
export function curriculoDaExtracao(r: ExtracaoIA): Curriculo {
  const c = curriculoVazio();
  c.nome = s(r.nome);
  c.titulo = s(r.titulo);
  c.resumo = s(r.resumo);
  for (const k of Object.keys(c.contato) as (keyof Curriculo['contato'])[]) c.contato[k] = s(r.contato?.[k]);
  c.experiencias = (r.experiencias ?? []).map((e, ei): Experiencia => {
    const id = `exp${ei + 1}`;
    let n = 0;
    return {
      id,
      cargo: s(e.cargo),
      empresa: s(e.empresa),
      periodo: s(e.periodo),
      local: s(e.local),
      secoes: (e.secoes ?? [])
        .map((sec, si) => ({
          id: `${id}-s${si + 1}`,
          titulo: s(sec.titulo),
          itens: (sec.itens ?? [])
            .map((i) => (typeof i === 'string' ? i : s(i?.texto)).trim())
            .filter(Boolean)
            .map((texto) => ({ id: `${id}-b${++n}`, texto })),
        }))
        .filter((sec) => sec.itens.length),
    };
  });
  c.formacao = (r.formacao ?? []).map((f, i) => ({
    id: `form${i + 1}`,
    curso: s(f.curso),
    instituicao: s(f.instituicao),
    periodo: s(f.periodo),
  }));
  c.competencias = (r.competencias ?? [])
    .map((k, i): CategoriaCompetencia => ({ id: `c${i + 1}`, nome: s(k.nome) || 'Competências', itens: (k.itens ?? []).map(s).filter(Boolean) }))
    .filter((k) => k.itens.length);
  c.certificacoes = (r.certificacoes ?? []).map(s).filter(Boolean);
  c.idiomas = (r.idiomas ?? []).map(s).filter(Boolean);
  return c;
}

// ===================== Extração básica (sem IA) =====================

const TITULOS: [keyof typeof SECOES_VAZIAS, RegExp][] = [
  ['resumo', /^(resumo|sum[aá]rio|perfil|sobre( mim)?|objetivo|summary|profile|about)\b/i],
  ['experiencia', /^(experi[eê]ncias?( profissionais?)?|hist[oó]rico profissional|experience|work experience)\b/i],
  ['formacao', /^(forma[cç][aã]o( acad[eê]mica)?|educa[cç][aã]o|escolaridade|education)\b/i],
  ['competencias', /^(compet[eê]ncias|habilidades|conhecimentos|tecnologias|skills|principais compet[eê]ncias)\b/i],
  ['certificacoes', /^(certifica[cç][oõ]es|certificados|cursos|certifications|licen[cç]as)\b/i],
  ['idiomas', /^(idiomas|l[ií]nguas|languages)\b/i],
];
const SECOES_VAZIAS = { topo: [], resumo: [], experiencia: [], formacao: [], competencias: [], certificacoes: [], idiomas: [] };

/**
 * Separação simples por títulos de seção, para quem não quer usar IA.
 * O resultado precisa de revisão no editor (principalmente as experiências).
 */
export function extracaoBasica(texto: string): Curriculo {
  const c = curriculoVazio();
  const secoes: Record<keyof typeof SECOES_VAZIAS, string[]> = structuredClone(SECOES_VAZIAS);
  let atual: keyof typeof SECOES_VAZIAS = 'topo';
  for (const bruta of texto.split('\n')) {
    const linha = bruta.trim();
    if (!linha) continue;
    const titulo = TITULOS.find(([, re]) => re.test(linha) && linha.length < 40);
    if (titulo) {
      atual = titulo[0];
      const resto = linha.replace(titulo[1], '').replace(/^[\s:–-]+/, '');
      // "SUMÁRIO PROFISSIONAL": o resto em maiúsculas ainda é parte do título.
      if (resto && resto !== resto.toUpperCase()) secoes[atual].push(resto);
      continue;
    }
    secoes[atual].push(linha);
  }

  const tudo = texto;
  c.contato.email = tudo.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? '';
  c.contato.telefone = tudo.match(/\+?\d{2}\s?\(?\d{2}\)?\s?\d{4,5}-?\d{4}/)?.[0] ?? '';
  c.contato.linkedin = tudo.match(/(?:www\.)?linkedin\.com\/in\/[\w-]+/i)?.[0] ?? '';
  c.contato.github = tudo.match(/github\.com\/[\w-]+/i)?.[0] ?? '';

  const contatoRe = /@|linkedin\.com|github\.com|\+?\d{2}\s?\(?\d{2}\)?\s?\d{4,5}/i;
  const topo = secoes.topo.filter((l) => !contatoRe.test(l));
  // Nome: linha curta, sem números, de preferência em maiúsculas ou a primeira do topo.
  const candidatos = [...topo, ...secoes.idiomas, ...secoes.competencias].filter(
    (l) => l.split(/\s+/).length >= 2 && l.split(/\s+/).length <= 6 && !/\d|[:|•]/.test(l),
  );
  c.nome = candidatos.find((l) => l === l.toUpperCase()) ?? topo[0] ?? '';
  c.nome = c.nome
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (m) => m.toUpperCase())
    .replace(/\s(De|Da|Do|Dos|Das|E)\s/g, (m) => m.toLowerCase());
  c.titulo = topo.find((l) => normalizar(l) !== normalizar(c.nome)) ?? '';

  c.resumo = secoes.resumo.join(' ').replace(/\s+/g, ' ').trim();

  c.experiencias = separarExperiencias(secoes.experiencia);
  c.formacao = juntarQuebras(secoes.formacao).map((l, i) => ({ id: `form${i + 1}`, curso: l, instituicao: '', periodo: '' }));

  // PDFs em colunas costumam juntar a lista de habilidades com a de idiomas: separa o que não é idioma.
  const RE_IDIOMA = /portugu|ingl|espanh|franc|alem[aã]|italian|japon|chin|english|spanish|french|german/i;
  secoes.competencias.push(...secoes.idiomas.filter((l) => !RE_IDIOMA.test(l)));
  secoes.idiomas = secoes.idiomas.filter((l) => RE_IDIOMA.test(l));

  const itensComp = secoes.competencias
    .flatMap((l) => l.split(/[,;|•·]/))
    .map((x) => x.trim())
    .filter((x) => x && x.length < 40 && !/@/.test(x) && !contatoRe.test(x) && normalizar(x) !== normalizar(c.nome));
  if (itensComp.length) c.competencias = [{ id: 'c1', nome: 'Competências', itens: [...new Set(itensComp)] }];
  c.certificacoes = secoes.certificacoes.filter((l) => l.length < 120);
  c.idiomas = secoes.idiomas.filter((l) => l.length < 60 && !contatoRe.test(l)).map((l) => l.replace(/\s*:\s*/, ': ').replace(/;$/, ''));
  return c;
}

const MES = '(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez|feb|apr|may|aug|sep|oct|dec)[a-zç]*\\.?';
const RE_PERIODO = new RegExp(
  `((${MES}\\s*(de\\s*)?)?\\d{4})\\s*[-–a]+\\s*((${MES}\\s*(de\\s*)?)?\\d{4}|presente|atual|o momento|present|current)`,
  'i',
);

/** Linha curta no formato "Cargo: Empresa" / "Cargo | Empresa" / "Cargo – Empresa". */
function cabecalhoExperiencia(l: string): { cargo: string; empresa: string } | null {
  if (/[.;]$/.test(l) || l.split(/\s+/).length > 14) return null;
  const m = l.match(/^(.{3,70}?)\s*(?::|\s\|\s|\s[–-]\s|\sat\s|\sna\s|\sno\s)\s*(.{2,70})$/);
  if (!m || /^[•\-–*▪●◦]/.test(l)) return null;
  return { cargo: m[1].trim(), empresa: m[2].trim() };
}

/** Separa experiências por linhas de cabeçalho e associa os períodos encontrados. */
function separarExperiencias(linhas: string[]): Experiencia[] {
  const exps: { cargo: string; empresa: string; periodo: string; linhas: string[] }[] = [];
  let periodoSolto = '';
  for (const bruta of linhas) {
    let l = bruta;
    const per = l.match(RE_PERIODO);
    if (per) {
      const periodo = per[0].trim();
      l = l.replace(per[0], '').replace(/^[\s|,–-]+|[\s|,–-]+$/g, '');
      const atual = exps[exps.length - 1];
      if (atual && !atual.periodo) atual.periodo = periodo;
      else periodoSolto = periodo;
      if (!l) continue;
    }
    const cab = cabecalhoExperiencia(l);
    if (cab) {
      exps.push({ ...cab, periodo: periodoSolto, linhas: [] });
      periodoSolto = '';
      continue;
    }
    if (!exps.length) exps.push({ cargo: '', empresa: '', periodo: periodoSolto, linhas: [] });
    exps[exps.length - 1].linhas.push(l);
  }
  return exps.map((e, ei) => {
    const id = `exp${ei + 1}`;
    return {
      id,
      cargo: e.cargo || 'Revise o cargo',
      empresa: e.empresa,
      periodo: e.periodo,
      local: '',
      secoes: [{ id: `${id}-s1`, titulo: '', itens: juntarQuebras(e.linhas).map((t, i) => ({ id: `${id}-b${i + 1}`, texto: t })) }],
    };
  });
}

/** Junta linhas que continuam a frase anterior (quebra de linha do PDF no meio do tópico). */
function juntarQuebras(linhas: string[]): string[] {
  const res: string[] = [];
  for (const l of linhas) {
    const marcador = /^[•\-–*▪●◦]\s*/.test(l);
    const limpa = l.replace(/^[•\-–*▪●◦]\s*/, '');
    const ultima = res[res.length - 1];
    const continua = ultima !== undefined && !marcador && (/^[a-zà-ÿ(]/.test(limpa) || !/[.;:!?]$/.test(ultima));
    if (continua) res[res.length - 1] = `${ultima} ${limpa}`;
    else res.push(limpa);
  }
  return res;
}

// ===================== Conferência com o PDF =====================

function palavras(t: string): string[] {
  return normalizar(t)
    .split(/[^\p{L}\p{N}#+]+/u)
    .filter((w) => w.length >= 4);
}

/**
 * Confere se o que foi extraído está mesmo no PDF.
 * Marca trechos com palavras, números ou tecnologias que não aparecem no texto do PDF.
 */
export function conferirComPdf(c: Curriculo, textoPdf: string): Alerta[] {
  const alertas: Alerta[] = [];
  const pdfNorm = normalizar(textoPdf);
  const vocab = new Set(palavras(textoPdf));
  const termosPdf = new Set(termosEncontrados(textoPdf));
  const numerosPdf = new Set(pdfNorm.match(/\d+/g) ?? []);

  const checar = (alvo: string, local: string, texto: string) => {
    if (!texto) return;
    const ws = palavras(texto);
    const faltam = [...new Set(ws.filter((w) => !vocab.has(w)))];
    const termos = termosEncontrados(texto).filter((t) => !termosPdf.has(t));
    const nums = [...new Set((normalizar(texto).match(/\d+/g) ?? []).filter((n) => !numerosPdf.has(n)))];
    if (termos.length || nums.length)
      alertas.push({ nivel: 'erro', alvo, local, mensagem: 'Não aparece no PDF.', termos: [...termos, ...nums] });
    else if (ws.length && faltam.length / ws.length > 0.15)
      alertas.push({ nivel: 'atencao', alvo, local, mensagem: 'Palavras que não estão no PDF. Confira o texto.', termos: faltam.slice(0, 8) });
  };

  checar('nome', 'Nome', c.nome);
  checar('titulo', 'Título', c.titulo);
  checar('resumo', 'Resumo', c.resumo);
  c.experiencias.forEach((e, ei) => {
    checar(e.id, `Experiência ${ei + 1}`, [e.cargo, e.empresa, e.periodo].join(' '));
    for (const sec of e.secoes) sec.itens.forEach((i, ii) => checar(i.id, `Experiência ${ei + 1} › tópico ${ii + 1}`, i.texto));
  });
  c.formacao.forEach((f, i) => checar(f.id, `Formação ${i + 1}`, [f.curso, f.instituicao, f.periodo].join(' ')));
  checar('competencias', 'Competências', c.competencias.flatMap((k) => k.itens).join(', '));
  checar('certificacoes', 'Certificações', c.certificacoes.join(', '));
  return alertas;
}

// ===================== Diagnóstico rápido =====================

export interface Diagnostico {
  ok: boolean;
  texto: string;
}

export function diagnosticar(c: Curriculo, paginas: number | null): Diagnostico[] {
  const d: Diagnostico[] = [];
  const itens = c.experiencias.flatMap((e) => e.secoes.flatMap((s) => s.itens));
  const tudo = [c.titulo, c.resumo, ...itens.map((i) => i.texto)].join(' ');
  const anos = c.experiencias.length;
  if (paginas !== null) d.push({ ok: paginas <= 2, texto: `O PDF original tem ${paginas} página(s). O ideal é 1 a 2.` });
  d.push({ ok: !!c.titulo, texto: c.titulo ? 'Tem título/cargo abaixo do nome.' : 'Falta um título abaixo do nome (ex.: "Desenvolvedor Full Stack | Java · React").' });
  d.push({ ok: c.resumo.length > 120, texto: c.resumo.length > 120 ? 'Tem resumo profissional.' : 'Resumo ausente ou muito curto.' });
  d.push({ ok: !!(c.contato.email && c.contato.telefone), texto: c.contato.email && c.contato.telefone ? 'Tem e-mail e telefone.' : 'Falta e-mail ou telefone.' });
  d.push({ ok: !!c.contato.linkedin, texto: c.contato.linkedin ? 'Tem link do LinkedIn.' : 'Falta o link do LinkedIn.' });
  const comNumero = itens.filter((i) => /\d/.test(i.texto)).length;
  d.push({
    ok: itens.length > 0 && comNumero / itens.length >= 0.3,
    texto: `${comNumero} de ${itens.length} tópicos de experiência têm números (volume, %, prazo). Números reais ajudam muito.`,
  });
  const fracos = itens.filter((i) => /^(fui respons[aá]vel|respons[aá]vel por|realizei|participei|atuei)/i.test(i.texto)).length;
  d.push({ ok: fracos === 0, texto: fracos ? `${fracos} tópico(s) começam com verbos fracos ("Fui responsável", "Atuei"…).` : 'Tópicos começam com verbos de ação.' });
  const travessoes = (tudo.match(/—/g) ?? []).length;
  d.push({ ok: travessoes === 0, texto: travessoes ? `${travessoes} travessão(ões) (—), que lembram texto de IA.` : 'Sem travessões.' });
  d.push({ ok: c.competencias.length > 0, texto: c.competencias.length ? 'Tem seção de competências.' : 'Falta seção de competências.' });
  if (anos === 0) d.push({ ok: false, texto: 'Nenhuma experiência encontrada. Confira no editor.' });
  return d;
}
