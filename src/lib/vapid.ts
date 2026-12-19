const MISSING_VAPID_KEY_ERROR = "Chave pública VAPID não configurada no ambiente do site.";
const MALFORMED_VAPID_KEY_ERROR = "Chave pública VAPID malformada no ambiente do site. Confira se é a chave pública completa, em base64url, com 65 bytes decodificados.";

/** Decodifica e valida uma chave pública VAPID P-256 (ponto não comprimido). */
export function vapidApplicationServerKey(value: string): Uint8Array {
  let normalized = (value ?? "").replace(/^\uFEFF/, "").trim();

  if (
    (normalized.startsWith('"') && normalized.endsWith('"')) ||
    (normalized.startsWith("'") && normalized.endsWith("'"))
  ) {
    normalized = normalized.slice(1, -1);
  }
  normalized = normalized.replace(/\s+/g, "");

  if (!normalized) throw new Error(MISSING_VAPID_KEY_ERROR);

  const match = normalized.match(/^([A-Za-z0-9_+/-]+)(={0,2})$/);
  if (!match) throw new Error(MALFORMED_VAPID_KEY_ERROR);

  const encoded = match[1];
  const suppliedPadding = match[2];
  const remainder = encoded.length % 4;
  if (remainder === 1) throw new Error(MALFORMED_VAPID_KEY_ERROR);

  const requiredPadding = (4 - remainder) % 4;
  if (suppliedPadding && (suppliedPadding.length !== requiredPadding || normalized.length % 4 !== 0)) {
    throw new Error(MALFORMED_VAPID_KEY_ERROR);
  }

  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  let decoded: string;
  try {
    decoded = window.atob(base64 + "=".repeat(requiredPadding));
  } catch {
    throw new Error(MALFORMED_VAPID_KEY_ERROR);
  }

  const bytes = Uint8Array.from(decoded, (character) => character.charCodeAt(0));
  if (bytes.length !== 65 || bytes[0] !== 0x04) {
    throw new Error(MALFORMED_VAPID_KEY_ERROR);
  }
  return bytes;
}

export function matchesVapidApplicationServerKey(
  subscription: PushSubscription,
  expectedKey: Uint8Array,
): boolean {
  const currentKey = subscription.options.applicationServerKey;
  if (!currentKey) return false;
  const currentBytes = new Uint8Array(currentKey);
  return currentBytes.length === expectedKey.length &&
    currentBytes.every((byte, index) => byte === expectedKey[index]);
}

export function vapidKeyConfigurationError(value: string): string {
  if (!value?.trim()) return MISSING_VAPID_KEY_ERROR;
  try {
    vapidApplicationServerKey(value);
    return "";
  } catch {
    return MALFORMED_VAPID_KEY_ERROR;
  }
}
