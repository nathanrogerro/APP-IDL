import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useAcao } from '../../hooks/useAcao';
import { Campo } from '../../components/Campo';
import { Botao } from '../../components/Botao';
import { Aviso } from '../../components/Aviso';
import { Formulario } from '../../components/Estrutura';
import { RegrasDaSenha } from '../../components/RegrasDaSenha';
import { emailValido, senhaValida } from '../../utils/validacao';

// RF02 / US02. O formulário não tem campo de perfil: toda conta nova é Estudante (ADR-008).
export default function Cadastro() {
  const { cadastrar } = useAuth();
  const acao = useAcao(cadastrar);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');

  const podeEnviar = nome.trim().length >= 3 && emailValido(email) && senhaValida(senha);
  const temErroDeCampo = Object.keys(acao.campos).length > 0;

  return (
    <Formulario>
      <Aviso
        tom="info"
        texto="Contas novas entram com o perfil Estudante. O responsável pelo laboratório pode alterar o perfil depois."
      />
      {acao.erro && !temErroDeCampo ? <Aviso tom="perigo" texto={acao.erro} /> : null}
      <Campo
        rotulo="Nome completo"
        obrigatorio
        value={nome}
        onChangeText={(t) => {
          setNome(t);
          acao.limparCampo('nome');
        }}
        erro={acao.campos.nome}
        autoComplete="name"
        textContentType="name"
      />
      <Campo
        rotulo="E-mail"
        obrigatorio
        value={email}
        onChangeText={(t) => {
          setEmail(t);
          acao.limparCampo('email');
        }}
        erro={acao.campos.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
      />
      <Campo
        rotulo="Senha"
        obrigatorio
        value={senha}
        onChangeText={(t) => {
          setSenha(t);
          acao.limparCampo('senha');
        }}
        erro={acao.campos.senha}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      >
        <RegrasDaSenha senha={senha} />
      </Campo>
      <Botao
        titulo="Criar conta"
        icone="person-add-outline"
        onPress={() => acao.executar({ nome, email, senha })}
        carregando={acao.executando}
        desabilitado={!podeEnviar}
      />
    </Formulario>
  );
}

