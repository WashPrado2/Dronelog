// Links externos: vídeos no YouTube, leituras e materiais.
import { LEIS } from "../data/disciplinas.js";

export const CANAIS = [
  { id: "", nome: "Todos os canais" },
  { id: "Estratégia Concursos", nome: "Estratégia" },
  { id: "Gran Cursos Online", nome: "Gran" },
  { id: "AlfaCon", nome: "AlfaCon" },
  { id: "Qconcursos", nome: "Qconcursos" },
  { id: "Direção Concursos", nome: "Direção" },
];

const FILTRO_PLAYLIST = "&sp=EgIQAw%253D%253D";

export function youtubeBusca(q, playlist = false) {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}${playlist ? FILTRO_PLAYLIST : ""}`;
}

export function youtubeVideo(id) {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
}

export function youtubeEmbed(id) {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`;
}

export function googleBusca(q) {
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

function nomeCurto(topico) {
  // remove parênteses como "(arts. 1º a 4º)" para a busca ficar mais limpa
  return topico.nome.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}

/** Texto usado na busca automática de vídeos (API do YouTube). */
export function consultaVideoPrincipal({ disciplina, topico, canal }) {
  return [canal, nomeCurto(topico), disciplina.nome, "aula concurso"].filter(Boolean).join(" ");
}

export function linksVideos({ disciplina, topico, banca, concurso, canal }) {
  const tn = nomeCurto(topico);
  const pre = canal ? `${canal} ` : "";
  const lista = [
    { titulo: "Aulas sobre o tópico", desc: "Vídeo-aulas completas", url: youtubeBusca(`${pre}${tn} ${disciplina.nome} aula concurso`) },
    { titulo: `Questões comentadas — ${banca.nome}`, desc: "Resolução no estilo da banca", url: youtubeBusca(`${pre}questões comentadas ${banca.nome} ${tn}`) },
    { titulo: "Cursos completos (playlists)", desc: `${disciplina.nome} do zero`, url: youtubeBusca(`${pre}${disciplina.nome} ${tn} curso completo`, true) },
    { titulo: "Revisão rápida", desc: "Resumos e mapas em vídeo", url: youtubeBusca(`${pre}${tn} revisão rápida concurso`) },
  ];
  if (concurso?.orgao) {
    lista.push({ titulo: `Focado no ${concurso.orgao}`, desc: concurso.cargo || "", url: youtubeBusca(`${pre}${tn} concurso ${concurso.orgao}`) });
  }
  return lista;
}

export function linksLeitura({ disciplina, topico, banca }) {
  const tn = nomeCurto(topico);
  const oficiais = (topico.leis || []).map((id) => ({ ...LEIS[id], oficial: true })).filter((l) => l.url);
  return {
    oficiais,
    artigos: topico.artigos || null,
    extras: [
      { titulo: "Resumos e apostilas em PDF", desc: "Busca por arquivos PDF gratuitos", url: googleBusca(`"${tn}" ${disciplina.nome} resumo concurso filetype:pdf`) },
      { titulo: "Mapas mentais", desc: "Para revisão visual", url: googleBusca(`mapa mental ${tn} ${disciplina.nome} concurso`) },
      { titulo: `Questões da ${banca.nome} com gabarito`, desc: "Treine no estilo da banca", url: googleBusca(`questões ${banca.nome} ${tn} ${disciplina.nome} gabarito comentado`) },
    ],
  };
}

export function linksConcurso(concurso, banca) {
  const nome = `${concurso.orgao} ${concurso.cargo}`.trim();
  const lista = [
    { titulo: "Edital mais recente", desc: "Notícias e edital", url: googleBusca(`edital concurso ${nome}`) },
    { titulo: "Provas anteriores", desc: "PDFs de provas e gabaritos", url: googleBusca(`prova ${nome} ${banca.nome} pdf gabarito`) },
    { titulo: "Aulas focadas no concurso", desc: "YouTube", url: youtubeBusca(`concurso ${nome} aula`) },
  ];
  if (banca.site) lista.push({ titulo: `Site da ${banca.nome}`, desc: "Inscrições e publicações oficiais", url: banca.site });
  return lista;
}
