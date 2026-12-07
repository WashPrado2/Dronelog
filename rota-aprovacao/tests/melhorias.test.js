import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { calcularAlertas, notificacaoDoDia } from "../src/lib/alertas.js";
import { montarSemanal, rndSemeado } from "../src/lib/semanal.js";
import { cifrar, decifrar, derivar, novoCodigo, codigoValido } from "../src/lib/sync.js";
import { montarDisciplinaDoEdital, registrarDisciplinas, getDisciplina, getTopico } from "../src/data/disciplinas.js";
import { montarPedido } from "../src/lib/promptIA.js";
import { BANCO } from "../src/data/questoes/index.js";
import { MAPA_CONCURSOS } from "../src/data/concursos.js";
import { paraDestino, normalizarEdital, bancaDaOrganizadora, normalizarLista, MAPA_FONTES } from "../src/lib/abertos.js";
import { assinaturaValida } from "../api/_conta-pagamento.js";
import { montarConversa } from "../api/_ia-tutor.js";

const req = (n, e, q, c = []) => ({ n, e, q, c, r: "", v: null, s: null });
const concurso = (id, extra = {}) => ({ id, orgao: id.toUpperCase(), nome: `${id} 26`, situacao: "inscricoes_abertas", inscricoesAte: "", link: `https://x/${id}`, primeiroVisto: "2026-12-07", requisitos: null, ...extra });

test("alertas: edital novo para a formação, prazo de salvo e prova chegando", () => {
  const hoje = "2026-12-07";
  const concursos = [
    concurso("emater", { requisitos: { cargos: [req("Extensionista - Agronomia", "superior", false, ["agronomia"])] } }),
    concurso("pc", { requisitos: { cargos: [req("Agente", "superior", true)] } }),
    concurso("tj", { requisitos: { cargos: [req("Juiz", "superior", false, ["direito"])] } }),
    concurso("salvo", { inscricoesAte: "2026-12-09" }),
    concurso("velho", { primeiroVisto: "2026-11-01", requisitos: { cargos: [req("Agente", "superior", true)] } }),
  ];
  const a = calcularAlertas({ concursos, perfil: { cursos: ["agronomia"] }, salvos: ["salvo"], novos: new Set(["emater", "pc", "tj", "salvo"]), destinos: [{ id: "d1", orgao: "INSS", dataProva: "2026-12-10" }], hoje });
  const tipos = a.map((x) => x.tipo);
  assert.deepEqual(tipos, ["prova", "prazo", "novo", "novo"]);
  assert.match(a[1].titulo, /terminam em 2 dias/);
  assert.match(a[2].titulo, /pede Agronomia: EMATER/);
  assert.ok(!a.some((x) => x.id === "novo:tj"), "Direito não aparece para agrônomo");
  // no servidor: novos = vistos desde ontem
  const s = calcularAlertas({ concursos, perfil: { cursos: ["agronomia"] }, salvos: [], novosDesde: "2026-12-06", hoje });
  assert.ok(s.some((x) => x.id === "novo:emater") && !s.some((x) => x.id === "novo:velho"));
  const msg = notificacaoDoDia(s);
  assert.match(msg.titulo, /Agronomia/);
  assert.equal(notificacaoDoDia([]), null);
});

test("simulado da semana é igual para a mesma semana e concurso", () => {
  const concurso = { ...MAPA_CONCURSOS["inss-tecnico"], nome: "INSS", banca: "cebraspe" };
  const banco = BANCO;
  const a = montarSemanal({ concurso, banco, hoje: "2026-12-07" });
  const b = montarSemanal({ concurso, banco, hoje: "2026-12-10" });
  const c = montarSemanal({ concurso, banco, hoje: "2026-12-14" });
  assert.equal(a.itens.length, 20);
  assert.deepEqual(a.itens.map((i) => i.uid), b.itens.map((i) => i.uid));
  assert.deepEqual(a.itens.map((i) => i.gabarito), b.itens.map((i) => i.gabarito));
  assert.notDeepEqual(a.itens.map((i) => i.uid), c.itens.map((i) => i.uid));
  assert.equal(a.semanal.semana, "2026-12-07");
  const r1 = rndSemeado("x"), r2 = rndSemeado("x");
  assert.equal(r1(), r2());
});

test("sincronização: código, derivação e criptografia de ida e volta", async () => {
  const codigo = novoCodigo();
  assert.ok(codigoValido(codigo));
  assert.ok(!codigoValido("curto"));
  const { id, token, chave } = await derivar(codigo);
  assert.match(id, /^[a-f0-9]{32}$/);
  assert.match(token, /^[a-f0-9]{64}$/);
  const dados = { ra_meus: [{ id: "inss-tecnico" }], ra_progresso: { "portugues.crase": { aula: true } }, texto: "ç ã é ✓" };
  const pacote = await cifrar(chave, dados);
  assert.ok(!pacote.dados.includes("inss"));
  assert.deepEqual(await decifrar(chave, pacote), dados);
  const outro = await derivar(novoCodigo());
  await assert.rejects(() => decifrar(outro.chave, pacote));
  assert.equal((await derivar(codigo)).id, id, "mesmo código, mesma conta");
});

