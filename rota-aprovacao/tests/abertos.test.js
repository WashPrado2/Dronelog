import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FONTES, MAPA_FONTES, SCHEMA_LISTA, SCHEMA_EDITAL, normalizarLista, preservarPrimeiroVisto, mesclar, ordenar,
  inferirArea, correspondenciaCatalogo, paraDestino, filtrar, situacaoHoje, normalizarEdital, IDS_DISCIPLINAS,
} from "../src/lib/abertos.js";
import { SNAPSHOT_ABERTOS } from "../src/data/abertos-snapshot.js";
import { BANCAS } from "../src/data/bancas.js";
import { getDisciplina } from "../src/data/disciplinas.js";

const base = { cargos: [], inscricoes_ate: "", vagas: null, salario_maximo: null, escolaridade: "", uf: "", tipo: "concurso" };

test("fontes apontam para bancas do app e usam https", () => {
  for (const f of FONTES) {
    assert.ok(BANCAS[f.banca], f.id);
    for (const u of f.urls) assert.match(u, /^https:\/\//);
    for (const u of f.urls) assert.ok(f.dominios.some((d) => new URL(u).hostname.endsWith(d)), `${f.id}: ${u}`);
  }
});

test("esquemas da IA só usam objetos fechados", () => {
  const checar = (s) => {
    if (s.type === "object") {
      assert.equal(s.additionalProperties, false);
      assert.deepEqual([...s.required].sort(), Object.keys(s.properties).sort());
      Object.values(s.properties).forEach(checar);
    }
    if (s.items) checar(s.items);
  };
  checar(SCHEMA_LISTA);
  checar(SCHEMA_EDITAL);
});

test("normalizarLista descarta links de outro site, duplicados e situações inválidas", () => {
  const f = MAPA_FONTES.cebraspe;
  const r = normalizarLista({ concursos: [
    { ...base, orgao: "PC PE", nome: "PC PE 26", situacao: "inscricoes_abertas", link: "https://www.cebraspe.org.br/concursos/PC_PE_26", vagas: 1315, salario_maximo: 13560, uf: "pe" },
    { ...base, orgao: "PC PE", nome: "repetido", situacao: "inscricoes_abertas", link: "https://www.cebraspe.org.br/concursos/PC_PE_26#x" },
    { ...base, orgao: "Golpe", nome: "Golpe", situacao: "inscricoes_abertas", link: "https://site-falso.com/cebraspe.org.br" },
    { ...base, orgao: "X", nome: "X", situacao: "encerrado", link: "https://www.cebraspe.org.br/concursos/X" },
    { ...base, orgao: "Vencido", nome: "Vencido", situacao: "inscricoes_abertas", inscricoes_ate: "2026-01-10", link: "https://www.cebraspe.org.br/concursos/V", vagas: -3 },
  ] }, f, "2026-11-30");
  assert.equal(r.length, 2);
  assert.equal(r[0].id, "cebraspe:concursos-pc-pe-26");
  assert.equal(r[0].uf, "PE");
  assert.equal(r[0].banca, "cebraspe");
  assert.equal(r[1].situacao, "em_andamento", "prazo vencido vira em andamento");
  assert.equal(r[1].vagas, null);
});

test("primeiro visto é preservado e a mescla ordena por situação e prazo", () => {
  const f = MAPA_FONTES.fgv;
  const novos = normalizarLista({ concursos: [
    { ...base, orgao: "B", nome: "B", situacao: "em_andamento", link: "https://conhecimento.fgv.br/b" },
    { ...base, orgao: "A", nome: "A", situacao: "inscricoes_abertas", inscricoes_ate: "2026-12-20", link: "https://conhecimento.fgv.br/a" },
    { ...base, orgao: "C", nome: "C", situacao: "inscricoes_abertas", inscricoes_ate: "2026-12-05", link: "https://conhecimento.fgv.br/c" },
  ] }, f, "2026-11-30");
  const antigos = [{ id: "fgv:a", primeiroVisto: "2026-11-01" }];
  const p = preservarPrimeiroVisto(novos, antigos);
  assert.equal(p.find((x) => x.id === "fgv:a").primeiroVisto, "2026-11-01");
  assert.equal(p.find((x) => x.id === "fgv:b").primeiroVisto, "2026-11-30");
  const m = mesclar({ fgv: { em: "2026-11-30T09:00:00Z", itens: p }, cebraspe: { erro: "fora do ar" } });
  assert.deepEqual(m.concursos.map((c) => c.orgao), ["C", "A", "B"]);
  assert.equal(m.fontes.find((x) => x.id === "cebraspe").ok, false);
  assert.equal(m.atualizadoEm, "2026-11-30T09:00:00Z");
  assert.equal(ordenar([]).length, 0);
});

test("área e trilha sugeridas a partir do nome do concurso", () => {
  const c = (orgao, nome = orgao) => ({ orgao, nome, cargos: [], banca: "cebraspe", situacao: "em_andamento", escolaridade: "", link: "https://x" });
  assert.equal(inferirArea(c("PC PE", "PC PE 26")).area, "Policial");
  assert.equal(inferirArea(c("SEFAZ AL")).area, "Fiscal");
  assert.equal(inferirArea(c("TCE MA")).area, "Fiscal");
  assert.equal(inferirArea(c("TJ PB", "Tribunal de Justiça da Paraíba")).area, "Tribunais");
  assert.equal(inferirArea(c("BANESE")).area, "Bancária");
  assert.equal(inferirArea(c("Prefeitura de Macaé")).area, "Administrativa");
  assert.equal(correspondenciaCatalogo(c("PF", "PF 25")), "pf-agente");
  assert.equal(correspondenciaCatalogo(c("IBGE")), null);
  const d = paraDestino({ ...c("SEFAZ AL", "SEFAZ AL 26"), cargos: ["Auditor"] });
  assert.equal(d.area, "Fiscal");
  assert.equal(d.cargo, "Auditor");
  assert.ok(d.disciplinas.length >= 5 && d.disciplinas.every((x) => getDisciplina(x.id) && x.q > 0));
});

test("filtros e situação do dia", () => {
  const l = SNAPSHOT_ABERTOS.concursos;
  assert.ok(filtrar(l, { busca: "policia civil" }).length >= 1 || filtrar(l, { busca: "pc" }).length >= 1);
  assert.ok(filtrar(l, { uf: "AL" }).every((c) => c.uf === "AL"));
  assert.ok(filtrar(l, { banca: "fgv" }).every((c) => c.banca === "fgv"));
  assert.equal(situacaoHoje({ situacao: "inscricoes_abertas", inscricoesAte: "2026-12-01" }, "2026-12-02"), "em_andamento");
  assert.equal(situacaoHoje({ situacao: "inscricoes_abertas", inscricoesAte: "" }, "2026-12-02"), "inscricoes_abertas");
});

test("lista inicial tem dados válidos de várias bancas", () => {
  const l = SNAPSHOT_ABERTOS.concursos;
  assert.ok(l.length >= 90, `só ${l.length}`);
  assert.equal(new Set(l.map((c) => c.id)).size, l.length);
  assert.ok(new Set(l.map((c) => c.banca)).size >= 5);
  assert.ok(l.some((c) => c.situacao === "inscricoes_abertas"));
});

test("normalizarEdital aceita só matérias do app e soma repetidas", () => {
  const r = normalizarEdital({
    encontrou_edital: true, orgao: "PC PE", cargo: "Agente", data_prova: "2027-02-14", inscricoes_ate: "2026-12-30", escolaridade: "Superior",
    disciplinas: [{ id: "portugues", questoes: 20 }, { id: "portugues", questoes: 5 }, { id: "inexistente", questoes: 9 }, { id: "penal", questoes: 0 }],
    materias_fora_do_app: ["Criminologia"], observacoes: "Há teste físico.",
  });
  assert.equal(r.encontrou, true);
  assert.deepEqual(r.disciplinas, [{ id: "portugues", q: 25 }, { id: "penal", q: 5 }]);
  assert.equal(r.dataProva, "2027-02-14");
  assert.ok(IDS_DISCIPLINAS.includes("portugues"));
  assert.equal(normalizarEdital({ encontrou_edital: true, disciplinas: [] }).encontrou, false);
});

import { htmlParaTexto, impressaoDigital } from "../src/lib/textoPagina.js";

test("htmlParaTexto mantém textos e links e remove scripts", async () => {
  const html = `<html><head><title>x</title><script>var a=1</script></head><body>
    <h1>Inscrições Abertas</h1><ul><li><a href="/concursos/PC_PE_26">PC PE 26</a> 1315 vagas &amp; até R$&nbsp;13.560</li>
    <li><a href='javascript:void(0)'>menu</a></li></ul><style>.a{}</style></body></html>`;
  const t = htmlParaTexto(html, "https://www.cebraspe.org.br/concursos/");
  assert.match(t, /# Inscrições Abertas/);
  assert.match(t, /PC PE 26 \[https:\/\/www\.cebraspe\.org\.br\/concursos\/PC_PE_26\]/);
  assert.match(t, /1315 vagas & até R\$ 13\.560/);
  assert.doesNotMatch(t, /var a=1|\.a\{\}|javascript/);
  assert.equal(await impressaoDigital("a  b\n c"), await impressaoDigital("a b c"));
  assert.notEqual(await impressaoDigital("a"), await impressaoDigital("b"));
});
