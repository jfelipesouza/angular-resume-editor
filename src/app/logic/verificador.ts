import { Curriculo, Experiencia, RespostaIA } from '../models/curriculo.model';
import { contemTermo, normalizar, TERMOS } from './termos';

export type Nivel = 'erro' | 'atencao';

export interface Alerta {
  nivel: Nivel;
  /** Onde está o problema: 'titulo', 'resumo', id do item, 'competencias', etc. */
  alvo: string;
  /** Rótulo legível do local. */
  local: string;
  mensagem: string;
  termos: string[];
}

/** Junta todo o texto do currículo num corpus único (usado como "fonte da verdade"). */
export function corpus(c: Curriculo): string {
  const partes: string[] = [
    c.nome,
    c.titulo,
    c.resumo,
    ...Object.values(c.contato),
    ...c.experiencias.flatMap((e) => [
      e.cargo,
      e.empresa,
      e.periodo,
      e.local,
      ...e.secoes.flatMap((s) => [s.titulo, ...s.itens.map((i) => i.texto)]),
    ]),
    ...c.formacao.flatMap((f) => [f.curso, f.instituicao, f.periodo]),
    ...c.competencias.flatMap((k) => [k.nome, ...k.itens]),
    ...c.certificacoes,
    ...c.idiomas,
  ];
  return partes.join('\n');
}

/** Todos os itens (tópicos) da base, indexados por id. */
export function indiceItens(c: Curriculo): Map<string, { texto: string; expId: string }> {
  const m = new Map<string, { texto: string; expId: string }>();
  for (const e of c.experiencias)
    for (const s of e.secoes) for (const i of s.itens) m.set(i.id, { texto: i.texto, expId: e.id });
  return m;
}

/**
 * Monta a versão adaptada a partir da resposta da IA.
 * Tudo que é fato fixo (nome, contatos, cargos, empresas, datas, formação, idiomas) vem da BASE.
 */
export function montarAdaptado(base: Curriculo, r: RespostaIA): Curriculo {
  const porId = new Map(r.experiencias?.map((e) => [e.id, e]) ?? []);
  const experiencias: Experiencia[] = base.experiencias.map((eb) => {
    const ea = porId.get(eb.id);
    if (!ea || !ea.secoes?.length) return structuredClone(eb); // IA omitiu: mantém original
    let n = 0;
    return {
      ...structuredClone(eb),
      secoes: ea.secoes
        .filter((s) => s.itens?.length)
        .map((s, si) => ({
          id: `${eb.id}-as${si + 1}`,
          titulo: s.titulo ?? '',
          itens: s.itens.map((i) => ({
            id: `${eb.id}-a${++n}`,
            texto: String(i.texto ?? '').trim(),
            origem: Array.isArray(i.origem) ? i.origem.map(String) : [],
          })),
        })),
    };
  });

  return {
    ...structuredClone(base),
    titulo: (r.titulo || base.titulo).trim(),
    resumo: (r.resumo || base.resumo).trim(),
    experiencias,
    competencias: (r.competencias?.length ? r.competencias : base.competencias)
      .map((k, i) => ({ id: `ac${i + 1}`, nome: k.nome, itens: (k.itens ?? []).map(String) }))
      .filter((k) => k.itens.length),
    certificacoes: r.certificacoes?.length ? r.certificacoes.map(String) : [...base.certificacoes],
  };
}

const RE_NUMERO = /(?<![A-Za-zÀ-ÿ\d.,])\d+(?:[.,]\d+)*%?/g;

function numerosDe(texto: string): Set<string> {
  return new Set((texto.match(RE_NUMERO) ?? []).map((n) => n.replace(',', '.')));
}

