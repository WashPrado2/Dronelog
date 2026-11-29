import { test } from "node:test";
import assert from "node:assert/strict";
import { CONCURSOS } from "../src/data/concursos.js";
import { somarDias, segundaDaSemana, dataDoDia, diferencaDias } from "../src/lib/datas.js";
import { agendarErro, registrarAcerto, aplicarResultado, agendarTopico, pendentes, chaveQuestao, agenda } from "../src/lib/revisao.js";
import { registrar, sequencia, metaDoDia, recorde, ultimosDias } from "../src/lib/atividade.js";
import { gerarICS } from "../src/lib/ics.js";
import { gerarSemana, previsao, CONFIG_PADRAO, blocosPorDia } from "../src/lib/cronograma.js";
import { validarRegistro } from "../src/lib/registro.js";
import { montarPedidoRedacao, normalizarCorrecao, contarTexto } from "../src/lib/redacao.js";
import { idDoYoutube, videosCurados, VIDEOS_CURADOS } from "../src/data/videos.js";
import { getTopico } from "../src/data/disciplinas.js";

const inss = () => ({ ...CONCURSOS.find((c) => c.id === "inss-tecnico"), nome: "INSS" });

test("datas: soma, segunda-feira e dia da semana", () => {
  assert.equal(somarDias("2026-11-29", 1), "2026-11-30");
  assert.equal(somarDias("2026-02-28", 1), "2026-03-01");
  assert.equal(segundaDaSemana("2026-11-29"), "2026-11-23"); // domingo -> segunda anterior
  assert.equal(segundaDaSemana("2026-11-30"), "2026-11-30");
  assert.equal(dataDoDia("2026-11-30", 0), "2026-12-06");
  assert.equal(diferencaDias("2026-11-29", "2026-12-29"), 30);
});

test("revisão espaçada: erro volta em 1 dia, depois 7, 30 e sai", () => {
  let e = agendarErro({}, { id: "q1", d: "rlm", t: "contagem" }, "2026-11-29");
  const k = chaveQuestao("q1");
  assert.equal(e[k].proxima, "2026-11-30");
  assert.equal(pendentes(e, "2026-11-29").length, 0);
  assert.equal(pendentes(e, "2026-11-30").length, 1);
  e = registrarAcerto(e, k, "2026-11-29"); // ainda não venceu: nada muda
  assert.equal(e[k].n, 0);
  e = registrarAcerto(e, k, "2026-11-30");
  assert.equal(e[k].proxima, "2026-12-07");
  e = registrarAcerto(e, k, "2026-12-07");
  assert.equal(e[k].proxima, "2027-01-06");
  e = registrarAcerto(e, k, "2027-01-06");
  assert.equal(e[k], undefined);
  // errar no meio da escada recomeça
  let f = agendarErro({}, { id: "q2", d: "rlm", t: "contagem" }, "2026-11-01");
  f = registrarAcerto(f, chaveQuestao("q2"), "2026-11-02");
  f = agendarErro(f, { id: "q2", d: "rlm", t: "contagem" }, "2026-11-09");
  assert.equal(f[chaveQuestao("q2")].n, 0);
  assert.equal(f[chaveQuestao("q2")].erros, 2);
});

test("revisão espaçada: resultado de prova e assuntos", () => {
  const r = { itens: [{ fonte: "a", d: "rlm", t: "x", resultado: false }, { fonte: "b", d: "rlm", t: "x", resultado: null }, { fonte: "c", d: "rlm", t: "x", resultado: true }] };
  const e = aplicarResultado({}, r, "2026-11-29");
  assert.deepEqual(Object.keys(e).sort(), ["q:a", "q:b"]);
  const t = agendarTopico({}, "rlm", "x", "2026-11-29");
  assert.equal(t["t:rlm.x"].proxima, "2026-11-30");
  assert.equal(agendarTopico(t, "rlm", "x", "2026-12-10"), t, "não reagenda assunto já na fila");
  assert.equal(agenda(e, "2026-11-30", 3)[0].total, 2);
});

test("atividade: sequência, recorde e meta", () => {
  let a = {};
  a = registrar(a, "questoes", 10, "2026-11-27");
  a = registrar(a, "etapas", 1, "2026-11-28");
  assert.deepEqual(sequencia(a, "2026-11-29"), { dias: 2, hojeFeito: false });
  a = registrar(a, "questoes", 25, "2026-11-29");
  assert.deepEqual(sequencia(a, "2026-11-29"), { dias: 3, hojeFeito: true });
  assert.equal(sequencia(a, "2026-12-01").dias, 0);
  assert.equal(recorde(a), 3);
  const m = metaDoDia(a, 20, "2026-11-29");
  assert.equal(m.cumprida, true);
  assert.equal(ultimosDias(a, 7, "2026-11-29").length, 7);
  assert.equal(registrar(a, "inexistente", 1, "2026-11-29"), a);
});

test("lembrete .ics recorrente", () => {
  const ics = gerarICS({ titulo: "Hora de estudar", descricao: "Abra o app, revise", hora: "19:30", dias: ["MO", "WE"], inicioISO: "2026-11-30", duracaoMin: 50, agora: new Date("2026-11-29T12:00:00Z") });
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /DTSTART:20261130T193000/);
  assert.match(ics, /DTEND:20261130T202000/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO,WE/);
  assert.match(ics, /DESCRIPTION:Abra o app\\, revise/);
  assert.ok(ics.split("\r\n").every((l) => l.length <= 75));
  assert.throws(() => gerarICS({ titulo: "x", dias: [], inicioISO: "2026-11-30" }));
});

