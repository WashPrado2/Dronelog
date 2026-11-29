import { useState } from "react";
import { Flag } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { Modal } from "./ui.jsx";

const MOTIVOS = [
  { id: "gabarito", nome: "Gabarito errado" },
  { id: "desatualizada", nome: "Desatualizada (lei mudou)" },
  { id: "confusa", nome: "Enunciado confuso" },
  { id: "portugues", nome: "Erro de português" },
  { id: "outro", nome: "Outro problema" },
];

/** Botão "Reportar erro" com formulário. Os reportes ficam no aparelho e vão para a planilha, se configurada. */
export default function ReportarErro({ item }) {
  const { reportar, reportes, avisar } = useStore();
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("gabarito");
  const [comentario, setComentario] = useState("");
  const jaReportado = reportes.some((r) => r.questao === (item.fonte || item.id) && !r.resolvido);

  const enviar = (e) => {
    e.preventDefault();
    reportar(item, motivo, comentario.trim());
    setAberto(false);
    setComentario("");
    avisar("Obrigado! Seu reporte foi registrado para revisão.");
  };

  return (
    <>
      <button className="btn-reportar" onClick={() => setAberto(true)} disabled={jaReportado}>
        <Flag size={14} aria-hidden="true" /> {jaReportado ? "Erro reportado" : "Reportar erro"}
      </button>
      <Modal aberto={aberto} onFechar={() => setAberto(false)} titulo="Reportar erro na questão">
        <form className="form-reporte" onSubmit={enviar}>
          <fieldset>
            <legend className="campo-rotulo">O que está errado?</legend>
            <div className="motivos">
              {MOTIVOS.map((m) => (
                <label key={m.id} className={`motivo ${motivo === m.id ? "on" : ""}`}>
                  <input type="radio" name="motivo" value={m.id} checked={motivo === m.id} onChange={() => setMotivo(m.id)} />
                  {m.nome}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="campo-rotulo">
            Explique (opcional)
            <textarea id="reporte-comentario" className="campo area" rows={4} maxLength={800} value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Ex.: o prazo correto é 15 dias, conforme o art. 15 da Lei 8.112/1990." />
          </label>
          <button className="btn btn-pri btn-largo" type="submit">Enviar reporte</button>
        </form>
      </Modal>
    </>
  );
}