/** Palavras do texto com letra maiúscula que não iniciam frase (candidatas a nome próprio). */
function nomesProprios(texto: string): string[] {
  const res: string[] = [];
  const re = /[A-ZÀ-Ý][\wÀ-ÿ#+.-]*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    if (m.index > 0 && /[\wÀ-ÿ]/.test(texto[m.index - 1])) continue; // maiúscula no meio da palavra
    const antes = texto.slice(0, m.index).trimEnd();
    const inicioDeFrase = antes === '' || /[.!?:;(\n]$/.test(antes);
    const palavra = m[0].replace(/[.,]+$/, '');
    if (!inicioDeFrase && palavra.length > 1) res.push(palavra);
  }
  return res;
}

interface Campo {
  alvo: string;
  local: string;
  texto: string;
}

function camposDe(c: Curriculo): Campo[] {
  const campos: Campo[] = [
    { alvo: 'titulo', local: 'Título', texto: c.titulo },
    { alvo: 'resumo', local: 'Resumo', texto: c.resumo },
  ];
  for (const e of c.experiencias)
    for (const s of e.secoes) {
      if (s.titulo) campos.push({ alvo: s.id, local: `${e.empresa} › subtítulo`, texto: s.titulo });
      s.itens.forEach((i, idx) => campos.push({ alvo: i.id, local: `${e.empresa} › tópico ${idx + 1}`, texto: i.texto }));
    }
  c.competencias.forEach((k) => campos.push({ alvo: 'competencias', local: `Competências › ${k.nome}`, texto: k.itens.join(', ') }));
  return campos;
}

/** Verifica se a versão adaptada contém algo que não existe na base. */
export function verificar(base: Curriculo, adaptado: Curriculo): Alerta[] {
  const alertas: Alerta[] = [];
  const corpusBase = corpus(base);
  const corpusNorm = normalizar(corpusBase);
  const numerosBase = numerosDe(corpusBase);
  const termosBase = new Set(Object.keys(TERMOS).filter((t) => contemTermo(corpusNorm, t, corpusBase)));
  const itensBase = indiceItens(base);

  for (const campo of camposDe(adaptado)) {
    const tn = normalizar(campo.texto);

    // 1. Tecnologias / termos de mercado que não existem na base
    const novos = Object.keys(TERMOS).filter((t) => !termosBase.has(t) && contemTermo(tn, t, campo.texto));
    if (novos.length)
      alertas.push({
        nivel: 'erro',
        alvo: campo.alvo,
        local: campo.local,
        mensagem: 'Termo técnico que não aparece no seu currículo base.',
        termos: novos,
      });

    // 2. Números (anos, percentuais, quantidades) que não existem na base
    const nums = [...numerosDe(campo.texto)].filter((n) => !numerosBase.has(n));
    if (nums.length)
      alertas.push({
        nivel: 'erro',
        alvo: campo.alvo,
        local: campo.local,
        mensagem: 'Número que não aparece no seu currículo base.',
        termos: nums,
      });

    // 2b. "X anos" (tempo de experiência) tem que existir igual na base
    const anosBase = new Set((corpusNorm.match(/\d+\s*\+?\s*anos/g) ?? []).map((x) => x.replace(/\D/g, '')));
    const anos = (tn.match(/\d+\s*\+?\s*anos/g) ?? []).filter((x) => !anosBase.has(x.replace(/\D/g, '')));
    if (anos.length)
      alertas.push({
        nivel: 'erro',
        alvo: campo.alvo,
        local: campo.local,
        mensagem: 'Tempo de experiência diferente do que está na base.',
        termos: anos,
      });

    // 3. Siglas e nomes próprios desconhecidos
    const jaApontados = new Set(novos.flatMap((n) => [normalizar(n), ...(TERMOS[n] ?? [])]));
    const siglas = (campo.texto.match(/\b[A-Z][A-Z0-9]{1,}\b/g) ?? []).filter(
      (s) => !corpusNorm.includes(normalizar(s)) && !jaApontados.has(normalizar(s)),
    );
    const nomes = nomesProprios(campo.texto).filter(
      (p) => !corpusNorm.includes(normalizar(p)) && !siglas.includes(p) && !jaApontados.has(normalizar(p)),
    );
    const desconhecidos = [...new Set([...siglas, ...nomes])];
    if (desconhecidos.length)
      alertas.push({
        nivel: 'atencao',
        alvo: campo.alvo,
        local: campo.local,
        mensagem: 'Sigla ou nome próprio que não aparece na base. Confira se é verdade.',
        termos: desconhecidos,
      });

    // 4. Travessão (marca comum de texto gerado por IA)
    if (/[—]/.test(campo.texto))
      alertas.push({
        nivel: 'atencao',
        alvo: campo.alvo,
        local: campo.local,
        mensagem: 'Contém travessão (—). Prefira vírgula, dois-pontos ou ponto.',
        termos: ['—'],
      });
  }

  // 5. Cada tópico adaptado precisa apontar para tópicos reais da mesma experiência
  for (const e of adaptado.experiencias)
    for (const s of e.secoes)
      s.itens.forEach((i, idx) => {
        if (!i.origem) return; // item da base, sem adaptação
        const validas = i.origem.filter((o) => itensBase.get(o)?.expId === e.id);
        if (!validas.length)
          alertas.push({
            nivel: 'erro',
            alvo: i.id,
            local: `${e.empresa} › tópico ${idx + 1}`,
            mensagem: 'Tópico sem origem em nenhum tópico real desta experiência.',
            termos: [],
          });
      });

  // 6. Competências e certificações têm que existir na base (só reorganizar/filtrar)
  const compBase = new Set(base.competencias.flatMap((k) => k.itens.map(normalizar)));
  const compNovas = adaptado.competencias.flatMap((k) => k.itens).filter((i) => !compBase.has(normalizar(i)));
  if (compNovas.length)
    alertas.push({
      nivel: 'erro',
      alvo: 'competencias',
      local: 'Competências',
      mensagem: 'Competência que não está na lista da base.',
      termos: compNovas,
    });
  const certBase = new Set(base.certificacoes.map(normalizar));
  const certNovas = adaptado.certificacoes.filter((c) => !certBase.has(normalizar(c)));
  if (certNovas.length)
    alertas.push({
      nivel: 'erro',
      alvo: 'certificacoes',
      local: 'Certificações',
      mensagem: 'Certificação que não está na base.',
      termos: certNovas,
    });

  return alertas;
}

/** Remove competências e certificações que não existem na base. */
export function limparListas(base: Curriculo, adaptado: Curriculo): Curriculo {
  const compBase = new Set(base.competencias.flatMap((k) => k.itens.map(normalizar)));
  const certBase = new Set(base.certificacoes.map(normalizar));
  return {
    ...adaptado,
    competencias: adaptado.competencias
      .map((k) => ({ ...k, itens: k.itens.filter((i) => compBase.has(normalizar(i))) }))
      .filter((k) => k.itens.length),
    certificacoes: adaptado.certificacoes.filter((c) => certBase.has(normalizar(c))),
  };
}

export interface Trecho {
  texto: string;
  novo: boolean;
}

/** Marca as palavras do texto novo que não estavam no texto antigo (diff por palavras, LCS). */
export function diffPalavras(antes: string, depois: string): Trecho[] {
  const a = antes.split(/\s+/).filter(Boolean);
  const b = depois.split(/\s+/).filter(Boolean);
  const chave = (w: string) => normalizar(w).replace(/[^\p{L}\p{N}#+]/gu, '');
  const A = a.map(chave);
  const B = b.map(chave);
  const dp: number[][] = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--)
    for (let j = B.length - 1; j >= 0; j--)
      dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const marcas = new Array(B.length).fill(true);
  let i = 0;
  let j = 0;
  while (i < A.length && j < B.length) {
    if (A[i] === B[j]) {
      marcas[j] = false;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  // Agrupa palavras consecutivas com a mesma marcação
  const res: Trecho[] = [];
  b.forEach((w, k) => {
    const ult = res[res.length - 1];
    if (ult && ult.novo === marcas[k]) ult.texto += ' ' + w;
    else res.push({ texto: (res.length ? ' ' : '') + w, novo: marcas[k] });
  });
  return res;
}