test("cronograma: respeita as horas, intercala matérias e inclui revisão e simulado", () => {
  const c = inss();
  const s = gerarSemana({ concurso: c, progresso: {}, stats: { porTopico: {}, porDisciplina: {} }, revisoesPendentes: 3, config: CONFIG_PADRAO, segunda: "2026-11-30" });
  const cap = blocosPorDia(CONFIG_PADRAO);
  const totalCap = Object.values(cap).reduce((x, y) => x + y, 0);
  assert.equal(s.blocos.length, totalCap);
  assert.equal(s.resumo.simulado, 1);
  assert.ok(s.resumo.revisao >= 1);
  for (const [dia, n] of Object.entries(cap)) assert.equal(s.blocos.filter((b) => String(b.dia) === dia).length, n);
  const estudo = s.blocos.filter((b) => b.tipo === "estudo");
  assert.ok(estudo.every((b) => getTopico(b.d, b.t)), "blocos apontam para assuntos válidos");
  assert.ok((s.resumo.porDisciplina.previdenciario || 0) >= (s.resumo.porDisciplina.rlm || 0), "matéria de maior peso recebe mais blocos");
  for (let i = 1; i < estudo.length; i++) {
    if (estudo[i].data === estudo[i - 1].data && estudo[i].d === estudo[i - 1].d) {
      const outras = new Set(estudo.filter((b) => b.data === estudo[i].data).map((b) => b.d));
      assert.equal(outras.size, 1, "repete matéria só se não houver outra");
    }
  }
  assert.equal(new Set(s.blocos.map((b) => b.id)).size, s.blocos.length);
  const vazio = gerarSemana({ concurso: c, progresso: {}, stats: {}, config: { ...CONFIG_PADRAO, horas: {} }, segunda: "2026-11-30" });
  assert.equal(vazio.blocos.length, 0);
  const p = previsao({ concurso: c, progresso: {}, config: CONFIG_PADRAO, diasAteProva: 70 });
  assert.ok(p.restantes > 0 && p.porSemana > 0 && p.semanas > 0);
  assert.equal(p.semanasAteProva, 10);
});

test("registro: valida e limpa campos", () => {
  assert.throws(() => validarRegistro({ tipo: "x" }));
  assert.throws(() => validarRegistro({ tipo: "lista_espera", dados: { email: "invalido", consentimento: true } }));
  assert.throws(() => validarRegistro({ tipo: "lista_espera", dados: { email: "a@b.com" } }));
  const r = validarRegistro({ tipo: "lista_espera", dados: { email: " a@b.com ", consentimento: true, nome: "Ana", extra: "x" } });
  assert.deepEqual(r.dados, { nome: "Ana", email: "a@b.com", consentimento: true });
  const n = validarRegistro({ tipo: "nps", dados: { nota: 14, comentario: "ok" } });
  assert.equal(n.dados.nota, 10);
  assert.throws(() => validarRegistro({ tipo: "nps", dados: {} }));
});

test("redação: pedido, contagem e normalização", () => {
  const texto = Array(130).fill("palavra").join(" ");
  assert.throws(() => montarPedidoRedacao({ banca: "cesgranrio", tema: "T", texto: "curto" }));
  const p = montarPedidoRedacao({ banca: "cebraspe", tema: "Tema X", texto, concurso: "PF" });
  assert.equal(p.criterios.length, 3);
  assert.match(p.usuario, /Desenvolvimento do tema: 0 a 60/);
  const c = normalizarCorrecao({ criterios: [{ nome: "Apresentação e estrutura textual", nota: 99, comentario: "a" }, { nome: "Desenvolvimento do tema", nota: 30, comentario: "b" }], correcoes: [{ trecho: "x", sugestao: "y", motivo: "z" }, { trecho: "", sugestao: "", motivo: "" }] }, p);
  assert.equal(c.criterios[0].nota, 20);
  assert.equal(c.criterios[2].nota, 0);
  assert.equal(c.nota, 50);
  assert.equal(c.correcoes.length, 1);
  assert.equal(contarTexto("um dois\n\ntrês").paragrafos, 2);
});

test("vídeos curados: ids válidos e assuntos existentes", () => {
  for (const [k, lista] of Object.entries(VIDEOS_CURADOS)) {
    const [d, t] = k.split(".");
    assert.ok(getTopico(d, t), k);
    for (const v of lista) assert.match(v.id, /^[\w-]{11}$/, `${k}: ${v.id}`);
  }
  assert.equal(idDoYoutube("https://www.youtube.com/watch?v=CmIwRP0EL8k"), "CmIwRP0EL8k");
  assert.equal(idDoYoutube("https://youtu.be/x7upR1wDSSo?t=10"), "x7upR1wDSSo");
  assert.equal(idDoYoutube("nada"), null);
  const extras = { "portugues.crase": [{ id: "AAAAAAAAAAA", titulo: "Meu", canal: "" }, { id: "CmIwRP0EL8k", titulo: "dup", canal: "" }] };
  const l = videosCurados("portugues", "crase", extras);
  assert.equal(l[0].id, "AAAAAAAAAAA");
  assert.equal(l.filter((v) => v.id === "CmIwRP0EL8k").length, 1);
});
