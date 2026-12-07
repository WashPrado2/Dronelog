import portugues, { TEXTOS } from "./portugues.js";
import rlm from "./rlm.js";
import informatica from "./informatica.js";
import constitucional from "./constitucional.js";
import administrativo from "./administrativo.js";
import etica from "./etica.js";
import previdenciario from "./previdenciario.js";
import bancarios from "./bancarios.js";
import matfin from "./matfin.js";
import penal from "./penal.js";
import processo_penal from "./processo_penal.js";
import transito from "./transito.js";
import legislacao_especial from "./legislacao_especial.js";
import administracao from "./administracao.js";
import arquivologia from "./arquivologia.js";
import vendas from "./vendas.js";
import tributario from "./tributario.js";
import contabilidade from "./contabilidade.js";
import direitos_humanos from "./direitos_humanos.js";
import AMPLIACAO from "./ampliacao.js";
import ESPECIFICAS from "./especificas.js";

export { TEXTOS };

const POR_DISCIPLINA = {
  portugues, rlm, informatica, constitucional, administrativo, etica, previdenciario,
  bancarios, matfin, penal, processo_penal, transito, legislacao_especial, administracao,
  arquivologia, vendas, tributario, contabilidade, direitos_humanos,
  ...ESPECIFICAS,
};

// Banco completo, com o id da disciplina (d) em cada questão.
export const BANCO = Object.entries(POR_DISCIPLINA).flatMap(([d, lista]) =>
  [...lista, ...(AMPLIACAO[d] || [])].map((q) => ({ ...q, d, origem: "banco" }))
);
