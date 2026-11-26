import React, { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Image,
} from "react-native";
import { Ionicons, MaterialIcons, FontAwesome6 } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { useAuth } from "../context/AuthContext";
import {
  obterPagamentosDoDia,
  cancelarPagamento,
  sincronizarPagamentosPendentes,
} from "../services/PagamentosService";
import { formatarMoeda } from "../utils/formatarMoeda";
import { dataFormatada } from "../utils/Data";
import { eAdministrador } from "../utils/permissoes";

export default function ListaPagamentos() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const logo = require("../assets/logo.png");

  const [pagamentos, setPagamentos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [processandoCancelamento, setProcessandoCancelamento] = useState(null);

  const carregarPagamentos = useCallback(async () => {
    try {
      // 1. Tenta sincronizar pagamentos locais pendentes de envio
      await sincronizarPagamentosPendentes().catch(() => {});

      // 2. Busca e concilia status com o banco de dados (ex: 'baixado' pelo financeiro)
      const lista = await obterPagamentosDoDia(user);
      setPagamentos(lista);
    } catch (error) {
      console.error("Erro ao carregar pagamentos do dia:", error);
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, [user]);

  // Recarrega sempre que a tela ganha foco
  useFocusEffect(
    useCallback(() => {
      setCarregando(true);
      carregarPagamentos();
    }, [carregarPagamentos])
  );

  const onRefresh = () => {
    setAtualizando(true);
    carregarPagamentos();
  };

  // Confirmação e execução do cancelamento
  const confirmarCancelamento = (pagamento) => {
    Alert.alert(
      "Cancelar Pagamento",
      `Deseja realmente cancelar o pagamento de ${formatarMoeda(pagamento.valor)} de "${pagamento.clienteNome}"?`,
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Sim, Cancelar",
          style: "destructive",
          onPress: () => executarCancelamento(pagamento.uuid),
        },
      ]
    );
  };

  const executarCancelamento = async (uuid) => {
    setProcessandoCancelamento(uuid);
    try {
      await cancelarPagamento(uuid);
      Alert.alert("Sucesso", "O pagamento foi cancelado.");
      await carregarPagamentos();
    } catch (error) {
      Alert.alert("Erro", error.message || "Não foi possível cancelar o pagamento.");
    } finally {
      setProcessandoCancelamento(null);
    }
  };

  // Métricas do Dia (Requisito 1.1: Total = Coletados + Baixados)
  const totais = useMemo(() => {
    let coletadosValor = 0;
    let baixadosValor = 0;
    let qtdColetados = 0;
    let qtdBaixados = 0;
    let qtdCancelados = 0;

    pagamentos.forEach((p) => {
      const status = (p.status || "").toLowerCase();
      const valorNum = Number(p.valor) || 0;

      if (status === "coletado") {
        coletadosValor += valorNum;
        qtdColetados += 1;
      } else if (status === "baixado") {
        baixadosValor += valorNum;
        qtdBaixados += 1;
      } else if (status === "cancelado") {
        qtdCancelados += 1;
      }
    });

    const totalRecebido = coletadosValor + baixadosValor;

    return {
      totalRecebido,
      coletadosValor,
      baixadosValor,
      qtdColetados,
      qtdBaixados,
      qtdCancelados,
      totalRegistros: pagamentos.length,
    };
  }, [pagamentos]);

  return (
    <View style={styles.container}>
      {/* CABEÇALHO */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.botaoVoltar}
          onPress={() => navigation.navigate("Home")}
        >
          <Ionicons name="arrow-back" size={26} color="#212529" />
          <Text style={styles.textoVoltar}>Menu</Text>
        </TouchableOpacity>

        <Image source={logo} style={styles.logo} />

        <TouchableOpacity
          style={styles.botaoNovo}
          onPress={() => navigation.navigate("NovoPagamento")}
        >
          <Ionicons name="add-circle" size={32} color="#198754" />
        </TouchableOpacity>
      </View>

      {/* PAINEL DE RESUMO DO DIA */}
      <View style={styles.painelResumo}>
        <View style={styles.resumoHeader}>
          <Text style={styles.resumoData}>
            Pagamentos de Hoje ({dataFormatada()})
          </Text>
          <View style={styles.badgeVendedor}>
            <Text style={styles.nomeVendedor}>
              {eAdministrador(user)
                ? "Todos os Vendedores"
                : user?.nome || "Vendedor"}
            </Text>
          </View>
        </View>

        <View style={styles.cardsResumoRow}>
          <View style={[styles.cardMetrica, styles.cardVerde]}>
            <Text style={styles.labelMetrica}>Total Recebido</Text>
            <Text style={styles.valorMetricaPrincipal}>
              {formatarMoeda(totais.totalRecebido)}
            </Text>
            <Text style={styles.subMetrica}>
              {totais.qtdColetados} coletado(s) • {totais.qtdBaixados} baixado(s)
            </Text>
          </View>

          <View style={[styles.cardMetrica, styles.cardVermelho]}>
            <Text style={styles.labelMetrica}>Cancelados</Text>
            <Text style={styles.valorMetricaCancelado}>
              {totais.qtdCancelados}
            </Text>
            <Text style={styles.subMetrica}>cancelado(s) hoje</Text>
          </View>
        </View>
      </View>

      {/* LISTA DE PAGAMENTOS */}
      {carregando ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#EF3C28" />
          <Text style={styles.textoLoading}>Carregando pagamentos de hoje...</Text>
        </View>
      ) : (
        <FlatList
          data={pagamentos}
          keyExtractor={(item) => item.uuid}
          contentContainerStyle={styles.listaContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={atualizando}
              onRefresh={onRefresh}
              colors={["#EF3C28"]}
            />
          }
          ListEmptyComponent={
            <View style={styles.vazioContainer}>
              <MaterialIcons name="receipt-long" size={60} color="#CED4DA" />
              <Text style={styles.vazioTitulo}>Nenhum pagamento registrado hoje</Text>
              <Text style={styles.vazioTexto}>
                Toque no botão abaixo ou no topo para registrar o primeiro recebimento do dia.
              </Text>
              <TouchableOpacity
                style={styles.botaoCriarPrimeiro}
                onPress={() => navigation.navigate("NovoPagamento")}
              >
                <Ionicons name="add" size={20} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.textoCriarPrimeiro}>Criar Pagamento</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => {
            const status = (item.status || "coletado").toLowerCase();
            const isColetado = status === "coletado";
            const isBaixado = status === "baixado";
            const isCancelado = status === "cancelado";
            const isCancelandoEste = processandoCancelamento === item.uuid;

            // Badges por status:
            // - coletado: amarelo (#FFF3CD)
            // - baixado: verde (#E8F5E9)
            // - cancelado: vermelho (#FFEBEE)
            let badgeEstilo = styles.badgeColetado;
            let textoEstilo = styles.textoColetado;

            if (isBaixado) {
              badgeEstilo = styles.badgeBaixado;
              textoEstilo = styles.textoBaixado;
            } else if (isCancelado) {
              badgeEstilo = styles.badgeCancelado;
              textoEstilo = styles.textoCancelado;
            }

            return (
              <View style={styles.cardPagamento}>
                {/* Linha superior: Cliente e Status */}
                <View style={styles.cardHeaderLinha}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.clienteNome} numberOfLines={1}>
                      {item.clienteNome}
                    </Text>
                    <Text style={styles.horario}>
                      Registrado às {item.dataHora ? item.dataHora.split(" ")[1] : ""}
                      {item.pedidoId
                        ? ` • Pedido #${item.pedidoId}`
                        : item.pendenciaId
                        ? ` • Pendência #${item.pendenciaId}`
                        : ""}
                    </Text>
                  </View>

                  <View style={[styles.statusBadge, badgeEstilo]}>
                    <Text style={[styles.statusTexto, textoEstilo]}>
                      {status.toUpperCase()}
                    </Text>
                  </View>
                </View>

                {/* Linha central: Valor e Forma de Pagamento */}
                <View style={styles.cardCorpo}>
                  <View>
                    <Text style={styles.labelValor}>
                      {isBaixado
                        ? "Valor Baixado"
                        : isCancelado
                        ? "Valor Cancelado"
                        : "Valor Coletado"}
                    </Text>
                    <Text
                      style={[
                        styles.valorTexto,
                        isCancelado && styles.valorRiscado,
                        isBaixado && styles.valorBaixado,
                      ]}
                    >
                      {formatarMoeda(item.valor)}
                    </Text>
                  </View>

                  <View style={styles.formaTag}>
                    <Ionicons name="card-outline" size={14} color="#495057" />
                    <Text style={styles.formaNome}>
                      {item.formaPagamentoNome || "À vista"}
                    </Text>
                  </View>
                </View>

                {/* Observação, se houver */}
                {item.observacao ? (
                  <View style={styles.obsBox}>
                    <Text style={styles.obsTexto} numberOfLines={2}>
                      Obs: {item.observacao}
                    </Text>
                  </View>
                ) : null}

                {/* Linha inferior: Sincronização e Botão Cancelar */}
                <View style={styles.cardRodape}>
                  <View style={styles.sincronizacaoContainer}>
                    {isBaixado ? (
                      <>
                        <Ionicons
                          name="checkmark-done-circle"
                          size={16}
                          color="#198754"
                        />
                        <Text style={styles.textoSyncVerde}>
                          Confirmado pelo Financeiro
                        </Text>
                      </>
                    ) : item.sincronizado ? (
                      <>
                        <Ionicons name="cloud-done" size={16} color="#198754" />
                        <Text style={styles.textoSyncVerde}>Sincronizado</Text>
                      </>
                    ) : (
                      <>
                        <Ionicons
                          name="cloud-offline"
                          size={16}
                          color="#FD7E14"
                        />
                        <Text style={styles.textoSyncLaranja}>
                          Salvo no aparelho
                        </Text>
                      </>
                    )}
                  </View>

                  {/* Botão de Cancelamento: visível apenas quando está coletado */}
                  {isColetado && (
                    <TouchableOpacity
                      style={styles.botaoCancelar}
                      onPress={() => confirmarCancelamento(item)}
                      disabled={isCancelandoEste}
                    >
                      {isCancelandoEste ? (
                        <ActivityIndicator size="small" color="#DC3545" />
                      ) : (
                        <>
                          <Ionicons
                            name="close-circle-outline"
                            size={16}
                            color="#DC3545"
                            style={{ marginRight: 4 }}
                          />
                          <Text style={styles.textoBotaoCancelar}>Cancelar</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F6F9",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 45,
    paddingBottom: 10,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E9ECEF",
  },
  botaoVoltar: {
    flexDirection: "row",
    alignItems: "center",
  },
  textoVoltar: {
    fontSize: 14,
    color: "#212529",
    marginLeft: 4,
    fontWeight: "500",
  },
  logo: {
    width: 80,
    height: 38,
    resizeMode: "contain",
  },
  botaoNovo: {
    padding: 2,
  },
  painelResumo: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E9ECEF",
  },
  resumoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  resumoData: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#212529",
  },
  badgeVendedor: {
    backgroundColor: "#F1F3F5",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  nomeVendedor: {
    fontSize: 12,
    color: "#495057",
    fontWeight: "600",
    textTransform: "capitalize",
  },
  cardsResumoRow: {
    flexDirection: "row",
    gap: 10,
  },
  cardMetrica: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
  },
  cardVerde: {
    backgroundColor: "#E8F5E9",
    borderLeftWidth: 4,
    borderLeftColor: "#198754",
  },
  cardVermelho: {
    backgroundColor: "#FFEBEE",
    borderLeftWidth: 4,
    borderLeftColor: "#DC3545",
  },
  labelMetrica: {
    fontSize: 11,
    color: "#495057",
    fontWeight: "600",
    textTransform: "uppercase",
  },
  valorMetricaPrincipal: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#198754",
    marginVertical: 2,
  },
  valorMetricaCancelado: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#DC3545",
    marginVertical: 2,
  },
  subMetrica: {
    fontSize: 11,
    color: "#6C757D",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  textoLoading: {
    marginTop: 10,
    fontSize: 14,
    color: "#6C757D",
  },
  listaContainer: {
    padding: 14,
    paddingBottom: 30,
  },
  cardPagamento: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  cardHeaderLinha: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  clienteNome: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#212529",
  },
  horario: {
    fontSize: 12,
    color: "#ADB5BD",
    marginTop: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeColetado: {
    backgroundColor: "#FFF3CD",
    borderWidth: 1,
    borderColor: "#FFEEBA",
  },
  badgeBaixado: {
    backgroundColor: "#E8F5E9",
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  badgeCancelado: {
    backgroundColor: "#FFEBEE",
    borderWidth: 1,
    borderColor: "#FFCDD2",
  },
  statusTexto: {
    fontSize: 11,
    fontWeight: "bold",
  },
  textoColetado: {
    color: "#856404",
  },
  textoBaixado: {
    color: "#198754",
  },
  textoCancelado: {
    color: "#DC3545",
  },
  cardCorpo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#F8F9FA",
  },
  labelValor: {
    fontSize: 11,
    color: "#6C757D",
  },
  valorTexto: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#212529",
  },
  valorRiscado: {
    textDecorationLine: "line-through",
    color: "#ADB5BD",
  },
  valorBaixado: {
    color: "#198754",
  },
  formaTag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F3F5",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    gap: 4,
  },
  formaNome: {
    fontSize: 12,
    color: "#495057",
    fontWeight: "600",
  },
  obsBox: {
    backgroundColor: "#F8F9FA",
    borderRadius: 6,
    padding: 8,
    marginTop: 6,
  },
  obsTexto: {
    fontSize: 12,
    color: "#6C757D",
    fontStyle: "italic",
  },
  cardRodape: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F3F5",
  },
  sincronizacaoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  textoSyncVerde: {
    fontSize: 11,
    color: "#198754",
    fontWeight: "500",
  },
  textoSyncLaranja: {
    fontSize: 11,
    color: "#FD7E14",
    fontWeight: "500",
  },
  botaoCancelar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#FFCDD2",
    backgroundColor: "#FFF9F9",
  },
  textoBotaoCancelar: {
    fontSize: 12,
    fontWeight: "600",
    color: "#DC3545",
  },
  vazioContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 50,
    paddingHorizontal: 20,
  },
  vazioTitulo: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#495057",
    marginTop: 14,
  },
  vazioTexto: {
    fontSize: 13,
    color: "#6C757D",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 20,
  },
  botaoCriarPrimeiro: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#198754",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  textoCriarPrimeiro: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
  },
});
