/**
 * Postgres TLS 설정. 기본은 인증서 검증(중간자 공격 방지).
 * - Neon: 공인 인증서라 그대로 동작
 * - Supabase: DATABASE_CA_CERT 에 Supabase CA(PEM) 내용을 넣는다 (대시보드에서 다운로드)
 * - DB_SSL_INSECURE=true 는 임시 우회용이며 운영에서 권장하지 않는다
 */
export function sslConfig(url: string) {
  if (url.includes("sslmode=disable") || url.includes("localhost") || url.includes("127.0.0.1")) return undefined;
  if (process.env.DB_SSL_INSECURE === "true") return { rejectUnauthorized: false };
  const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");
  return ca ? { rejectUnauthorized: true, ca } : { rejectUnauthorized: true };
}
