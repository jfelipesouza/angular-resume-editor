import { Curriculo } from '../models/curriculo.model';

export const INSTRUCOES_SISTEMA = `Você é um especialista em currículos para tecnologia e em sistemas de triagem automática (ATS).
Sua tarefa é ADAPTAR um currículo real para uma vaga específica, SEM INVENTAR NADA.

REGRAS OBRIGATÓRIAS (violá-las torna o resultado inútil):
1. Use somente fatos presentes no CURRÍCULO BASE. Não adicione tecnologias, ferramentas, números, percentuais, prazos,
   empresas, clientes, cargos, certificações, responsabilidades, resultados ou senioridade que não estejam escritos lá.
2. Se a vaga pede algo que a base não comprova, NÃO coloque no currículo. Liste em "lacunas".
3. Você PODE: reordenar tópicos e seções; reescrever frases para destacar o que é relevante para a vaga; usar o
   vocabulário da vaga quando ele for sinônimo exato do que já está escrito (ex.: "microservices" = "microsserviços",
   "APIs RESTful" = "APIs REST"); juntar dois tópicos reais num só; omitir tópicos pouco relevantes (mantenha pelo menos
   um tópico por experiência); reordenar e filtrar competências e certificações.
4. Cada tópico adaptado deve indicar em "origem" os ids dos tópicos da base que o sustentam (ids como "exp1-b3").
   Um tópico só pode usar origens da MESMA experiência.
5. Competências e certificações devem ser copiadas exatamente como estão na base (pode mudar ordem, agrupar e omitir).
6. Não altere o número de anos de experiência nem qualquer data.
7. Escreva em português do Brasil, com verbos de ação no passado ou presente, frases diretas e sem exageros.
   NÃO use travessão (—). Evite clichês como "apaixonado por", "resultados transformadores", "alto impacto", "sinergia".
8. O título deve ter no máximo ~100 caracteres. O resumo deve ter de 3 a 5 frases.

Responda APENAS com um JSON válido, sem markdown, neste formato:
{
  "titulo": "string",
  "resumo": "string",
  "experiencias": [
    { "id": "exp1", "secoes": [ { "titulo": "string (pode ser vazio)", "itens": [ { "origem": ["exp1-b2"], "texto": "string" } ] } ] }
  ],
  "competencias": [ { "nome": "string", "itens": ["string"] } ],
  "certificacoes": ["string"],
  "lacunas": ["requisito da vaga que a base não comprova"],
  "observacoes": ["frase curta explicando uma escolha de priorização"]
}
Inclua TODAS as experiências da base, na mesma ordem, usando os mesmos ids.`;

/** Versão enxuta da base para o prompt (sem contatos, que a IA não precisa ver). */
export function baseParaPrompt(c: Curriculo) {
  return {
    titulo: c.titulo,
    resumo: c.resumo,
    experiencias: c.experiencias.map((e) => ({
      id: e.id,
      cargo: e.cargo,
      empresa: e.empresa,
      periodo: e.periodo,
      secoes: e.secoes.map((s) => ({ titulo: s.titulo, itens: s.itens.map((i) => ({ id: i.id, texto: i.texto })) })),
    })),
    formacao: c.formacao.map((f) => `${f.curso}, ${f.instituicao} (${f.periodo})`),
    competencias: c.competencias.map((k) => ({ nome: k.nome, itens: k.itens })),
    certificacoes: c.certificacoes,
    idiomas: c.idiomas,
  };
}

export function montarPedido(base: Curriculo, vaga: string): string {
  return `CURRÍCULO BASE (única fonte de fatos):
${JSON.stringify(baseParaPrompt(base), null, 2)}

DESCRIÇÃO DA VAGA:
"""
${vaga.trim()}
"""

Adapte o currículo para esta vaga seguindo todas as regras. Responda só com o JSON.`;
}
