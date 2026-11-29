import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authService from '../services/authService';
import { sincronizarEmSegundoPlano } from '../services/sincronizacaoService';
import { pode as podeFazer } from '../services/permissoes';

// Sessão do usuário: único estado global do app (ADR-004).
// O login é feito pelo Supabase Auth (authService); as telas não sabem disso (ADR-005).

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(true);

  // Sessão persistente: ao abrir o app, recupera quem estava logado neste aparelho.
  useEffect(() => {
    let ativo = true;
    authService
      .usuarioDaSessao()
      .then((u) => ativo && setUsuario(u))
      .catch((erro) => console.warn(erro))
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, []);

  // Com alguém logado, traz do Supabase o que mudou (ao entrar e ao abrir o app, ADR-003).
  const usuarioId = usuario ? usuario.id : null;
  useEffect(() => {
    if (usuarioId) sincronizarEmSegundoPlano();
  }, [usuarioId]);

  // Se a sessão terminar por fora do app (token expirado e não renovado), volta ao login.
  useEffect(() => authService.ouvirFimDaSessao(() => setUsuario(null)), []);

  const entrar = useCallback(async (email, senha) => {
    const u = await authService.entrar(email, senha);
    setUsuario(u);
    return u;
  }, []);

  const cadastrar = useCallback(async (dados) => {
    const u = await authService.cadastrar(dados);
    setUsuario(u);
    return u;
  }, []);

  // Recuperação de senha: conferido o código e trocada a senha, o usuário já entra (RF03).
  const redefinirSenha = useCallback(async (dados) => {
    const u = await authService.redefinirSenha(dados);
    setUsuario(u);
    return u;
  }, []);

  const sair = useCallback(async () => {
    await authService.sair();
    setUsuario(null);
  }, []);

  // Relê o usuário do banco (após mudar preferências ou restaurar os dados de exemplo).
  const recarregarUsuario = useCallback(async () => {
    const u = await authService.usuarioDaSessao();
    setUsuario(u);
    return u;
  }, []);

  const pode = useCallback((acao) => podeFazer(usuario, acao), [usuario]);

  const valor = useMemo(
    () => ({ usuario, carregando, entrar, cadastrar, redefinirSenha, sair, recarregarUsuario, pode }),
    [usuario, carregando, entrar, cadastrar, redefinirSenha, sair, recarregarUsuario, pode]
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return contexto;
}
