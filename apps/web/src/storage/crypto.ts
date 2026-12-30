/**
 * Web Crypto AES-GCM helpers for at-rest encryption of local IndexedDB state.
 *
 * Every browser that supports IndexedDB and ES modules ships Web Crypto, so the
 * encrypt/decrypt path is the normal one. Older or non-secure contexts without
 * `crypto.subtle` fall back to storing JSON with an explicit `unavailable`
 * mode flag in the record and in the `crypto-status` meta row (watch-only; no
 * silent claim of encryption).
 */

export type EncryptionMode = "aes-gcm-256" | "unavailable";

export interface CipherText {
  readonly ciphertext: string;
  readonly iv: string | null;
  readonly algorithm: "AES-GCM" | "none";
  readonly mode: EncryptionMode;
}

export const IV_LENGTH_BYTES = 12;
export const AES_KEY_LENGTH_BITS = 256;

export function isWebCryptoAvailable(): boolean {
  const api = globalThis.crypto;
  return (
    typeof api === "object" &&
    api !== null &&
    typeof api.subtle === "object" &&
    api.subtle !== null &&
    typeof api.subtle.encrypt === "function" &&
    typeof api.subtle.decrypt === "function" &&
    typeof api.subtle.generateKey === "function" &&
    typeof api.getRandomValues === "function"
  );
}

function bytesToBase64(bytes: Uint8Array<ArrayBufferLike>): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    for (let index = 0; index < chunk.length; index += 1) {
      const byte = chunk[index];
      if (byte !== undefined) binary += String.fromCharCode(byte);
    }
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/** Generate a non-extractable 256-bit AES-GCM key. The raw key bytes never leave Web Crypto. */
export async function generateDeviceKey(): Promise<CryptoKey> {
  return globalThis.crypto.subtle.generateKey(
    { name: "AES-GCM", length: AES_KEY_LENGTH_BITS },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Encrypt a JSON-serialisable value with a fresh random IV. */
export async function encryptJson(value: unknown, key: CryptoKey): Promise<CipherText> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_LENGTH_BYTES));
  const plaintext = new TextEncoder().encode(JSON.stringify(value));
  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plaintext,
  );
  return {
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
    algorithm: "AES-GCM",
    mode: "aes-gcm-256",
  };
}

/** Decrypt and parse a ciphertext record. Returns null when the key or data does not match. */
export async function decryptJson(
  payload: { readonly ciphertext: string; readonly iv: string | null },
  key: CryptoKey,
): Promise<unknown | null> {
  if (payload.iv === null) return null;
  try {
    const iv = base64ToBytes(payload.iv);
    const ciphertext = base64ToBytes(payload.ciphertext);
    const decrypted = await globalThis.crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext,
    );
    const text = new TextDecoder().decode(decrypted);
    const parsed: unknown = JSON.parse(text);
    return parsed;
  } catch {
    return null;
  }
}

/** Plain fallback used only when Web Crypto is unavailable; flagged by `mode`. */
export function encodeFallback(value: unknown): CipherText {
  return {
    ciphertext: JSON.stringify(value),
    iv: null,
    algorithm: "none",
    mode: "unavailable",
  };
}

export function decodeFallback(ciphertext: string): unknown | null {
  try {
    const parsed: unknown = JSON.parse(ciphertext);
    return parsed;
  } catch {
    return null;
  }
}

/** Structural check so a CryptoKey survives IndexedDB round-trips across realms. */
export function isDeviceKey(value: unknown): value is CryptoKey {
  if (typeof value !== "object" || value === null) return false;
  if (typeof CryptoKey !== "undefined" && value instanceof CryptoKey) return true;
  if (!("type" in value) || !("algorithm" in value) || !("usages" in value)) return false;
  const algorithm = value.algorithm;
  if (typeof algorithm !== "object" || algorithm === null || !("name" in algorithm)) return false;
  return (
    value.type === "secret" &&
    algorithm.name === "AES-GCM" &&
    Array.isArray(value.usages) &&
    value.usages.includes("encrypt") &&
    value.usages.includes("decrypt")
  );
}
