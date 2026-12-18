import { Curriculo } from '../models/curriculo.model';
import { corpus } from './verificador';
import { contemTermo, normalizar, termosEncontrados } from './termos';

export interface Cobertura {
  /** Termos da vaga que aparecem na versão exibida. */
  presentes: string[];
  /** Termos da vaga que existem na sua base mas ficaram de fora da versão exibida. */
  naBaseForaDaVersao: string[];
  /** Termos da vaga que não existem no seu currículo base (lacunas reais). */
  ausentes: string[];
  /** Termos da vaga que aparecem na versão exibida mas NÃO existem na base (possível invenção). */
  semComprovacao: string[];
  /** Percentual de termos da vaga cobertos pela versão exibida. */
  percentual: number;
}

export function calcularCobertura(vaga: string, base: Curriculo, versao: Curriculo): Cobertura {
  const termosVaga = termosEncontrados(vaga);
  const cb = corpus(base);
  const cv = corpus(versao);
  const cbn = normalizar(cb);
  const cvn = normalizar(cv);
  const presentes: string[] = [];
  const naBaseForaDaVersao: string[] = [];
  const ausentes: string[] = [];
  const semComprovacao: string[] = [];
  for (const t of termosVaga) {
    const naBase = contemTermo(cbn, t, cb);
    const naVersao = contemTermo(cvn, t, cv);
    if (naBase && naVersao) presentes.push(t);
    else if (naBase) naBaseForaDaVersao.push(t);
    else {
      ausentes.push(t);
      if (naVersao) semComprovacao.push(t);
    }
  }
  const percentual = termosVaga.length ? Math.round((presentes.length / termosVaga.length) * 100) : 0;
  return { presentes, naBaseForaDaVersao, ausentes, semComprovacao, percentual };
}
