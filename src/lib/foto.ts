import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export const MAX_FOTO = 8;
const LATO_MAX = 700; // px: abbastanza per il catalogo, leggero da salvare
const QUALITA = 0.65;
const SFONDO = '#FFFFFF';

export class FotoNonConsentita extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FotoNonConsentita';
  }
}

/** Riduce la foto intera (senza ritagli), la centra su un quadrato bianco e la restituisce come data URI JPEG. */
async function elabora(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const ctx = ImageManipulator.manipulate(asset.uri);
  if (asset.width && asset.height) {
    const scala = Math.min(1, LATO_MAX / Math.max(asset.width, asset.height));
    const w = Math.max(1, Math.round(asset.width * scala));
    const h = Math.max(1, Math.round(asset.height * scala));
    if (scala < 1) ctx.resize({ width: w, height: h });
    // Il bianco riempie anche le parti trasparenti dei PNG (il JPEG non supporta la trasparenza).
    const lato = Math.max(w, h);
    ctx.extent({
      backgroundColor: SFONDO,
      originX: -Math.floor((lato - w) / 2),
      originY: -Math.floor((lato - h) / 2),
      width: lato,
      height: lato,
    });
  }
  const img = await ctx.renderAsync();
  const salvata = await img.saveAsync({ format: SaveFormat.JPEG, compress: QUALITA, base64: true });
  if (!salvata.base64) throw new Error('Impossibile elaborare la foto.');
  return `data:image/jpeg;base64,${salvata.base64}`;
}

/**
 * Fa scegliere una o più foto (o ne fa scattare una) e le restituisce pronte da salvare.
 * `quante` è il numero massimo che si può ancora aggiungere. Restituisce [] se l'utente annulla.
 */
export async function scegliFoto(origine: 'galleria' | 'fotocamera', quante = 1): Promise<string[]> {
  if (quante <= 0) return [];
  const opzioni: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: false, // nessun ritaglio: la foto resta intera
    quality: 1,
    allowsMultipleSelection: origine === 'galleria' && quante > 1,
    selectionLimit: quante,
    orderedSelection: true,
  };

  let risultato: ImagePicker.ImagePickerResult;
  if (origine === 'fotocamera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new FotoNonConsentita('Consenti l’uso della fotocamera nelle impostazioni del telefono.');
    risultato = await ImagePicker.launchCameraAsync(opzioni);
  } else {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) throw new FotoNonConsentita('Consenti l’accesso alle foto nelle impostazioni del telefono.');
    }
    risultato = await ImagePicker.launchImageLibraryAsync(opzioni);
  }
  if (risultato.canceled || !risultato.assets?.length) return [];

  const pronte: string[] = [];
  for (const a of risultato.assets.slice(0, quante)) pronte.push(await elabora(a));
  return pronte;
}
