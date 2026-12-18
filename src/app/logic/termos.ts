/**
 * Dicionário de termos técnicos e de mercado, usado em duas coisas:
 *  1. Achar palavras-chave na descrição da vaga (cobertura).
 *  2. Detectar tecnologias que a IA tenha colocado e que não existem no currículo base.
 *
 * Cada entrada: nome canônico -> variantes (todas comparadas sem acento e sem diferença de caixa).
 * Acrescente termos à vontade.
 */
export const TERMOS: Record<string, string[]> = {
  // Linguagens
  Java: ['java'],
  JavaScript: ['javascript', 'js', 'ecmascript'],
  TypeScript: ['typescript', 'ts'],
  'C#': ['c#', 'csharp', 'c sharp'],
  Python: ['python'],
  Go: ['golang'],
  Kotlin: ['kotlin'],
  Swift: ['swift'],
  'C++': ['c++'],
  PHP: ['php'],
  Ruby: ['ruby'],
  Rust: ['rust'],
  Scala: ['scala'],
  Dart: ['dart'],
  SQL: ['sql'],
  HTML: ['html', 'html5'],
  CSS: ['css', 'css3'],
  // Back-end
  'Spring Boot': ['spring boot', 'springboot'],
  Spring: ['spring framework', 'spring cloud', 'spring security', 'spring data'],
  Quarkus: ['quarkus'],
  'Node.js': ['node.js', 'nodejs', 'node'],
  Express: ['express', 'express.js'],
  NestJS: ['nestjs', 'nest.js'],
  '.NET': ['.net', 'dotnet', 'asp.net', '.net core'],
  Django: ['django'],
  Flask: ['flask'],
  FastAPI: ['fastapi'],
  Laravel: ['laravel'],
  EJB: ['ejb'],
  'Java EE': ['java ee', 'jakarta ee', 'j2ee'],
  WebSphere: ['websphere'],
  JBoss: ['jboss', 'wildfly'],
  Hibernate: ['hibernate', 'jpa'],
  'APIs REST': ['rest', 'restful', 'api rest', 'apis rest', 'rest api', 'rest apis'],
  GraphQL: ['graphql'],
  gRPC: ['grpc'],
  SOAP: ['soap'],
  Microsserviços: ['microsservicos', 'microservicos', 'microservices', 'microservice', 'microsservico', 'microservico'],
  BFF: ['bff', 'bffs', 'backend for frontend'],
  SOA: ['soa'],
  Kafka: ['kafka'],
  RabbitMQ: ['rabbitmq'],
  'Mensageria': ['mensageria', 'message broker', 'filas'],
  // Front / mobile
  React: ['react', 'react.js', 'reactjs'],
  'React Native': ['react native', 'react-native'],
  'Next.js': ['next.js', 'nextjs'],
  Angular: ['angular'],
  'Angular Material': ['angular material'],
  Vue: ['vue', 'vue.js', 'vuejs', 'nuxt'],
  Redux: ['redux'],
  RxJS: ['rxjs'],
  Tailwind: ['tailwind', 'tailwindcss'],
  Bootstrap: ['bootstrap'],
  Flutter: ['flutter'],
  Expo: ['expo'],
  'Micro-frontends': ['micro-frontends', 'micro frontends', 'microfrontends', 'micro-frontend', 'microfrontend'],
  'Design System': ['design system', 'design systems'],
  Figma: ['figma'],
  Thymeleaf: ['thymeleaf'],
  MVVM: ['mvvm'],
  Android: ['android'],
  iOS: ['ios'],
  // Dados
  PostgreSQL: ['postgresql', 'postgres'],
  MySQL: ['mysql'],
  Oracle: ['oracle', 'oracle db', 'pl/sql'],
  'SQL Server': ['sql server', 'mssql'],
  MongoDB: ['mongodb', 'mongo'],
  Redis: ['redis'],
  SQLite: ['sqlite'],
  Firebase: ['firebase'],
  Supabase: ['supabase'],
  DynamoDB: ['dynamodb'],
  Elasticsearch: ['elasticsearch', 'elastic'],
  // Testes e qualidade
  JUnit: ['junit'],
  Mockito: ['mockito'],
  Jest: ['jest'],
  Cypress: ['cypress'],
  Selenium: ['selenium'],
  Playwright: ['playwright'],
  SonarQube: ['sonarqube', 'sonar'],
  TDD: ['tdd'],
  'Testes unitários': ['testes unitarios', 'teste unitario', 'unit tests', 'unit testing'],
  'Testes de integração': ['testes de integracao', 'integration tests'],
  'Clean Code': ['clean code', 'codigo limpo'],
  'Clean Architecture': ['clean architecture', 'arquitetura limpa'],
  DDD: ['ddd', 'domain driven design'],
  SOLID: ['solid'],
  'Design Patterns': ['design patterns', 'padroes de projeto'],
  'Code Review': ['code review', 'revisao de codigo', 'revisoes de codigo'],
  // DevOps / Cloud
  Docker: ['docker'],
  Kubernetes: ['kubernetes', 'k8s'],
  OpenShift: ['openshift'],
  'CI/CD': ['ci/cd', 'ci', 'cd', 'integracao continua', 'entrega continua'],
  Jenkins: ['jenkins'],
  'GitHub Actions': ['github actions'],
  'GitLab CI': ['gitlab ci', 'gitlab'],
  'Azure DevOps': ['azure devops'],
  Git: ['git'],
  GitHub: ['github'],
  AWS: ['aws', 'amazon web services', 'lambda', 'ec2', 's3'],
  Azure: ['azure'],
  GCP: ['gcp', 'google cloud'],
  Terraform: ['terraform'],
  Linux: ['linux'],
  SRE: ['sre', 'site reliability'],
  Observabilidade: ['observabilidade', 'observability', 'monitoramento', 'monitoring'],
  Grafana: ['grafana'],
  Prometheus: ['prometheus'],
  Datadog: ['datadog'],
  Dynatrace: ['dynatrace'],
  Splunk: ['splunk'],
  'New Relic': ['new relic'],
  Postman: ['postman'],
  Swagger: ['swagger', 'openapi'],
  Jira: ['jira'],
  // Métodos
  'Agile/Scrum': ['agil', 'ageis', 'agile', 'scrum'],
  Kanban: ['kanban'],
  // Domínio
  'Open Finance': ['open finance', 'open banking'],
  PIX: ['pix'],
  Crédito: ['credito'],
  'Setor bancário': ['banco', 'bancos', 'bancario', 'bancaria', 'banking', 'instituicao financeira', 'fintech'],
  Pagamentos: ['pagamentos', 'payments', 'meios de pagamento'],
  // IA / dados
  'Machine Learning': ['machine learning', 'aprendizado de maquina'],
  LLM: ['llm', 'llms', 'ia generativa', 'genai'],
  // Idiomas
  Inglês: ['ingles', 'english'],
  Espanhol: ['espanhol', 'spanish'],
};

