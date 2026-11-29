export default [
  {
    id: "mf01", t: "juros_simples",
    q: "Um capital de R$ 2.000,00 aplicado a juros simples de 2% ao mês, durante 6 meses, rende juros de:",
    o: ["R$ 240,00.", "R$ 120,00.", "R$ 252,32.", "R$ 2.240,00.", "R$ 200,00."],
    e: "J = C × i × t = 2.000 × 0,02 × 6 = 240. (R$ 2.240,00 é o montante, não os juros; R$ 252,32 seriam os juros compostos.)",
  },
  {
    id: "mf02", t: "juros_compostos",
    q: "Um capital de R$ 1.000,00 aplicado a juros compostos de 10% ao mês, por 2 meses, gera um montante de:",
    o: ["R$ 1.210,00.", "R$ 1.200,00.", "R$ 1.100,00.", "R$ 1.331,00.", "R$ 1.020,00."],
    e: "M = C × (1 + i)ⁿ = 1.000 × 1,1² = 1.000 × 1,21 = 1.210. (R$ 1.200,00 seria em juros simples.)",
  },
  {
    id: "mf03", t: "taxas",
    q: "No regime de juros compostos, a taxa anual equivalente a 1% ao mês é de:",
    o: [
      "aproximadamente 12,68% ao ano.",
      "exatamente 12% ao ano.",
      "aproximadamente 11,36% ao ano.",
      "aproximadamente 13,50% ao ano.",
      "exatamente 1% ao ano.",
    ],
    e: "(1,01)¹² − 1 ≈ 0,1268 = 12,68% a.a. Em juros compostos, a taxa equivalente é maior que a proporcional (12%).",
  },
  {
    id: "mf04", t: "taxas",
    q: "Uma taxa nominal de 24% ao ano, com capitalização mensal, corresponde a uma taxa efetiva mensal de:",
    o: ["2% ao mês.", "24% ao mês.", "1,8% ao mês.", "2,4% ao mês.", "12% ao mês."],
    e: "Taxa nominal com capitalização mensal: divide-se proporcionalmente: 24% ÷ 12 = 2% ao mês (efetiva mensal).",
  },
  {
    id: "mf05", t: "descontos",
    q: "Um título de R$ 5.000,00 foi descontado 3 meses antes do vencimento, à taxa de desconto comercial simples de 2% ao mês. O valor do desconto é de:",
    o: ["R$ 300,00.", "R$ 100,00.", "R$ 306,12.", "R$ 4.700,00.", "R$ 150,00."],
    e: "Desconto comercial (por fora): D = N × i × t = 5.000 × 0,02 × 3 = 300. O valor recebido seria R$ 4.700,00.",
  },
  {
    id: "mf06", t: "amortizacao",
    q: "No Sistema de Amortização Constante (SAC):",
    o: [
      "as amortizações são iguais e as prestações são decrescentes.",
      "as prestações são iguais durante todo o financiamento.",
      "os juros são constantes em todas as parcelas.",
      "as amortizações são crescentes e as prestações são iguais.",
      "não há cobrança de juros sobre o saldo devedor.",
    ],
    e: "No SAC, a amortização é constante e os juros caem com o saldo devedor, por isso as prestações diminuem. Prestações iguais com amortizações crescentes caracterizam o sistema Price (francês).",
  },
  {
    id: "mf07", t: "amortizacao",
    q: "Um financiamento de R$ 12.000,00 pelo SAC, em 12 parcelas mensais, à taxa de 1% ao mês, terá a primeira prestação no valor de:",
    o: ["R$ 1.120,00.", "R$ 1.000,00.", "R$ 1.012,00.", "R$ 1.200,00.", "R$ 1.066,19."],
    e: "Amortização = 12.000 ÷ 12 = 1.000. Juros da 1ª parcela = 1% × 12.000 = 120. Prestação = 1.120. (R$ 1.066,19 seria a prestação fixa no sistema Price.)",
  },
  {
    id: "mf08", t: "amortizacao",
    ce: "No sistema Price, as prestações são constantes e a parcela de amortização cresce ao longo do tempo.",
    g: true,
    e: "Como os juros diminuem com o saldo devedor e a prestação é fixa, a parte que amortiza a dívida aumenta a cada parcela.",
  },
  {
    id: "mf09", t: "juros_simples",
    ce: "No regime de juros simples, o montante cresce de forma exponencial ao longo do tempo.",
    g: false,
    e: "Em juros simples, o crescimento é LINEAR (os juros incidem só sobre o capital inicial). O crescimento exponencial é característico dos juros compostos.",
  },
];
