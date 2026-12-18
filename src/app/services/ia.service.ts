import { Injectable } from '@angular/core';
import { Curriculo, RespostaIA } from '../models/curriculo.model';
import { INSTRUCOES_SISTEMA, montarPedido } from '../logic/prompt';
import { curriculoDaExtracao, INSTRUCOES_EXTRACAO, pedidoExtracao } from '../logic/extracao';

export type Provedor = 'claude' | 'gemini';

export interface ConfigIA {
  provedor: Provedor;
  chaveClaude: string;
  modeloClaude: string;
  chaveGemini: string;
  modeloGemini: string;
}

export const CONFIG_PADRAO: ConfigIA = {
  provedor: 'gemini',
  chaveClaude: '',
  modeloClaude: 'claude-sonnet-5-5',
  chaveGemini: '',
  modeloGemini: 'gemini-2.5-flash',
};

/**
 * Chama a IA direto do navegador (sem backend).
 * A chave fica só no localStorage deste navegador e é enviada apenas para a API escolhida.
 */
@Injectable({ providedIn: 'root' })
export class IaService {
  temChave(cfg: ConfigIA): boolean {
    return !!(cfg.provedor === 'claude' ? cfg.chaveClaude : cfg.chaveGemini);
  }

  async adaptar(base: Curriculo, vaga: string, cfg: ConfigIA): Promise<RespostaIA> {
    return this.extrairJson(await this.chamar(INSTRUCOES_SISTEMA, montarPedido(base, vaga), cfg)) as RespostaIA;
  }

  /** Converte o texto do PDF em currículo estruturado (transcrição fiel). */
  async extrair(textoPdf: string, cfg: ConfigIA): Promise<Curriculo> {
    const json = this.extrairJson(await this.chamar(INSTRUCOES_EXTRACAO, pedidoExtracao(textoPdf), cfg));
    return curriculoDaExtracao(json as Parameters<typeof curriculoDaExtracao>[0]);
  }

  private chamar(sistema: string, pedido: string, cfg: ConfigIA): Promise<string> {
    return cfg.provedor === 'claude' ? this.chamarClaude(sistema, pedido, cfg) : this.chamarGemini(sistema, pedido, cfg);
  }

  private async chamarClaude(sistema: string, pedido: string, cfg: ConfigIA): Promise<string> {
    if (!cfg.chaveClaude) throw new Error('Informe a chave da API da Claude em Configurações.');
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': cfg.chaveClaude,
        'anthropic-version': '2023-06-01',
        // Necessário para a API aceitar chamadas feitas direto do navegador.
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: cfg.modeloClaude,
        max_tokens: 8000,
        system: sistema,
        messages: [{ role: 'user', content: pedido }],
      }),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(`Claude respondeu ${resp.status}: ${json?.error?.message ?? resp.statusText}`);
    return (json.content ?? []).map((b: { text?: string }) => b.text ?? '').join('');
  }

  private async chamarGemini(sistema: string, pedido: string, cfg: ConfigIA): Promise<string> {
    if (!cfg.chaveGemini) throw new Error('Informe a chave da API do Gemini em Configurações.');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.modeloGemini)}:generateContent`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': cfg.chaveGemini },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sistema }] },
        contents: [{ role: 'user', parts: [{ text: pedido }] }],
        generationConfig: { temperature: 0.3, responseMimeType: 'application/json' },
      }),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(`Gemini respondeu ${resp.status}: ${json?.error?.message ?? resp.statusText}`);
    return (json.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
  }

  /** Aceita JSON puro ou dentro de ```json ... ```. */
  private extrairJson(texto: string): unknown {
    const limpo = texto.replace(/^[\s\S]*?```(?:json)?\s*/i, (m) => (m.includes('```') ? '' : m)).replace(/```[\s\S]*$/, '');
    const inicio = limpo.indexOf('{');
    const fim = limpo.lastIndexOf('}');
    if (inicio < 0 || fim < inicio) throw new Error('A IA não devolveu um JSON válido. Tente de novo.');
    try {
      return JSON.parse(limpo.slice(inicio, fim + 1));
    } catch {
      throw new Error('Não consegui ler o JSON devolvido pela IA. Tente de novo.');
    }
  }
}
