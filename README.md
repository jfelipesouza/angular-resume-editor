# Currículo IA

Site em Angular + TypeScript que adapta o seu currículo para cada vaga **sem inventar informação**.
Roda 100% no navegador: não tem backend, e os dados ficam salvos no próprio navegador (localStorage).

## Como funciona

1. **Envio do PDF**: a tela inicial pede o currículo em PDF. O texto é lido no navegador com pdf.js e organizado
   em seções, experiências e tópicos, com IA (transcrição fiel) ou sem IA (separação básica pelas seções do PDF).
2. **Editar currículo**: é a sua base de fatos. Mostra a *Conferência com o PDF*, que marca qualquer trecho com
   palavras, números ou tecnologias que não estão no arquivo original, e um *Diagnóstico rápido*. O PDF original
   fica visível ao lado, em "PDF original", para comparar enquanto edita.
3. **Vaga e IA**: cole a descrição da vaga e clique em *Adaptar com IA*. O site chama a API do Gemini ou da Claude
   direto do navegador, com a sua chave. Você também pode criar uma versão para editar à mão, sem IA.
4. **Revisão**: mostra cada frase adaptada ao lado da original, com as palavras que mudaram destacadas, e os alertas
   da verificação automática. Dá para editar, reordenar, voltar ao texto original ou remover cada tópico.
5. **Baixar PDF** (pela impressão do navegador, em "Salvar como PDF") ou **Baixar .tex** (compila no Overleaf).

## Como o site evita invenção

- **Campos travados**: nome, contatos, cargos, empresas, datas, formação e idiomas **nunca** vêm da IA. Eles são
  sempre copiados da base. A IA só mexe em título, resumo, texto e ordem dos tópicos e ordem das competências.
- **Rastreio de origem**: cada tópico adaptado precisa dizer de qual tópico real da base veio. Tópico sem origem
  válida é marcado como erro.
- **Verificação automática** (`src/app/logic/verificador.ts`) marca:
  - tecnologias que não aparecem na base (dicionário em `src/app/logic/termos.ts`);
  - números e percentuais novos (ex.: "reduzi 30%");
  - tempo de experiência diferente ("7 anos" quando a base diz 5);
  - siglas e nomes próprios desconhecidos (ex.: um banco que não está na base);
  - competências e certificações fora da base. Essas são removidas automaticamente.
- **Palavras-chave**: compara a vaga com o currículo e separa o que você tem, o que tem mas ficou de fora, e o que
  não tem. O que você não tem **não é adicionado**: aparece como lacuna.

A verificação não entende o sentido das frases. Uma afirmação como "liderei a equipe" sem termo técnico ou número
novo não é pega, por isso leia os trechos destacados na Revisão.

## Rodar no seu computador

Precisa do Node.js 20 ou mais novo.

```bash
npm install
npm start
```

Abra http://localhost:4200.

## Publicar de graça (site estático)

```bash
npm run build
```

O resultado fica em `dist/curriculo-ia/browser/`. Essa pasta pode ser publicada em qualquer hospedagem estática,
como GitHub Pages, Netlify ou Vercel. Ela não abre com duplo clique no `index.html`: precisa ser servida por HTTP.
Para testar localmente: `npx serve dist/curriculo-ia/browser`.

## Chave da API

- **Gemini**: crie em https://aistudio.google.com ("Get API key"). Tem plano gratuito.
- **Claude**: crie em https://console.anthropic.com. É cobrado por uso.

O PDF precisa ter texto selecionável (exportado do Word, Google Docs, Overleaf, LinkedIn…). PDF escaneado como
imagem não funciona. O arquivo também fica salvo no navegador para ser reaberto depois.

A chave fica salva só no navegador e vai apenas para a API escolhida. Como o site não tem backend, quem tiver acesso
ao seu navegador consegue ver a chave. Use em um computador pessoal e não publique o site com a chave embutida no código.
Se um modelo padrão deixar de existir, troque o nome em Configurações.

## Estrutura

```
src/app/
  models/curriculo.model.ts   tipos
  logic/prompt.ts             instruções de adaptação enviadas à IA
  logic/extracao.ts           extração do PDF (IA e básica), conferência com o PDF e diagnóstico
  services/pdf.service.ts     leitura do PDF com pdf.js (worker copiado pelo angular.json)
  logic/verificador.ts        verificação anti-invenção e diff
  logic/termos.ts             dicionário de tecnologias (acrescente termos aqui)
  logic/cobertura.ts          palavras-chave da vaga x currículo
  logic/latex.ts              gerador do .tex
  services/ia.service.ts      chamadas ao Gemini / Claude via fetch
  services/curriculo.store.ts estado com signals + localStorage
  components/                 telas (upload, editor, vaga, revisão, configurações, pré-visualização, visualizador de PDF)
```
