import * as authService from '../services/authService';

// Ponte da tela de recuperação de senha para o serviço de autenticação (RF03).
// O segundo passo (código + nova senha) fica no AuthContext, porque termina com o usuário logado.
export const enviarCodigo = (email) => authService.enviarCodigoDeRecuperacao(email);
