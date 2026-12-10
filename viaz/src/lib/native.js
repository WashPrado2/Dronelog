// Ponte com o app Android (Capacitor). No navegador tudo isto fica desligado e o VIAZ usa as APIs da web.
// Os plugins são carregados só dentro do app, para não pesar a versão web.
import { Capacitor, registerPlugin } from '@capacitor/core';

export const isNative = () => {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
};

let bgGeo = null;
/** GPS que continua funcionando com a tela bloqueada (serviço com aviso na barra de notificações). */
export const BackgroundGeolocation = () => (bgGeo ??= registerPlugin('BackgroundGeolocation'));

/** Abre WhatsApp, telefone, mapas e sites fora do app. */
export async function openExternal(url) {
  if (isNative()) {
    try {
      const { AppLauncher } = await import('@capacitor/app-launcher');
      await AppLauncher.openUrl({ url });
      return;
    } catch (e) {
      console.warn('Não consegui abrir o link:', e?.message || e);
    }
  }
  window.open(url, '_blank');
}

/** Dentro do app, links de telefone, SMS e sites externos abrem no aplicativo certo do celular. */
export function installNativeLinks() {
  if (!isNative() || typeof document === 'undefined') return;
  document.addEventListener('click', (e) => {
    const a = e.target?.closest?.('a[href]');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    const external = /^(tel|sms|mailto|geo|whatsapp):/i.test(href) || (/^https?:/i.test(href) && !href.startsWith(location.origin));
    if (!external) return;
    e.preventDefault();
    openExternal(href);
  }, true);
}

/** Pede para mostrar notificações (Android 13+): é onde aparece "VIAZ navegando" com a tela bloqueada. */
let notifAsked = false;
export async function askNotificationPermission() {
  if (!isNative() || notifAsked) return;
  notifAsked = true;
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const st = await LocalNotifications.checkPermissions();
    if (st.display !== 'granted') await LocalNotifications.requestPermissions();
  } catch { /* sem notificação: o GPS continua, só não aparece o aviso */ }
}

/**
 * Botão "voltar" do Android: quem decide é o app (fecha a janela aberta); se não houver nada para fechar,
 * o VIAZ vai para segundo plano em vez de fechar, para não interromper a navegação.
 */
export async function onBackButton(handler) {
  if (!isNative()) return () => {};
  try {
    const { App } = await import('@capacitor/app');
    const sub = await App.addListener('backButton', () => { if (!handler()) App.minimizeApp().catch(() => {}); });
    return () => sub.remove();
  } catch { return () => {}; }
}

/** Mantém a tela acesa no app (no navegador é o Wake Lock). */
export async function keepAwake(on) {
  try {
    const { KeepAwake } = await import('@capacitor-community/keep-awake');
    if (on) await KeepAwake.keepAwake(); else await KeepAwake.allowSleep();
  } catch { /* nada */ }
}
