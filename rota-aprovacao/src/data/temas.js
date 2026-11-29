// Propostas de redação originais, escritas para o app, por área de concurso.
// Texto dissertativo-argumentativo, como pedem a maioria das bancas.

export const TEMAS = [
  {
    id: "educacao-financeira", area: "Bancária",
    titulo: "Educação financeira como ferramenta de cidadania",
    motivador: "O acesso ao crédito ficou mais fácil com os aplicativos, mas o endividamento das famílias também cresceu. Saber planejar o orçamento passou a ser uma necessidade do dia a dia.",
  },
  {
    id: "fraudes-digitais", area: "Bancária",
    titulo: "Golpes digitais e a responsabilidade compartilhada na segurança bancária",
    motivador: "Mensagens falsas, falsas centrais de atendimento e clonagem de contas fazem vítimas todos os dias. Bancos, governo e clientes têm papéis diferentes na prevenção.",
  },
  {
    id: "atendimento-humanizado", area: "Bancária",
    titulo: "Tecnologia e atendimento humanizado: como equilibrar?",
    motivador: "A automação reduz filas e custos, mas parte da população ainda depende do atendimento presencial para resolver problemas simples.",
  },
  {
    id: "envelhecimento", area: "Previdenciária",
    titulo: "O envelhecimento da população e a sustentabilidade da previdência",
    motivador: "A expectativa de vida aumentou e o número de nascimentos caiu. Isso muda a relação entre quem contribui e quem recebe benefícios.",
  },
  {
    id: "inclusao-digital", area: "Previdenciária",
    titulo: "Inclusão digital no acesso a serviços públicos",
    motivador: "Cada vez mais benefícios e documentos são pedidos pela internet, enquanto milhões de brasileiros ainda têm pouco acesso ou pouca familiaridade com a tecnologia.",
  },
  {
    id: "seguranca-tecnologia", area: "Policial",
    titulo: "O uso de tecnologia no combate ao crime e os limites da privacidade",
    motivador: "Câmeras inteligentes, reconhecimento facial e cruzamento de dados ajudam as investigações, mas levantam debates sobre privacidade e erros de identificação.",
  },
  {
    id: "transito", area: "Policial",
    titulo: "Violência no trânsito: educação, fiscalização e responsabilidade",
    motivador: "Acidentes de trânsito estão entre as principais causas de morte de jovens no país. Excesso de velocidade, álcool e uso do celular ao volante seguem frequentes.",
  },
  {
    id: "justica-tributaria", area: "Fiscal",
    titulo: "Justiça tributária e combate à sonegação",
    motivador: "A sonegação reduz recursos para serviços públicos e desequilibra a concorrência entre empresas. Ao mesmo tempo, o sistema tributário é visto como complexo e pesado.",
  },
  {
    id: "acesso-justica", area: "Tribunais",
    titulo: "Acesso à justiça e celeridade processual na era digital",
    motivador: "O processo eletrônico acelerou etapas, mas o volume de ações continua alto e parte dos cidadãos tem dificuldade de acompanhar seus processos.",
  },
  {
    id: "transparencia", area: "Administrativa",
    titulo: "Transparência e controle social na administração pública",
    motivador: "Portais de transparência e a Lei de Acesso à Informação permitem acompanhar gastos públicos, mas poucos cidadãos usam essas ferramentas.",
  },
  {
    id: "etica-servico", area: "Administrativa",
    titulo: "Ética no serviço público e a confiança do cidadão",
    motivador: "A confiança nas instituições depende da conduta de quem as representa, no atendimento, no uso dos recursos e na transparência das decisões.",
  },
  {
    id: "desinformacao", area: "Geral",
    titulo: "Desinformação nas redes sociais e seus impactos na sociedade",
    motivador: "Notícias falsas se espalham mais rápido que as verdadeiras e afetam decisões sobre saúde, economia e política.",
  },
];

export function temasPorArea(area) {
  const lista = TEMAS.filter((t) => t.area === area);
  return [...lista, ...TEMAS.filter((t) => t.area !== area)];
}
