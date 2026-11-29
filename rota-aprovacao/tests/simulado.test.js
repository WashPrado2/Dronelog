import { test } from "node:test";
import assert from "node:assert/strict";
import { BANCO } from "../src/data/questoes/index.js";
import { CONCURSOS } from "../src/data/concursos.js";
import { distribuir, montarSimulado, corrigir, paraItemCE, paraItemME, estatisticas } from "../src/lib/simulado.js";
import { topicosPriorizados } from "../src/lib/plano.js";
import { montarPedido, normalizarResposta } from "../src/lib/promptIA.js";

const concurso = (id) => {
  const c = CONCURSOS.find((x) => x.id === id);
  return { ...c, nome: `${c.orgao} — ${c.cargo}` };
};

test("distribuir respeita total, pesos e capacidade", () => {
  const pesos = [{ id: "a", q: 50 }, { id: "b", q: 25 }, { id: "c", q: 25 }];
  assert.deepEqual(distribuir(20, pesos, { a: 100, b: 100, c: 100 }), { a: 10, b: 5, c: 5 });
  const limitado = distribuir(20, pesos, { a: 3, b: 100, c: 100 });
  assert.equal(limitado.a, 3);
  assert.equal(limitado.a + limitado.b + limitado.c, 20);
  const pouco = distribuir(50, pesos, { a: 2, b: 2, c: 2 });
  assert.deepEqual(pouco, { a: 2, b: 2, c: 2 });
});

test("simulado Cebraspe gera itens Certo/Errado com penalidade", () => {
  const c = concurso("inss-tecnico");
  const s = montarSimulado({ concurso: c, bancaId: "cebraspe", total: 30, disciplinas: c.disciplinas.map((d) => d.id), banco: BANCO });
  assert.equal(s.itens.length, 30);
  assert.ok(s.itens.every((i) => i.tipo === "ce" && typeof i.gabarito === "boolean" && i.afirmacao));
  assert.equal(s.penalidade, true);
  assert.equal(new Set(s.itens.map((i) => i.uid)).size, 30, "itens repetidos");
  // responde tudo "Certo"
  for (const i of s.itens) s.respostas[i.uid] = true;
  const r = corrigir(s);
  assert.equal(r.certas + r.erradas + r.brancos, 30);
  assert.equal(r.nota, r.certas - r.erradas);
});

test("simulado IBFC usa 4 alternativas e Cesgranrio 5", () => {
  const c = concurso("correios-carteiro");
  const s = montarSimulado({ concurso: c, bancaId: "ibfc", total: 15, disciplinas: c.disciplinas.map((d) => d.id), banco: BANCO });
  assert.ok(s.itens.every((i) => i.tipo === "me" && i.alternativas.length === 4 && i.correta >= 0));
  const s2 = montarSimulado({ concurso: c, bancaId: "cesgranrio", total: 15, disciplinas: c.disciplinas.map((d) => d.id), banco: BANCO });
  assert.ok(s2.itens.every((i) => i.alternativas.length === 5));
  for (const i of s2.itens) s2.respostas[i.uid] = i.correta;
  const r = corrigir(s2);
  assert.equal(r.certas, s2.itens.length);
  assert.equal(r.percentual, 100);
});

test("filtro por tópicos limita as questões", () => {
  const c = concurso("inss-tecnico");
  const topicos = new Set(["portugues.crase"]);
  const s = montarSimulado({ concurso: c, bancaId: "fgv", total: 10, disciplinas: ["portugues"], topicos, banco: BANCO });
  assert.ok(s.itens.length > 0);
  assert.ok(s.itens.every((i) => i.d === "portugues" && i.t === "crase"));
});

test("item C/E derivado de questão errada traz a versão correta", () => {
  const q = BANCO.find((x) => x.id === "dc01");
  const errado = paraItemCE(q, () => 0.9); // força alternativa errada
  assert.equal(errado.gabarito, false);
  assert.ok(errado.correcao.includes("pluralismo político"));
  const certo = paraItemCE(q, () => 0.1);
  assert.equal(certo.gabarito, true);
  const assertiva = paraItemCE(BANCO.find((x) => x.id === "dc02"), () => 0.1);
  assert.match(assertiva.contexto, /julgue o item a seguir/);
});

test("item ME mantém a alternativa correta", () => {
  const q = BANCO.find((x) => x.id === "in01");
  for (let k = 0; k < 20; k++) {
    const it = paraItemME(q, 5);
    assert.equal(it.alternativas[it.correta], "ransomware.");
  }
});

test("prioridades levam em conta peso e desempenho", () => {
  const c = concurso("inss-tecnico");
  const lista = topicosPriorizados(c, {}, { porTopico: {} });
  assert.equal(lista[0].d, "previdenciario", "matéria de maior peso deve vir primeiro");
  const stats = estatisticas([{ porTopico: { "rlm.contagem": { c: 0, e: 4, b: 0, total: 4 } }, porDisciplina: {} }]);
  const lista2 = topicosPriorizados(c, {}, stats);
  const rlm = lista2.find((x) => x.t === "contagem");
  const rlmOutro = lista2.find((x) => x.t === "sequencias");
  assert.ok(rlm.prioridade > rlmOutro.prioridade);
  assert.match(rlm.motivo, /Acerto de 0%/);
});

test("pedido à IA valida entrada e normaliza resposta", () => {
  assert.throws(() => montarPedido({ banca: "xyz", disciplina: "rlm" }));
  const p = montarPedido({ banca: "ibfc", disciplina: "rlm", topicos: ["contagem"], quantidade: 99, concurso: "Correios" });
  assert.equal(p.quantidade, 6);
  assert.equal(p.nAlt, 4);
  assert.deepEqual(p.schema.properties.questoes.items.properties.topico.enum, ["contagem"]);
  const norm = normalizarResposta({ questoes: [
    { topico: "contagem", texto_base: "", enunciado: "Quanto é 2+2?", alternativas: ["A) 3", "B) 4", "C) 5", "D) 6"], indice_correta: 1, comentario: "Soma." },
    { topico: "contagem", texto_base: "", enunciado: "Inválida", alternativas: ["1", "1"], indice_correta: 0, comentario: "" },
  ] }, p);
  assert.equal(norm.length, 1);
  assert.equal(norm[0].o[0], "4");
  assert.equal(norm[0].origem, "ia");
  const pce = montarPedido({ banca: "cebraspe", disciplina: "etica" });
  const nce = normalizarResposta({ questoes: [{ topico: "lai", texto_base: "", afirmacao: "Item.", gabarito_certo: false, comentario: "x" }] }, pce);
  assert.equal(nce[0].ce, "Item.");
  assert.equal(nce[0].g, false);
});
