import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useRelatorio } from '../../hooks/useRelatorio';
import { EstadoLista } from '../../components/EstadoLista';
import { Etiqueta } from '../../components/Etiqueta';
import { Aviso } from '../../components/Aviso';
import { Botao } from '../../components/Botao';
import { Cartao, SemPermissao, Secao } from '../../components/Estrutura';
import { cores, espaco, fonte, raio, TOQUE_MINIMO } from '../../constants/tema';
import { formatarDataHora, plural } from '../../utils/datas';
import { mostrarToast } from '../../utils/toast';

const TOM_DA_ETIQUETA = { perigo: 'perigo', alerta: 'alerta', ok: 'sucesso' };

// Relatório do inventário (RF25, US11). O relatório aparece primeiro na tela; o ícone de
// compartilhar, no cabeçalho, gera o PDF e abre o menu de compartilhar do aparelho.
// Só Administrador e Técnico (matriz de permissões).
export default function Relatorio() {
  const { pode } = useAuth();
  const relatorio = useRelatorio();
  const { compartilhar } = relatorio;

  if (!pode('exportar')) return <SemPermissao aoVoltar={() => router.back()} />;

  const dados = relatorio.dados;

  async function compartilharPdf() {
    const r = await compartilhar.executar(dados);
    if (!r.ok) mostrarToast(r.erro, 'erro');
  }

  const botaoCompartilhar = () =>
    compartilhar.executando ? (
      <ActivityIndicator color={cores.textoInverso} style={{ marginRight: espaco.sm }} />
    ) : (
      <Pressable
        onPress={compartilharPdf}
        disabled={!dados}
        accessibilityRole="button"
        accessibilityLabel="Compartilhar o relatório em PDF"
        hitSlop={8}
        style={[estilos.botaoCabecalho, !dados && { opacity: 0.4 }]}
      >
        <Ionicons name="share-social-outline" size={24} color={cores.textoInverso} />
      </Pressable>
    );

  return (
    <>
      <Stack.Screen options={{ title: 'Relatório do inventário', headerRight: botaoCompartilhar }} />
      {!dados ? (
        <EstadoLista carregando={relatorio.carregando} erro={relatorio.erro} onTentarNovamente={relatorio.recarregar} />
      ) : (
        <ScrollView
          contentContainerStyle={estilos.conteudo}
          refreshControl={<RefreshControl refreshing={relatorio.atualizando} onRefresh={relatorio.recarregar} />}
        >
          <Text style={estilos.subtitulo}>
            Gerado {formatarDataHora(dados.geradoEm)} por {dados.geradoPor}
          </Text>
          {compartilhar.erro ? <Aviso tom="perigo" texto={compartilhar.erro} /> : null}

          <View style={estilos.totais}>
            <Total valor={dados.totais.itens} rotulo="Itens" />
            <Total valor={dados.totais.vencidos} rotulo="Vencidos" tom={dados.totais.vencidos ? cores.perigo : null} />
            <Total
              valor={dados.totais.vencendo}
              rotulo={`Vencendo (${dados.diasAlerta} dias)`}
              tom={dados.totais.vencendo ? cores.alerta : null}
            />
            <Total valor={dados.totais.abaixoMinimo} rotulo="Abaixo do mínimo" tom={dados.totais.abaixoMinimo ? cores.alerta : null} />
            <Total valor={dados.totais.emprestimosAbertos} rotulo="Empréstimos abertos" />
            <Total valor={dados.totais.atrasados} rotulo="Devoluções atrasadas" tom={dados.totais.atrasados ? cores.perigo : null} />
          </View>

          {dados.locais.length === 0 ? (
            <Cartao estilo={{ marginTop: espaco.xl }}>
              <Text style={estilos.vazio}>Nenhum item cadastrado.</Text>
            </Cartao>
          ) : null}

          {dados.locais.map((local) => (
            <Secao key={local.descricao} titulo={local.descricao}>
              <Cartao estilo={{ paddingVertical: espaco.xs }}>
                {local.itens.map((item, i) => (
                  <View key={item.id} style={[estilos.linha, i < local.itens.length - 1 && estilos.linhaBorda]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={estilos.nomeItem}>{item.nome}</Text>
                      <Text style={estilos.detalhe}>
                        {item.tipo} · {item.quantidade}
                        {item.emprestado ? ` (+ ${item.emprestado} emprestado)` : ''} · validade {item.validade}
                      </Text>
                    </View>
                    <Etiqueta texto={item.situacao.texto} tom={TOM_DA_ETIQUETA[item.situacao.tom]} />
                  </View>
                ))}
              </Cartao>
            </Secao>
          ))}

          {dados.atrasados.length ? (
            <Secao titulo="Devoluções atrasadas">
              <Cartao estilo={{ paddingVertical: espaco.xs }}>
                {dados.atrasados.map((e, i) => (
                  <View key={e.id} style={[estilos.linha, i < dados.atrasados.length - 1 && estilos.linhaBorda]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={estilos.nomeItem}>{e.item}</Text>
                      <Text style={estilos.detalhe}>
                        {e.usuario} · previsto para {e.dataPrevista}
                      </Text>
                    </View>
                    <Etiqueta texto={`${e.diasDeAtraso} ${plural(e.diasDeAtraso, 'dia', 'dias')}`} tom="perigo" />
                  </View>
                ))}
              </Cartao>
            </Secao>
          ) : null}

          <Botao
            titulo="Compartilhar em PDF"
            icone="share-social-outline"
            onPress={compartilharPdf}
            carregando={compartilhar.executando}
            estilo={{ marginTop: espaco.xl }}
          />
          <Text style={estilos.nota}>Dados da última sincronização com o servidor. Puxe a tela para baixo para atualizar.</Text>
        </ScrollView>
      )}
    </>
  );
}

function Total({ valor, rotulo, tom }) {
  return (
    <View style={estilos.total}>
      <Text style={[estilos.valorTotal, tom && { color: tom }]}>{valor}</Text>
      <Text style={estilos.rotuloTotal}>{rotulo}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: espaco.lg, paddingBottom: espaco.xxl },
  subtitulo: { color: cores.textoSecundario, fontSize: 14, marginBottom: espaco.md },
  totais: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm },
  total: {
    flexGrow: 1,
    flexBasis: '30%',
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: raio.md,
    padding: espaco.md,
  },
  valorTotal: { fontSize: fonte.grande, fontWeight: '800', color: cores.texto },
  rotuloTotal: { fontSize: 12, color: cores.textoSecundario, marginTop: 2 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.md, paddingVertical: espaco.md },
  linhaBorda: { borderBottomWidth: 1, borderBottomColor: cores.borda },
  nomeItem: { fontSize: fonte.normal, fontWeight: '700', color: cores.texto },
  detalhe: { fontSize: 13, color: cores.textoSecundario },
  vazio: { color: cores.textoSecundario, textAlign: 'center' },
  nota: { fontSize: 12, color: cores.textoSuave, textAlign: 'center', marginTop: espaco.md },
  botaoCabecalho: { minWidth: TOQUE_MINIMO, minHeight: TOQUE_MINIMO, alignItems: 'center', justifyContent: 'center' },
});
