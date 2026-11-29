import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import * as configuracoesRepo from './configuracoesRepository';

// Cliente do Supabase: banco remoto e login (ADR-009).
//
// O endereço e a chave publicável vêm do .env (README, "Variáveis de ambiente"). A chave
// publicável não é segredo: o acesso aos dados é controlado pelas regras do banco
// (supabase/02-regras-de-acesso.sql). A chave secreta do Supabase nunca entra no app.

const URL_DO_PROJETO = process.env.EXPO_PUBLIC_SUPABASE_URL;
const CHAVE_PUBLICAVEL = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigurado = !!URL_DO_PROJETO && !!CHAVE_PUBLICAVEL;

// A sessão (tokens de acesso) fica no arquivo do banco local, nas configurações do aparelho.
// O guia oficial do Supabase para Expo usa o expo-sqlite para isso, que não carrega no
// Expo Go 58 para Android (ADR-002).
const armazenamentoDaSessao = {
  getItem: (chave) => configuracoesRepo.obter(chave),
  setItem: (chave, valor) => configuracoesRepo.definir(chave, valor),
  removeItem: (chave) => configuracoesRepo.remover(chave),
};

export const supabase = supabaseConfigurado
  ? createClient(URL_DO_PROJETO, CHAVE_PUBLICAVEL, {
      auth: {
        storage: armazenamentoDaSessao,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

// Renova o token só com o app em primeiro plano, como recomenda o Supabase para apps móveis.
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (estado) => {
    if (estado === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export function exigirSupabase() {
  if (!supabase) {
    throw new Error(
      'Supabase não configurado: crie o arquivo .env a partir do .env.example e reinicie com "npx expo start --clear".'
    );
  }
  return supabase;
}

// Erro vindo do Supabase, com o que a camada de serviços precisa para montar a mensagem.
export class ErroDoServidor extends Error {
  constructor({ message, code, hint, status } = {}) {
    super(message || 'Erro no servidor.');
    this.name = 'ErroDoServidor';
    this.codigo = code || null;
    this.dica = hint || null;
    this.status = status ?? null;
  }
}

// Devolve `data` ou lança ErroDoServidor. Usado em toda consulta ao Supabase.
export function conferir({ data, error, status }) {
  if (error) throw new ErroDoServidor({ ...error, status: error.status ?? status });
  return data;
}
