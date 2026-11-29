import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { regrasDaSenha } from '../utils/validacao';
import { cores, espaco } from '../constants/tema';

const REGRAS = [
  { chave: 'tamanho', texto: 'Pelo menos 8 caracteres' },
  { chave: 'letra', texto: 'Pelo menos 1 letra' },
  { chave: 'numero', texto: 'Pelo menos 1 número' },
];

// Lista das regras da senha (RNF09), marcadas conforme o usuário digita.
// Usada no cadastro e na recuperação de senha.
export function RegrasDaSenha({ senha }) {
  const regras = regrasDaSenha(senha);
  return (
    <View style={estilos.regras} accessibilityLabel="Regras da senha">
      {REGRAS.map((r) => (
        <View key={r.chave} style={estilos.regra}>
          <Ionicons
            name={regras[r.chave] ? 'checkmark-circle' : 'ellipse-outline'}
            size={16}
            color={regras[r.chave] ? cores.sucesso : cores.textoSuave}
          />
          <Text style={[estilos.textoRegra, regras[r.chave] && { color: cores.sucesso }]}>{r.texto}</Text>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  regras: { marginTop: espaco.sm, gap: 4 },
  regra: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  textoRegra: { fontSize: 13, color: cores.textoSecundario },
});
