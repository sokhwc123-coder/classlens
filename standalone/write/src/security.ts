// 브라우저용 security (node:crypto 대신 Web Crypto). 체험판은 키를 해시하지 않고 이 브라우저 안에만 둔다.
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export function newSecret(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(32)));
}
export function hashSecret(secret: string): string {
  return secret;
}
export function secretMatches(secret: string, hash: string): boolean {
  return secret === hash;
}
export function newJoinCode(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0]! % 900000;
  return String(100000 + n);
}
export function newId(): string {
  return crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0]! & (15 >> (Number(c) / 4)))).toString(16));
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(s: string): boolean {
  return UUID_RE.test(s);
}
export function nicknameKey(nickname: string): string {
  return nickname.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}
export function clientIp(): string {
  return "local";
}
