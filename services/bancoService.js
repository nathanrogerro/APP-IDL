import { getDb } from '../data/db';

// Prepara o banco local na abertura do app: abre o arquivo de dados do aparelho, que guarda
// a cópia dos dados do Supabase e a sessão (ADR-002).
export async function preparar() {
  await getDb();
}
