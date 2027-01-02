import { PlainError } from '@/src/lib/errors';
import { WORKOUT_LIMITS } from '@/src/lib/workout';

/** A photo or PDF ready to send to readWorkout. Photos are shrunk to JPEG first. */
export interface PickedFile {
  key: string;
  /** For the thumbnail. */
  uri: string;
  mimeType: 'image/jpeg' | 'application/pdf';
  /** Base64, no data: prefix. */
  data: string;
  name: string;
}

/** Long side of a photo sent to Gemini: plenty for handwriting, ~200–400 KB as JPEG. */
const LONG_SIDE = 1600;
/** A PDF bigger than this won't fit in one request once it's base64. */
export const MAX_PDF_BYTES = 6_000_000;

let n = 0;
const key = () => `f${Date.now().toString(36)}${(n++).toString(36)}`;

// The pickers are native modules, loaded only when used (see CLAUDE.md), so a
// binary without them breaks this button, not the whole event screen.

async function shrink(uri: string): Promise<{ uri: string; data: string }> {
  const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
  let image = await ImageManipulator.manipulate(uri).renderAsync();
  if (Math.max(image.width, image.height) > LONG_SIDE) {
    const ctx = ImageManipulator.manipulate(image);
    ctx.resize(image.width >= image.height ? { width: LONG_SIDE } : { height: LONG_SIDE });
    image = await ctx.renderAsync();
  }
  const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!out.base64) throw new PlainError('Could not read that photo.');
  return { uri: out.uri, data: out.base64 };
}

type Asset = { uri: string; fileName?: string | null };

async function photos(assets: Asset[]): Promise<PickedFile[]> {
  const out: PickedFile[] = [];
  for (const a of assets) {
    const s = await shrink(a.uri);
    out.push({ key: key(), uri: s.uri, data: s.data, mimeType: 'image/jpeg', name: a.fileName ?? 'Photo' });
  }
  return out;
}

/** Take one photo. Null if they cancelled; throws if the camera isn't allowed. */
export async function takePhoto(): Promise<PickedFile[] | null> {
  const ImagePicker = await import('expo-image-picker');
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new PlainError('Camera access is off for 313 Tribe. You can turn it on in Settings.');
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  return res.canceled ? null : photos(res.assets);
}

/** Choose up to `limit` photos. Null if they cancelled. */
export async function choosePhotos(limit: number): Promise<PickedFile[] | null> {
  const ImagePicker = await import('expo-image-picker');
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 1,
  });
  return res.canceled ? null : photos(res.assets.slice(0, limit));
}

/** Choose PDFs or images from Files. Null if they cancelled. */
export async function chooseFiles(limit: number): Promise<PickedFile[] | null> {
  const DocumentPicker = await import('expo-document-picker');
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/*'],
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (res.canceled) return null;
  const out: PickedFile[] = [];
  for (const a of res.assets.slice(0, limit)) {
    if (a.mimeType === 'application/pdf' || a.name.toLowerCase().endsWith('.pdf')) {
      if ((a.size ?? 0) > MAX_PDF_BYTES) throw new PlainError(`“${a.name}” is too big. Try a PDF under 6 MB, or a photo of it.`);
      const { readAsStringAsync } = await import('expo-file-system/legacy');
      const data = await readAsStringAsync(a.uri, { encoding: 'base64' });
      out.push({ key: key(), uri: a.uri, data, mimeType: 'application/pdf', name: a.name });
    } else {
      out.push(...(await photos([{ uri: a.uri, fileName: a.name }])));
    }
  }
  return out;
}

/** Why these files can't be sent together, or null when they can. */
export function filesProblem(files: PickedFile[]): string | null {
  if (files.length > WORKOUT_LIMITS.files) return `Up to ${WORKOUT_LIMITS.files} photos or files at a time.`;
  const size = files.reduce((t, f) => t + f.data.length, 0);
  if (size > WORKOUT_LIMITS.base64) return 'Those files are too big together. Try fewer, or remove a PDF.';
  return null;
}
