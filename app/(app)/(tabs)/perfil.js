import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../../context/AuthContext';
import { usePreferencias } from '../../../hooks/useUsuarios';
import { usePermissaoDeNotificacoes } from '../../../hooks/useNotificacoes';
import { Aviso } from '../../../components/Aviso';
import { useFerramentasDeDemonstracao } from '../../../hooks/useBanco';
import { Campo } from '../../../components/Campo';
import { Chip } from '../../../components/Seletor';
import { Botao } from '../../../components/Botao';
import { Etiqueta } from '../../../components/Etiqueta';
import { Cartao, ItemDeMenu, Secao } from '../../../components/Estrutura';
import { PERFIS, rotuloDe } from '../../../constants/rotulos';
import { cores, espaco, fonte } from '../../../constants/tema';
import { mostrarToast } from '../../../utils/toast';

const ATALHOS_DE_DIAS = [15, 30, 60, 90];

function iniciais(nome) {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0] || '')[0] + ((partes.length > 1 ? partes[partes.length - 1] : '')[0] || '')).toUpperCase();
}

// Perfil e configurações: prazo do alerta de validade (RF18, RNF21), notificação diária (RF20),
// acesso a Locais, Relatório do inventário (RF25) e Usuários, ferramentas de demonstração e logout (RF06).
export default function Perfil() {
  const { usuario, sair, pode } = useAuth();
  const preferencias = usePreferencias();
  const permissao = usePermissaoDeNotificacoes();
  const demo = useFerramentasDeDemonstracao();
  const [dias, setDias] = useState(String(usuario.diasAlertaValidade));

  useEffect(() => {
    setDias(String(usuario.diasAlertaValidade));
  }, [usuario.diasAlertaValidade]);

  async function salvarPrazo() {
    const r = await preferencias.executar({ diasAlertaValidade: dias });
    if (r.ok) mostrarToast('Prazo do alerta atualizado');
  }

  // RF20: ao ligar, pede a permissão do aparelho antes de gravar a preferência. Negada, a opção
  // continua desligada e a tela explica como liberar nas configurações.
  async function alternarNotificacoes(ativo) {
    permissao.limpar();
    if (ativo) {
      const p = await permissao.executar();
      if (!p.ok) return;
    }
    const r = await preferencias.executar({ notificacoesAtivas: ativo });
    if (r.ok) mostrarToast(ativo ? 'Notificação diária ativada (às 8h)' : 'Notificação diária desativada');
  }

  const prazoAlterado = dias !== String(usuario.diasAlertaValidade);

  return (
    <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Cartao estilo={estilos.usuario}>
        <View style={estilos.avatar}>
          <Text style={estilos.textoAvatar}>{iniciais(usuario.nome)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={estilos.nome}>{usuario.nome}</Text>
          <Text style={estilos.email}>{usuario.email}</Text>
          <View style={{ marginTop: espaco.sm }}>
            <Etiqueta tom="primaria" icone="shield-checkmark-outline" texto={rotuloDe(PERFIS, usuario.perfil)} />
          </View>
        </View>
      </Cartao>

      <Secao titulo="Alertas de validade" estilo={{ marginTop: espaco.xl }}>
        <Cartao>
          <Campo
            rotulo="Avisar com antecedência de (dias)"
            value={dias}
            onChangeText={(t) => {
              setDias(t.replace(/\D/g, ''));
              preferencias.limparCampo('diasAlertaValidade');
            }}
            keyboardType="number-pad"
            maxLength={3}
            erro={preferencias.campos.diasAlertaValidade}
            dica="Entre 7 e 180 dias. O padrão é 30."
          >
            <View style={estilos.atalhos}>
              {ATALHOS_DE_DIAS.map((d) => (
                <Chip key={d} rotulo={`${d} dias`} ativo={dias === String(d)} onPress={() => setDias(String(d))} />
              ))}
            </View>
          </Campo>
          <Botao
            titulo="Salvar prazo"
            icone="save-outline"
            compacto
            desabilitado={!prazoAlterado}
            carregando={preferencias.executando && prazoAlterado}
            onPress={salvarPrazo}
            estilo={{ alignSelf: 'flex-start' }}
          />
          <View style={estilos.separador} />
          <ItemDeMenu
            icone="notifications-outline"
            titulo="Notificação diária"
            descricao="Às 8h: itens vencidos, vencendo e devoluções atrasadas"
            ultimo
            direita={
              <Switch
                value={usuario.notificacoesAtivas}
                onValueChange={alternarNotificacoes}
                disabled={preferencias.executando || permissao.executando}
                trackColor={{ true: cores.primaria }}
                accessibilityLabel="Notificação diária"
              />
            }
          />
          {permissao.erro ? (
            <Aviso tom="alerta" texto={permissao.erro} estilo={{ marginTop: espaco.sm, marginBottom: 0 }}>
              <Botao
                titulo="Abrir configurações"
                icone="settings-outline"
                variante="secundario"
                compacto
                onPress={permissao.abrirConfiguracoes}
                estilo={{ alignSelf: 'flex-start', marginTop: espaco.sm }}
              />
            </Aviso>
          ) : null}
        </Cartao>
      </Secao>

      <Secao titulo="Laboratório">
        <Cartao estilo={estilos.menu}>
          <ItemDeMenu
            icone="location-outline"
            titulo="Locais"
            descricao="Salas, armários e prateleiras"
            onPress={() => router.push('/locais')}
            ultimo={!pode('exportar') && !pode('gerenciarUsuarios')}
          />
          {pode('exportar') ? (
            <ItemDeMenu
              icone="document-text-outline"
              titulo="Relatório do inventário"
              descricao="Ver na tela e compartilhar em PDF"
              onPress={() => router.push('/relatorio')}
              ultimo={!pode('gerenciarUsuarios')}
            />
          ) : null}
          {pode('gerenciarUsuarios') ? (
            <ItemDeMenu
              icone="people-outline"
              titulo="Usuários"
              descricao="Alterar perfis e desativar contas"
              onPress={() => router.push('/usuarios')}
              ultimo
            />
          ) : null}
        </Cartao>
      </Secao>

      {__DEV__ ? (
        <Secao titulo="Demonstração">
          <Cartao estilo={estilos.menu}>
            <ItemDeMenu
              icone="bug-outline"
              titulo="Simular erro nas listagens"
              descricao="Mostra o estado de erro com “Tentar novamente”"
              direita={
                <Switch
                  value={demo.erroSimulado}
                  onValueChange={demo.alternarErroSimulado}
                  trackColor={{ true: cores.primaria }}
                  accessibilityLabel="Simular erro nas listagens"
                />
              }
              ultimo
            />
          </Cartao>
        </Secao>
      ) : null}

      <Botao titulo="Sair" icone="log-out-outline" variante="perigo" onPress={sair} />
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: espaco.lg, paddingBottom: espaco.xxl },
  usuario: { flexDirection: 'row', alignItems: 'center', gap: espaco.lg },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: cores.cabecalho,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAvatar: { color: cores.destaque, fontSize: fonte.grande, fontWeight: '800' },
  nome: { fontSize: fonte.media, fontWeight: '800', color: cores.texto },
  email: { fontSize: 14, color: cores.textoSecundario, marginTop: 2 },
  atalhos: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm, marginTop: espaco.sm },
  separador: { height: 1, backgroundColor: cores.borda, marginTop: espaco.lg },
  menu: { paddingVertical: espaco.xs },
});
