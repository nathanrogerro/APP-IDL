import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useAcao } from '../../hooks/useAcao';
import { enviarCodigo } from '../../hooks/useRecuperacaoDeSenha';
import { Campo } from '../../components/Campo';
import { Botao } from '../../components/Botao';
import { Aviso } from '../../components/Aviso';
import { Formulario } from '../../components/Estrutura';
import { RegrasDaSenha } from '../../components/RegrasDaSenha';
import { senhaValida } from '../../utils/validacao';
import { cores, espaco, fonte } from '../../constants/tema';

// O Supabase só envia um novo e-mail de recuperação para a mesma conta depois de 60 s.
const ESPERA_PARA_REENVIAR_S = 60;

// RF03. Recuperação de senha por código, em dois passos:
//   1. o usuário informa o e-mail e recebe um código de 6 dígitos;
//   2. digita o código e a nova senha; dando certo, já entra no app (o layout leva ao Painel).
// Por código, e não por link, porque no Expo Go o link do e-mail não teria um endereço fixo
// para abrir o app (ADR-005).
export default function RecuperarSenha() {
  const { redefinirSenha } = useAuth();
  const pedido = useAcao(enviarCodigo);
  const troca = useAcao(redefinirSenha);
  const [passo, setPasso] = useState('email');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [espera, setEspera] = useState(0);

  // Contagem regressiva do "Reenviar código".
  useEffect(() => {
    if (espera <= 0) return undefined;
    const relogio = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(relogio);
  }, [espera]);

  async function pedirCodigo() {
    const r = await pedido.executar(email);
    if (r.ok) {
      setPasso('codigo');
      setEspera(ESPERA_PARA_REENVIAR_S);
    }
  }

  function trocarEmail() {
    setPasso('email');
    setCodigo('');
    troca.limpar();
  }

  if (passo === 'email') {
    return (
      <Formulario>
        <Text style={estilos.texto}>
          Informe o e-mail da sua conta. Vamos enviar um código de 6 dígitos para você criar uma nova senha.
        </Text>
        {pedido.erro && !pedido.campos.email ? <Aviso tom="perigo" texto={pedido.erro} /> : null}
        <Campo
          rotulo="E-mail"
          obrigatorio
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            pedido.limparCampo('email');
          }}
          erro={pedido.campos.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={pedirCodigo}
        />
        <Botao titulo="Enviar código" icone="mail-outline" onPress={pedirCodigo} carregando={pedido.executando} />
      </Formulario>
    );
  }

  const temErroDeCampo = Object.keys(troca.campos).length > 0;
  return (
    <Formulario>
      <Aviso
        tom="info"
        texto={`Se houver uma conta com ${email.trim().toLowerCase()}, enviamos um código de 6 dígitos. Ele vale por 1 hora. Confira também a caixa de spam.`}
      />
      {troca.erro && !temErroDeCampo ? <Aviso tom="perigo" texto={troca.erro} /> : null}
      {pedido.erro ? <Aviso tom="perigo" texto={pedido.erro} /> : null}
      <Campo
        rotulo="Código do e-mail"
        obrigatorio
        value={codigo}
        onChangeText={(t) => {
          setCodigo(t.replace(/\D/g, ''));
          troca.limparCampo('codigo');
        }}
        erro={troca.campos.codigo}
        keyboardType="number-pad"
        maxLength={8}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        placeholder="000000"
      />
      <Campo
        rotulo="Nova senha"
        obrigatorio
        value={senha}
        onChangeText={(t) => {
          setSenha(t);
          troca.limparCampo('senha');
        }}
        erro={troca.campos.senha}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      >
        <RegrasDaSenha senha={senha} />
      </Campo>
      <Campo
        rotulo="Repita a nova senha"
        obrigatorio
        value={confirmacao}
        onChangeText={(t) => {
          setConfirmacao(t);
          troca.limparCampo('confirmacao');
        }}
        erro={troca.campos.confirmacao}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Botao
        titulo="Salvar nova senha"
        icone="key-outline"
        onPress={() => troca.executar({ email, codigo, senha, confirmacao })}
        carregando={troca.executando}
        desabilitado={codigo.length < 6 || !senhaValida(senha) || !confirmacao}
      />
      <View style={estilos.acoes}>
        <Botao
          titulo={espera > 0 ? `Reenviar código (${espera} s)` : 'Reenviar código'}
          icone="refresh"
          variante="discreto"
          compacto
          desabilitado={espera > 0}
          carregando={pedido.executando}
          onPress={pedirCodigo}
        />
        <Pressable onPress={trocarEmail} accessibilityRole="button" hitSlop={8} style={estilos.link}>
          <Text style={estilos.textoLink}>Trocar e-mail</Text>
        </Pressable>
      </View>
    </Formulario>
  );
}

const estilos = StyleSheet.create({
  texto: { color: cores.textoSecundario, fontSize: fonte.normal, marginBottom: espaco.lg },
  acoes: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: espaco.md },
  link: { minHeight: 40, justifyContent: 'center' },
  textoLink: { color: cores.primaria, fontWeight: '700', fontSize: 14 },
});
