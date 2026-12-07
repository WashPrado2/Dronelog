import { MARCA, AVISO_AFILIACAO } from "../marca.js";
import { Link, Voltar } from "../componentes/ui.jsx";

const ATUALIZADO = "07/12/2026";
const falta = (v, rotulo) => v || `[${rotulo}: definir em src/marca.js]`;

function Privacidade() {
  const contato = falta(MARCA.contato, "e-mail de contato");
  return (
    <>
      <p className="texto-3 pequeno">Atualizada em {ATUALIZADO}.</p>
      <h2>1. Quem é o responsável</h2>
      <p>O controlador dos dados é {falta(MARCA.responsavel, "nome ou razão social")} ({falta(MARCA.documento, "CPF/CNPJ")}). Pedidos sobre seus dados pessoais: {contato}.</p>
      <h2>2. O que fica só no seu aparelho</h2>
      <p>Concursos escolhidos, progresso, provas, cronograma, revisões, redações, formação e concursos salvos ficam guardados no seu aparelho (armazenamento local do navegador). Eles só saem dele nas situações abaixo.</p>
      <h2>3. O que pode ser enviado ao servidor, e para quê</h2>
      <ul>
        <li><b>Sincronização (opcional):</b> seus dados de estudo vão criptografados no próprio aparelho com uma chave derivada do seu código de sincronização. O servidor guarda só o pacote cifrado e não consegue lê-lo.</li>
        <li><b>Recursos com IA:</b> o texto da redação, da dúvida ou da questão e o endereço do edital são enviados à Anthropic (fornecedora do modelo Claude), que processa o pedido e devolve a resposta. Não envie dados pessoais nesses textos.</li>
        <li><b>Notificações (opcional):</b> o endereço técnico de entrega do seu aparelho, os dias escolhidos, sua formação e os concursos salvos, para enviar lembretes e avisos de editais.</li>
        <li><b>Lista de espera (opcional):</b> nome, e-mail, concurso e plano de interesse, com o seu consentimento, para avisar do lançamento do Premium.</li>
        <li><b>Estatísticas anônimas (só com permissão):</b> dias de uso, quantidade de questões e concurso escolhido, com um identificador aleatório sem nome nem e-mail. Pode ser desligado em Ajustes.</li>
        <li><b>Erros reportados e opiniões (NPS):</b> o texto da questão, o motivo e o comentário que você escrever.</li>
        <li><b>Ranking (opcional):</b> o apelido que você escolher e a nota do simulado da semana.</li>
        <li><b>Assinatura Premium:</b> o pagamento é feito no Mercado Pago, que trata os dados do pagamento conforme a política dele. O app guarda só a situação da assinatura ligada ao identificador da sua conta.</li>
      </ul>
      <h2>4. Bases legais (LGPD, art. 7º)</h2>
      <p>Consentimento (lista de espera, estatísticas, notificações, ranking), execução de contrato (assinatura e recursos que você pede) e legítimo interesse para segurança e melhoria do serviço, sempre nos limites da Lei nº 13.709/2018.</p>
      <h2>5. Compartilhamento</h2>
      <p>Os dados são tratados por fornecedores necessários ao funcionamento: Vercel (hospedagem), Upstash (armazenamento), Anthropic (IA), Google (planilha de cadastros e vídeos do YouTube) e Mercado Pago (pagamentos). Não vendemos dados pessoais.</p>
      <h2>6. Por quanto tempo</h2>
      <p>Enquanto a conta, a inscrição ou o cadastro estiverem ativos, ou até você pedir a exclusão. Registros de ranking somem após cerca de 70 dias.</p>
      <h2>7. Seus direitos (LGPD, art. 18)</h2>
      <p>Você pode pedir confirmação, acesso, correção, anonimização, portabilidade e exclusão dos seus dados, além de revogar consentimentos, pelo contato {contato}. Os dados do aparelho podem ser apagados a qualquer momento em Ajustes → Apagar todos os dados.</p>
      <h2>8. Crianças e adolescentes</h2>
      <p>O app é voltado a candidatos a concursos. Menores de 18 anos devem usá-lo com autorização dos responsáveis.</p>
      <h2>9. Mudanças</h2>
      <p>Esta política pode mudar; a data no topo indica a versão em vigor.</p>
    </>
  );
}

function Termos() {
  return (
    <>
      <p className="texto-3 pequeno">Atualizados em {ATUALIZADO}.</p>
      <h2>1. O serviço</h2>
      <p>{MARCA.completo} é um app de apoio aos estudos para concursos públicos: plano de estudos, questões, provas no formato das bancas, lista de editais e recursos com IA. {AVISO_AFILIACAO}</p>
      <h2>2. Conteúdo e informações</h2>
      <p>As questões foram escritas para o app no estilo das bancas e podem conter erros; as geradas por IA também. A lista de editais vem das páginas oficiais das bancas e é organizada por IA: confira sempre o edital oficial, prazos e requisitos antes de se inscrever. O app não garante aprovação.</p>
      <h2>3. Sua conta</h2>
      <p>O código de sincronização funciona como senha: guarde-o e não o compartilhe. Sem ele não é possível recuperar os dados de outro aparelho.</p>
      <h2>4. Plano Premium</h2>
      <p>A assinatura é cobrada pelo Mercado Pago, renova automaticamente pelo período escolhido e pode ser cancelada a qualquer momento na área de assinaturas do Mercado Pago, valendo até o fim do período pago. Você pode desistir em até 7 dias da contratação, com devolução do valor (Código de Defesa do Consumidor, art. 49). Os limites do plano grátis aparecem na tela de Planos e podem mudar com aviso prévio.</p>
      <h2>5. Uso adequado</h2>
      <p>Não use o app para fins ilegais, não tente burlar limites ou o ranking e não use apelidos ofensivos ou de outra pessoa. Apelidos inadequados podem ser removidos.</p>
      <h2>6. Responsabilidade</h2>
      <p>O app é oferecido como está. Nos limites da lei, não nos responsabilizamos por perdas decorrentes de informações desatualizadas de terceiros (bancas, órgãos, diários oficiais) ou de indisponibilidade temporária.</p>
      <h2>7. Lei e foro</h2>
      <p>Valem as leis brasileiras. Fica eleito o foro de {falta(MARCA.cidade, "cidade/UF")}, sem prejuízo do foro do domicílio do consumidor.</p>
      <h2>8. Contato</h2>
      <p>{falta(MARCA.contato, "e-mail de contato")}</p>
    </>
  );
}

export default function Legal({ tipo }) {
  const ehTermos = tipo === "termos";
  return (
    <div>
      <Voltar />
      <header className="cab">
        <p className="rotulo">{MARCA.completo}</p>
        <h1 className="titulo-1">{ehTermos ? "Termos de uso" : "Política de privacidade"}</h1>
      </header>
      <article className="legal">{ehTermos ? <Termos /> : <Privacidade />}</article>
      <p className="texto-3 pequeno espaco-topo">
        <Link para={ehTermos ? "/privacidade" : "/termos"} className="link">{ehTermos ? "Política de privacidade" : "Termos de uso"}</Link>
      </p>
    </div>
  );
}
