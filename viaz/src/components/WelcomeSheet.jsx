import { useEffect, useState } from 'react';
import { canPromptInstall, onInstallChange, promptInstall, isStandalone, platform, iphoneNotSafari } from '../services/install.js';
import { isNative, openExternal } from '../lib/native.js';
import { getConfig } from '../config.js';

/** Como liberar a localização, conforme o celular. */
export function LocationHelp({ onOpenSettings }) {
  const p = platform();
  if (isNative()) {
    return (
      <div className="loc-help">
        <ol>
          <li>Toque em <b>Abrir configurações</b> → <b>Permissões</b> → <b>Localização</b> → <b>Permitir durante o uso do app</b> e ligue <b>Usar local exato</b>.</li>
          <li>Volte ao VIAZ e toque de novo em <b>Permitir localização</b>.</li>
        </ol>
        {onOpenSettings ? <button className="btn ghost small" onClick={onOpenSettings}>Abrir configurações</button> : null}
      </div>
    );
  }
  return (
    <div className="loc-help">
      {p === 'iphone' ? (
        <ol>
          <li>Abra os <b>Ajustes</b> do iPhone → <b>Privacidade e Segurança</b> → <b>Serviços de Localização</b> (ligado).</li>
          <li>Desça até <b>Sites do Safari</b> (ou <b>VIAZ</b>, se instalou) → <b>Ao Usar o App</b> e ligue <b>Localização Exata</b>.</li>
          <li>Volte ao VIAZ e toque de novo em <b>Permitir localização</b>.</li>
        </ol>
      ) : (
        <ol>
          <li>Confira se a <b>localização do celular</b> está ligada (puxe a barra de cima).</li>
          <li>No Chrome, toque no <b>cadeado</b> (ou ⓘ) ao lado do endereço → <b>Permissões</b> → <b>Localização</b> → <b>Permitir</b>.</li>
          <li>Se instalou o app: segure o ícone do VIAZ → <b>Informações do app</b> → <b>Permissões</b> → <b>Localização</b>.</li>
        </ol>
      )}
    </div>
  );
}

/** Boas-vindas da fase de testes: localização, instalar na tela inicial e como testar. */
export default function WelcomeSheet({ onClose, geo, onFeedback }) {
  const [, force] = useState(0);
  useEffect(() => onInstallChange(() => force((n) => n + 1)), []);
  const p = platform();
  const app = isNative();
  const installed = isStandalone();
  const locOk = !!geo?.pos;
  return (
    <div className="sheet-modal welcome-wrap">
      <div className="modal-card tall welcome" onClick={(e) => e.stopPropagation()}>
        <div className="welcome-head">
          <img src="/logo-mark.png" width="60" height="60" alt="" className="logo-mark" />
          <div>
            <h3>Bem-vindo ao teste do VIAZ</h3>
            <p className="muted small">Obrigado por ajudar! Leva 1 minuto para deixar tudo pronto.</p>
          </div>
        </div>

        <div className={'wstep' + (locOk ? ' done' : '')}>
          <span className="wnum">{locOk ? '✓' : '1'}</span>
          <div>
            <b>Permita a localização</b>
            <p>{app ? 'É o GPS do app. Durante a navegação ele continua com a tela bloqueada (aparece “VIAZ navegando” nas notificações; permita as notificações também).' : 'É o GPS do app. Ele só usa enquanto o VIAZ está aberto.'}</p>
            {locOk ? <p className="ok">Localização ligada.</p> : (
              <button className="btn primary small" onClick={() => geo?.start()}>Permitir localização</button>
            )}
            {geo?.denied ? <><p className="warn-t">O celular bloqueou a localização. Para liberar:</p><LocationHelp onOpenSettings={geo.openSettings} /></> : null}
          </div>
        </div>

        <div className={'wstep' + (installed ? ' done' : '')}>
          <span className="wnum">{installed ? '✓' : '2'}</span>
          <div>
            <b>{app ? 'App instalado' : 'Coloque o VIAZ na tela inicial'}</b>
            {app ? null : <p>Fica com ícone, abre em tela cheia e funciona melhor na estrada.</p>}
            {p === 'android' && !app ? (
              <p className="apk-tip">📲 <b>Melhor ainda:</b> instale o <b>app Android</b>, que continua guiando com a tela bloqueada.{' '}
                <button className="btn primary small" onClick={() => openExternal(getConfig().apkUrl)}>Baixar o app Android</button></p>
            ) : null}
            {installed ? <p className="ok">{app ? 'Você está usando o app Android.' : 'Já está instalado.'}</p>
              : canPromptInstall() ? <button className="btn primary small" onClick={() => promptInstall()}>Instalar o VIAZ</button>
              : p === 'iphone' ? (
                iphoneNotSafari()
                  ? <p>No iPhone, abra este link no <b>Safari</b> para instalar.</p>
                  : <p>No Safari, toque em <b>Compartilhar</b> (o quadrado com a seta ↑) → <b>Adicionar à Tela de Início</b> → <b>Adicionar</b>.
                    {' '}Se o link abriu dentro do WhatsApp, abra antes no Safari (ícone da bússola).</p>
              ) : p === 'android'
                ? <p>No Chrome, toque no menu <b>⋮</b> → <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).
                  {' '}Se o link abriu dentro do WhatsApp, toque antes em <b>⋮</b> → <b>Abrir no Chrome</b>.</p>
                : <p>Abra este link no navegador do celular para instalar.</p>}
          </div>
        </div>

        <div className="wstep">
          <span className="wnum">3</span>
          <div>
            <b>Teste sem sair de casa</b>
            <p>Escolha um destino e toque em <b>Simular</b>: o app “dirige” sozinho e você ouve a voz, os radares e os alertas. Dá para acelerar (4×, 15×).</p>
          </div>
        </div>

        <div className="wstep">
          <span className="wnum">4</span>
          <div>
            <b>Na estrada</b>
            <p>Celular <b>preso no suporte</b> e no carregador.{' '}
              {app ? 'Pode bloquear a tela: a voz e os alertas continuam.' : 'Deixe o VIAZ aberto na tela (com a tela apagada o navegador pode pausar o GPS).'}
              {' '}Repare se o radar foi avisado na hora certa e se o tempo de chegada bateu.</p>
          </div>
        </div>

        <div className="wstep">
          <span className="wnum">5</span>
          <div>
            <b>Achou um problema ou teve uma ideia?</b>
            <p>Toque em <b>🧪 Contar um problema ou ideia</b> na tela inicial ou em Ajustes. A mensagem já vai com os dados técnicos.</p>
            {onFeedback ? <button className="btn ghost small" onClick={onFeedback}>Abrir agora</button> : null}
          </div>
        </div>

        <button className="btn primary full" onClick={onClose}>Começar</button>
      </div>
    </div>
  );
}
