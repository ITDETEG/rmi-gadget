import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/*
 * Notifiche locali: su iPhone/Android tramite expo-notifications, nel browser tramite
 * la Notification API (funzionano mentre la web app è aperta, anche in un'altra scheda).
 */

let configurato = false;

function notificheWeb(): typeof window.Notification | null {
  return Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window ? window.Notification : null;
}

/** Mostra le notifiche anche con l'app aperta. Va chiamato una volta all'avvio. */
export function configuraNotifiche() {
  if (configurato || Platform.OS === 'web') return;
  configurato = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === 'android') {
      void Notifications.setNotificationChannelAsync('scorte', {
        name: 'Scorte e richieste',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
  } catch {
    // Le notifiche sono un "di più": se il modulo non è disponibile l'app funziona lo stesso.
  }
}

export async function richiediPermessoNotifiche(): Promise<boolean> {
  const web = notificheWeb();
  if (Platform.OS === 'web') {
    if (!web) return false;
    if (web.permission === 'granted') return true;
    try {
      return (await web.requestPermission()) === 'granted';
    } catch {
      return false;
    }
  }
  try {
    const attuale = await Notifications.getPermissionsAsync();
    if (attuale.granted) return true;
    const r = await Notifications.requestPermissionsAsync();
    return r.granted;
  } catch {
    return false;
  }
}

/** Invia una notifica di sistema. Su web solo se il permesso è già stato concesso. */
export async function notifica(titolo: string, testo: string) {
  const web = notificheWeb();
  if (Platform.OS === 'web') {
    if (web?.permission === 'granted') {
      try {
        new web(titolo, { body: testo, tag: titolo });
      } catch {
        // alcuni browser mobili non consentono notifiche fuori da un service worker
      }
    }
    return;
  }
  try {
    const ok = await richiediPermessoNotifiche();
    if (!ok) return;
    await Notifications.scheduleNotificationAsync({
      content: { title: titolo, body: testo },
      trigger: Platform.OS === 'android' ? { channelId: 'scorte' } : null,
    });
  } catch {
    // ignora
  }
}

export async function notificaScortaBassa(nome: string, giacenza: number, soglia: number) {
  await notifica(
    giacenza === 0 ? `${nome}: esaurito` : `${nome}: scorta in esaurimento`,
    giacenza === 0
      ? 'Non ci sono più pezzi in magazzino. Valuta un nuovo ordine.'
      : `Restano ${giacenza} pezzi (soglia minima ${soglia}).`,
  );
}
