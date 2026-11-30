import { test } from "node:test";
import assert from "node:assert/strict";
import { CURSOS, SCHEMA_REQUISITOS, normalizarRequisitos, elegibilidade, aceita, nivelDoPerfil } from "../src/lib/requisitos.js";
import { SNAPSHOT_ABERTOS } from "../src/data/abertos-snapshot.js";

const k = (n, e, q, c = []) => ({ n, e, q, c, r: "", v: null, s: null });
const concurso = (cargos, extra = {}) => ({ id: "x", escolaridade: "", requisitos: cargos ? { cargos } : null, ...extra });

test("lista de cursos sem ids repetidos e com níveis válidos", () => {
  assert.equal(new Set(CURSOS.map((c) => c.id)).size, CURSOS.length);
  assert.ok(CURSOS.every((c) => c.nivel === "superior" || c.nivel === "tecnico"));
  assert.ok(CURSOS.find((c) => c.id === "agronomia") && CURSOS.find((c) => c.id === "educacao_fisica"));
  const enumCursos = SCHEMA_REQUISITOS.properties.cargos.items.properties.cursos.items.enum;
  assert.equal(enumCursos.length, CURSOS.length);
});

test("normalizarRequisitos limpa cursos desconhecidos e cargos repetidos", () => {
  const r = normalizarRequisitos({ encontrou_edital: true, cargos: [
    { nome: "Engenheiro Agrônomo", escolaridade: "superior", qualquer_area: false, cursos: ["agronomia", "inexistente"], requisito: "Graduação em Agronomia", vagas: 3, salario: 9000 },
    { nome: "engenheiro agrônomo", escolaridade: "superior", qualquer_area: false, cursos: ["agronomia"], requisito: "", vagas: null, salario: null },
    { nome: "Sem nível", escolaridade: "doutorado", qualquer_area: false, cursos: [], requisito: "", vagas: null, salario: null },
  ] });
  assert.equal(r.encontrou, true);
  assert.equal(r.cargos.length, 1);
  assert.deepEqual(r.cargos[0].c, ["agronomia"]);
  assert.equal(normalizarRequisitos({ encontrou_edital: true, cargos: [] }).encontrou, false);
});

test("elegibilidade: curso específico, qualquer graduação e nível médio", () => {
  const agronomo = { cursos: ["agronomia"] };
  const edfisica = { cursos: ["educacao_fisica"] };
  const medio = { cursos: [], nivel: "medio" };
  assert.equal(nivelDoPerfil(agronomo), "superior");
  assert.equal(nivelDoPerfil({ cursos: ["tec_agropecuaria"] }), "tecnico");
  const c = concurso([k("Engenheiro Agrônomo", "superior", false, ["agronomia"]), k("Professor de Educação Física", "superior", false, ["educacao_fisica"]), k("Agente", "superior", true), k("Assistente", "medio", false)]);
  assert.equal(elegibilidade(c, agronomo).nivel, "curso");
  assert.deepEqual(elegibilidade(c, agronomo).porNivel.curso, ["Engenheiro Agrônomo"]);
  assert.equal(elegibilidade(c, edfisica).porNivel.curso[0], "Professor de Educação Física");
  assert.equal(elegibilidade(c, medio).nivel, "medio");
  const soQualquer = concurso([k("Agente", "superior", true)]);
  assert.equal(elegibilidade(soQualquer, agronomo).nivel, "superior");
  assert.equal(elegibilidade(soQualquer, medio).nivel, null);
  const direito = concurso([k("Delegado", "superior", false, ["direito"])]);
  assert.equal(elegibilidade(direito, agronomo).nivel, null);
  assert.equal(elegibilidade(direito, agronomo).conhecido, true);
  const tecnico = concurso([k("Técnico em Agropecuária", "tecnico", false, ["tec_agropecuaria"])]);
  assert.equal(elegibilidade(tecnico, { cursos: ["tec_agropecuaria"] }).nivel, "curso");
  assert.equal(elegibilidade(tecnico, agronomo).nivel, null);
});

test("aceita respeita o alcance e os concursos sem requisitos lidos", () => {
  const agronomo = { cursos: ["agronomia"] };
  const especifico = concurso([k("Engenheiro Agrônomo", "superior", false, ["agronomia"])]);
  const qualquer = concurso([k("Agente", "superior", true)]);
  const medio = concurso([k("Soldado", "medio", false)]);
  const semLer = concurso(null);
  const semLerMedio = concurso(null, { escolaridade: "Médio" });
  assert.equal(aceita(especifico, agronomo, "curso"), true);
  assert.equal(aceita(qualquer, agronomo, "curso"), false);
  assert.equal(aceita(qualquer, agronomo, "superior"), true);
  assert.equal(aceita(medio, agronomo, "superior"), false);
  assert.equal(aceita(medio, agronomo, "medio"), true);
  assert.equal(aceita(semLer, agronomo, "medio"), false);
  assert.equal(aceita(semLer, agronomo, "medio", true), true);
  assert.equal(aceita(semLerMedio, agronomo, "medio"), true);
});

test("lista inicial: agrônomo encontra os concursos de qualquer graduação", () => {
  const l = SNAPSHOT_ABERTOS.concursos;
  const agronomo = { cursos: ["agronomia"] };
  const ok = l.filter((c) => aceita(c, agronomo, "superior")).map((c) => c.orgao);
  assert.ok(ok.includes("PC PE") && ok.includes("SEAP PE"), ok.join(","));
  assert.ok(!l.filter((c) => aceita(c, agronomo, "curso")).some((c) => c.orgao === "TJ CE"), "notários pedem Direito");
  assert.ok(l.filter((c) => aceita(c, { cursos: ["direito"] }, "curso")).some((c) => c.orgao === "TJ CE"));
});