/** Remove acentos e baixa a caixa. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function escaparRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

const cacheRegex = new Map<string, RegExp>();

/** Regex que acha a variante como palavra inteira (respeitando símbolos como "#", "+", "."). */
function regexVariante(variante: string): RegExp {
  let r = cacheRegex.get(variante);
  if (!r) {
    r = new RegExp(`(^|[^a-z0-9#+.])${escaparRegex(variante)}(?![a-z0-9#+])`, 'i');
    cacheRegex.set(variante, r);
  }
  return r;
}

/** Variantes muito curtas/ambíguas que só contam se aparecerem em maiúsculas no texto original. */
const AMBIGUAS = new Set(['ci', 'cd', 'ts', 'js', 'go']);

export function contemTermo(textoNormalizado: string, canonico: string, textoOriginal?: string): boolean {
  const variantes = TERMOS[canonico] ?? [normalizar(canonico)];
  return variantes.some((v) => {
    if (!regexVariante(v).test(textoNormalizado)) return false;
    if (AMBIGUAS.has(v) && textoOriginal !== undefined) {
      // "CI", "CD", "TS", "JS", "GO": exigir caixa alta no original para não pegar palavras comuns.
      return new RegExp(`(^|[^A-Za-z])${escaparRegex(v.toUpperCase())}(?![A-Za-z])`).test(textoOriginal);
    }
    return true;
  });
}

/** Lista os termos canônicos do dicionário encontrados num texto. */
export function termosEncontrados(texto: string): string[] {
  const n = normalizar(texto);
  return Object.keys(TERMOS).filter((c) => contemTermo(n, c, texto));
}
