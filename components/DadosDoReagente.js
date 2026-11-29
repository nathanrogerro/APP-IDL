import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Botao } from './Botao';
import { Cartao, LinhaInfo } from './Estrutura';
import { cores, espaco, fonte, raio } from '../constants/tema';
import { formatarDataHora } from '../utils/datas';
import { formatarNumero } from '../utils/texto';

// Conteúdo da seção "Dados do reagente" (PubChem, ADR-007). Os estados de carregando e erro
// ficam dentro do cartão, sem atrapalhar o resto do detalhe do item (RNF32).
export function DadosDoReagente({ carregando, resultado, onTentarNovamente, onAtualizar }) {
  if (carregando && !resultado) {
    return (
      <Cartao estilo={estilos.centro}>
        <View accessibilityRole="progressbar" accessibilityLabel="Consultando a PubChem" style={estilos.linha}>
          <ActivityIndicator color={cores.primaria} />
          <Text style={estilos.textoSecundario}>Consultando a PubChem...</Text>
        </View>
      </Cartao>
    );
  }
  if (!resultado) return null;

  if (resultado.situacao === 'falha') {
    return (
      <Cartao estilo={estilos.centro}>
        <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: espaco.sm }}>
          <Ionicons name="cloud-offline-outline" size={32} color={cores.perigo} />
          <Text style={estilos.mensagem}>{resultado.mensagem}</Text>
          <Botao titulo="Tentar novamente" icone="refresh" variante="secundario" compacto onPress={onTentarNovamente} />
        </View>
      </Cartao>
    );
  }

  if (resultado.situacao === 'nao-encontrado') {
    return (
      <Cartao>
        <View style={estilos.linha}>
          <Ionicons name="search-outline" size={20} color={cores.textoSecundario} />
          <Text style={[estilos.textoSecundario, { flex: 1 }]}>{resultado.mensagem}</Text>
        </View>
      </Cartao>
    );
  }

  const { dados, guardadoEm, desatualizado } = resultado;
  return (
    <Cartao estilo={{ paddingVertical: espaco.xs }}>
      <LinhaInfo rotulo="Fórmula" valor={dados.formula} />
      <LinhaInfo rotulo="Massa molar" valor={dados.massaMolar ? `${formatarNumero(dados.massaMolar)} g/mol` : null} />
      <LinhaInfo rotulo="Nome IUPAC" valor={dados.nomeIupac} />

      <View style={estilos.perigos}>
        <View style={estilos.linha}>
          <Text style={estilos.rotulo}>Perigos (GHS)</Text>
          {dados.advertencia ? (
            <Text
              style={[
                estilos.advertencia,
                dados.advertencia === 'Perigo' ? estilos.advertenciaPerigo : estilos.advertenciaAtencao,
              ]}
            >
              {dados.advertencia.toUpperCase()}
            </Text>
          ) : null}
        </View>
        {dados.pictogramas.length ? (
          <View style={estilos.pictogramas}>
            {dados.pictogramas.map((p) => (
              <View key={p.codigo} style={estilos.pictograma} accessibilityLabel={`${p.rotulo} (${p.codigo})`}>
                <View style={estilos.losango}>
                  <Ionicons name={p.icone} size={16} color={cores.perigo} style={{ transform: [{ rotate: '-45deg' }] }} />
                </View>
                <Text style={estilos.textoPictograma}>{p.rotulo}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={estilos.textoSecundario}>A PubChem não tem classificação de perigo GHS para este composto.</Text>
        )}
      </View>

      <View style={estilos.rodape}>
        <Text style={estilos.fonte}>
          Fonte: PubChem (NIH), dados em inglês · consultado {formatarDataHora(guardadoEm)}
          {desatualizado ? ' · sem conexão para atualizar' : ''}
        </Text>
        <View style={estilos.acoes}>
          <Pressable
            onPress={() => Linking.openURL(dados.endereco)}
            accessibilityRole="link"
            hitSlop={8}
            style={estilos.link}
          >
            <Ionicons name="open-outline" size={16} color={cores.primaria} />
            <Text style={estilos.textoLink}>Ver na PubChem</Text>
          </Pressable>
          <Botao titulo="Atualizar" icone="refresh" variante="discreto" compacto carregando={carregando} onPress={onAtualizar} />
        </View>
      </View>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  centro: { alignItems: 'center', paddingVertical: espaco.lg },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.sm },
  mensagem: { fontSize: fonte.normal, color: cores.texto, textAlign: 'center' },
  textoSecundario: { fontSize: 14, color: cores.textoSecundario },
  rotulo: { fontSize: 14, color: cores.textoSecundario, fontWeight: '600' },
  perigos: { paddingVertical: espaco.md, gap: espaco.sm, borderBottomWidth: 1, borderBottomColor: cores.borda },
  advertencia: {
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: espaco.sm,
    paddingVertical: 2,
    borderRadius: raio.sm,
    overflow: 'hidden',
  },
  advertenciaPerigo: { color: cores.textoInverso, backgroundColor: cores.perigo },
  advertenciaAtencao: { color: cores.alerta, backgroundColor: cores.alertaFundo },
  pictogramas: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
  pictograma: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.sm,
    paddingVertical: 6,
    paddingHorizontal: espaco.sm,
    borderRadius: raio.md,
    borderWidth: 1,
    borderColor: cores.perigoBorda,
    backgroundColor: cores.perigoFundo,
  },
  losango: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: cores.perigo,
    backgroundColor: cores.superficie,
    transform: [{ rotate: '45deg' }],
  },
  textoPictograma: { fontSize: 13, fontWeight: '700', color: cores.perigo },
  rodape: { paddingVertical: espaco.md, gap: espaco.xs },
  fonte: { fontSize: 12, color: cores.textoSuave },
  acoes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  textoLink: { color: cores.primaria, fontWeight: '700', fontSize: 14 },
});
