/** DATABASE_URL 의 Postgres(Supabase/Neon)에 스키마를 적용한다. 여러 번 실행해도 안전(idempotent). */
import { Client } from "pg";
import { SCHEMA_SQL } from "../src/lib/db/schema";
import { sslConfig } from "../src/lib/db/ssl";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error("DATABASE_URL 이 설정되지 않았습니다."); process.exit(2); }
  const client = new Client({ connectionString: url, ssl: sslConfig(url) });
  await client.connect();
  await client.query(SCHEMA_SQL);
  const { rows } = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1");
  console.log("스키마 적용 완료:", rows.map((r) => r.table_name).join(", "));
  await client.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
