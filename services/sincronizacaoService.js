import * as sincronizacao from '../data/sincronizacao';
import { supabaseConfigurado } from '../data/supabase';

// Mantém a cópia local em dia com o Supabase (ADR-003) e avisa as telas quando há dados
// novos, para que elas recarreguem sem o usuário precisar sair e voltar.

const ouvintes = new Set();

export function ouvirSincronizacao(callback) {
  ouvintes.add(callback);
  return () => ouvintes.delete(callback);
}

// Sincroniza e avisa as telas. Lança o erro se não conseguir (sem internet, por exemplo).
export async function sincronizar() {
  if (!supabaseConfigurado) return;
  await sincronizacao.sincronizar();
  ouvintes.forEach((callback) => callback());
}

// Depois de uma gravação que já deu certo no servidor: se a sincronização falhar, a gravação
// continua valendo e os dados chegam na próxima sincronização.
export async function sincronizarDepoisDeGravar() {
  try {
    await sincronizar();
  } catch (erro) {
    console.warn('Sincronização após gravar falhou:', erro);
  }
}

// Em segundo plano (ao entrar e ao abrir o app). Sem internet, o app usa a cópia local.
export function sincronizarEmSegundoPlano() {
  sincronizar().catch((erro) => console.warn('Sincronização falhou:', erro));
}

export async function apagarCopiaLocal() {
  await sincronizacao.apagarCopiaLocal();
}

export async function prepararCopiaLocal(usuarioId) {
  await sincronizacao.prepararCopiaLocal(usuarioId);
}
