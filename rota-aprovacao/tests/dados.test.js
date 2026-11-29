import { test } from "node:test";
import assert from "node:assert/strict";
import { BANCO, TEXTOS } from "../src/data/questoes/index.js";
import { DISCIPLINAS, LEIS, getTopico } from "../src/data/disciplinas.js";
import { CONCURSOS } from "../src/data/concursos.js";
import { BANCAS } from "../src/data/bancas.js";
import { podeVirarCE } from "../src/lib/simulado.js";

test("ids de questões são únicos", () => {
  const ids = BANCO.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("toda questão aponta para disciplina e tópico existentes", () => {
  for (const q of BANCO) assert.ok(getTopico(q.d, q.t), `${q.id}: tópico ${q.d}.${q.t} inexistente`);
});

test("questões de múltipla escolha têm 5 alternativas distintas e comentário", () => {
  for (const q of BANCO.filter((x) => x.o)) {
    assert.equal(q.o.length, 5, `${q.id} deve ter 5 alternativas`);
    assert.equal(new Set(q.o).size, 5, `${q.id} tem alternativas repetidas`);
    assert.ok(q.q && q.e, `${q.id} sem enunciado ou comentário`);
  }
});

test("itens Certo/Errado têm gabarito booleano e comentário", () => {
  for (const q of BANCO.filter((x) => typeof x.ce === "string")) {
    assert.equal(typeof q.g, "boolean", q.id);
    assert.ok(q.e, q.id);
  }
});

test("toda questão serve para simulados Certo/Errado (Cebraspe)", () => {
  for (const q of BANCO) assert.ok(podeVirarCE(q), `${q.id} não pode virar item C/E`);
});

test("textos-base referenciados existem", () => {
  for (const q of BANCO.filter((x) => x.tx)) assert.ok(TEXTOS[q.tx], q.id);
});

test("leis referenciadas existem e usam https", () => {
  for (const d of DISCIPLINAS) for (const t of d.topicos) for (const l of t.leis || []) {
    assert.ok(LEIS[l], `${d.id}.${t.id}: lei ${l}`);
    assert.match(LEIS[l].url, /^https:\/\//);
  }
});

test("concursos usam bancas e disciplinas válidas", () => {
  for (const c of CONCURSOS) {
    assert.ok(BANCAS[c.banca], c.id);
    for (const d of c.disciplinas) {
      assert.ok(DISCIPLINAS.find((x) => x.id === d.id), `${c.id}: ${d.id}`);
      assert.ok(d.q > 0);
    }
  }
});

test("toda disciplina tem questões no banco", () => {
  for (const d of DISCIPLINAS) assert.ok(BANCO.some((q) => q.d === d.id), d.id);
});