test("matéria criada pelo edital entra no app e na geração de questões", () => {
  const d = montarDisciplinaDoEdital({ nome: "Defesa Sanitária Vegetal", topicos: ["Pragas quarentenárias", "Trânsito de vegetais", "Pragas quarentenárias"] });
  assert.equal(d.id, "x_defesa_sanitaria_vegetal");
  assert.equal(d.topicos.length, 2);
  registrarDisciplinas([d]);
  assert.equal(getDisciplina(d.id).personalizada, true);
  assert.equal(getTopico(d.id, "pragas_quarentenarias").nome, "Pragas quarentenárias");
  const p = montarPedido({ banca: "cebraspe", disciplina: "x_outra", quantidade: 3, disciplinaPersonalizada: { id: "x_outra", nome: "Fiscalização de Insumos", topicos: [{ id: "sementes", nome: "Sementes e mudas" }] } });
  assert.equal(p.disciplina.nome, "Fiscalização de Insumos");
  assert.throws(() => montarPedido({ banca: "cebraspe", disciplina: "inexistente", disciplinaPersonalizada: { id: "nao_x", nome: "X", topicos: [] } }));
  const e = normalizarEdital({ encontrou_edital: true, disciplinas: [], materias_novas: [{ nome: "Defesa Sanitária", questoes: 20, assuntos: ["Pragas"] }] });
  assert.equal(e.encontrou, true);
  assert.deepEqual(e.novas, [{ nome: "Defesa Sanitária", q: 20, assuntos: ["Pragas"] }]);
});

test("matérias específicas e áreas novas", () => {
  for (const id of ["agronomia", "ed_fisica", "sus", "educacao"]) assert.ok(BANCO.filter((q) => q.d === id).length >= 6, id);
  const agro = paraDestino({ orgao: "EMATER GO", nome: "EMATER GO 26", cargos: ["Extensionista"], banca: "outra_me", escolaridade: "", link: "https://x", situacao: "inscricoes_abertas" });
  assert.equal(agro.area, "Agrária");
  assert.ok(agro.disciplinas.some((d) => d.id === "agronomia"));
  const edu = paraDestino({ orgao: "SEDUC AL", nome: "SEDUC AL 26", cargos: ["Professor"], banca: "cebraspe", escolaridade: "", link: "https://x", situacao: "em_andamento" });
  assert.equal(edu.area, "Educação");
  assert.ok(edu.disciplinas.some((d) => d.id === "educacao"));
  assert.equal(paraDestino({ orgao: "SESAU AL", nome: "SESAU AL 26", cargos: [], banca: "cebraspe", escolaridade: "", link: "https://x", situacao: "em_andamento" }).area, "Saúde");
});

test("banca organizadora citada na página", () => {
  assert.equal(bancaDaOrganizadora("Fundação Getulio Vargas", "outra_me"), "fgv");
  assert.equal(bancaDaOrganizadora("Instituto Consulplan", "outra_me"), "outra_me");
  const [c] = normalizarLista({ concursos: [{ orgao: "Prefeitura de Itajubá", nome: "Concurso 1/2026", cargos: [], situacao: "inscricoes_abertas", inscricoes_ate: "", vagas: null, salario_maximo: null, escolaridade: "", uf: "MG", link: "https://data.queridodiario.org.br/3132404/2026-12-04/x.pdf", tipo: "concurso", organizadora: "Instituto Selecionar" }] }, MAPA_FONTES.diarios, "2026-12-07");
  assert.equal(c.bancaNome, "Instituto Selecionar");
  assert.equal(c.banca, "outra_me");
});

test("assinatura dos avisos do Mercado Pago", () => {
  const segredo = "s3gr3d0", ts = "1765100000", dataId = "2c938084";
  const v1 = createHmac("sha256", segredo).update(`id:${dataId};request-id:abc;ts:${ts};`).digest("hex");
  assert.equal(assinaturaValida({ assinatura: `ts=${ts},v1=${v1}`, requestId: "abc", dataId, segredo }), true);
  assert.equal(assinaturaValida({ assinatura: `ts=${ts},v1=${"0".repeat(64)}`, requestId: "abc", dataId, segredo }), false);
  assert.equal(assinaturaValida({ assinatura: "", requestId: "abc", dataId, segredo }), false);
  assert.equal(assinaturaValida({ assinatura: "", dataId, segredo: "" }), true, "sem segredo configurado, confere só na API");
});

test("tutor monta a conversa com o contexto da questão", () => {
  const c = montarConversa({
    item: { tipo: "me", d: "portugues", t: "crase", enunciado: "Assinale:", alternativas: ["a", "b"], correta: 1, explicacao: "Porque sim.", resposta: 0 },
    mensagens: [{ role: "assistant", content: "oi" }, { role: "user", content: "Por que é B?" }],
  });
  assert.equal(c.mensagens.length, 1);
  assert.match(c.mensagens[0].content, /Gabarito: B/);
  assert.match(c.mensagens[0].content, /Resposta do aluno: A/);
  assert.match(c.mensagens[0].content, /Dúvida do aluno: Por que é B\?/);
  assert.throws(() => montarConversa({ item: {}, mensagens: [] }));
});
