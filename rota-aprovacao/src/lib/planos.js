// Limites do plano grátis (valem só com COBRANCA_ATIVA=1). Usados pelo servidor (api/_cota.js)
// e pela tela de Planos, para que o que o app promete seja o que o servidor aplica.
export const LIMITES = {
  questoes: { qtd: 5, periodo: "semana", nome: "questões com IA" },
  redacao: { qtd: 1, periodo: "mes", nome: "correção de redação" },
  tutor: { qtd: 10, periodo: "dia", nome: "perguntas ao tutor" },
  edital: { qtd: 2, periodo: "mes", nome: "leituras de edital" },
};

const POR = { dia: "por dia", semana: "por semana", mes: "por mês" };
export function textoLimite(tipo) {
  const l = LIMITES[tipo];
  return `${l.qtd} ${POR[l.periodo]}`;
}
