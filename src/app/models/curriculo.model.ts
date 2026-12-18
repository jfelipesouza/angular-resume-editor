/**
 * Modelo de dados do currículo.
 *
 * A "base" é a fonte da verdade: só contém fatos reais escritos por você.
 * A versão "adaptada" para uma vaga é sempre derivada da base. Campos factuais
 * (nome, contatos, empresas, cargos, datas, formação, certificações, idiomas)
 * NUNCA vêm da IA: são copiados da base. A IA só pode mexer em título, resumo,
 * texto/ordem dos tópicos e ordem/seleção das competências.
 */

export interface Contato {
  local: string;
  email: string;
  telefone: string;
  linkedin: string;
  github: string;
}

export interface Item {
  /** Identificador estável, usado para rastrear de onde veio cada frase adaptada. */
  id: string;
  texto: string;
  /** Só na versão adaptada: ids dos itens da base que sustentam este texto. */
  origem?: string[];
}

export interface SecaoExperiencia {
  id: string;
  /** Subtítulo opcional, ex.: "Back-end". */
  titulo: string;
  itens: Item[];
}

export interface Experiencia {
  id: string;
  cargo: string;
  empresa: string;
  periodo: string;
  local: string;
  secoes: SecaoExperiencia[];
}

export interface Formacao {
  id: string;
  curso: string;
  instituicao: string;
  periodo: string;
}

export interface CategoriaCompetencia {
  id: string;
  nome: string;
  itens: string[];
}

export interface Curriculo {
  nome: string;
  titulo: string;
  contato: Contato;
  resumo: string;
  experiencias: Experiencia[];
  formacao: Formacao[];
  competencias: CategoriaCompetencia[];
  certificacoes: string[];
  idiomas: string[];
}

/** Formato que pedimos para a IA devolver (apenas o que ela pode alterar). */
export interface RespostaIA {
  titulo: string;
  resumo: string;
  experiencias: {
    id: string;
    secoes: { titulo: string; itens: { origem: string[]; texto: string }[] }[];
  }[];
  competencias: { nome: string; itens: string[] }[];
  certificacoes?: string[];
  /** Requisitos da vaga que o currículo base não comprova (não são adicionados). */
  lacunas?: string[];
  /** Comentários curtos da IA sobre o que priorizou. */
  observacoes?: string[];
}

export function novoId(prefixo: string): string {
  return `${prefixo}-${Math.random().toString(36).slice(2, 8)}`;
}
