import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons, MaterialIcons, FontAwesome6 } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useAuth } from "../context/AuthContext";
import { usarFormasPagamento } from "../context/FormasPagamentosContext";
import {
  carregarPendencias,
  agruparPendenciasPorCliente,
} from "../services/PendenciasService";
import { registrarNovoPagamento } from "../services/PagamentosService";
import { formatarMoeda } from "../utils/formatarMoeda";
import ModalSelecionarClienteComPendencia from "../components/ModalSelecionarClienteComPendencia";

// Helper para exibição amigável de datas ISO (DD/MM/AAAA)
const formatarDataAmigavel = (dataIso) => {
  if (!dataIso) return "";
  try {
    const partes = String(dataIso).split("T")[0].split("-");
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    const d = new Date(dataIso);
    if (!isNaN(d.getTime())) {
      const dia = String(d.getDate()).padStart(2, "0");
      const mes = String(d.getMonth() + 1).padStart(2, "0");
      const ano = d.getFullYear();
      return `${dia}/${mes}/${ano}`;
    }
    return dataIso;
  } catch {
    return dataIso;
  }
};

export default function NovoPagamento() {
  const navigation = useNavigation();
  const route = useRoute();
  const { user } = useAuth();
  const { formasPagamento } = usarFormasPagamento();

  // Estados de dados
  const [carregandoPendencias, setCarregandoPendencias] = useState(true);
  const [todasPendencias, setTodasPendencias] = useState([]);
  const [clientesComPendencias, setClientesComPendencias] = useState([]);

  // Seleção
  const [clienteSelecionado, setClienteSelecionado] = useState(null);
  const [pendenciaSelecionada, setPendenciaSelecionada] = useState(null);
  const [modalClienteVisivel, setModalClienteVisivel] = useState(false);
  const [queryCliente, setQueryCliente] = useState("");

  // Formulário de pagamento
  const [valorTexto, setValorTexto] = useState("");
  const [formaPagamentoId, setFormaPagamentoId] = useState(
    formasPagamento?.[0]?.id || 1
  );
  const [observacao, setObservacao] = useState("");
  const [salvando, setSalvando] = useState(false);

  // Carrega as pendências da API / cache
  const carregarDados = useCallback(
    async (forcarAPI = false) => {
      setCarregandoPendencias(true);
      try {
        const lista = await carregarPendencias({ user, forcarAPI });
        setTodasPendencias(lista);
        const agrupados = agruparPendenciasPorCliente(lista);
        setClientesComPendencias(agrupados);

        // Se veio pendência direta via parâmetros de navegação
        if (route.params?.pendencia) {
          const pend = route.params.pendencia;
          const cliCorrespondente = agrupados.find(
            (c) => c.id === pend.clienteId
          );
          if (cliCorrespondente) {
            setClienteSelecionado(cliCorrespondente);
            setPendenciaSelecionada(pend);
            setValorTexto(String(pend.saldoDevedor || ""));
          }
        } else if (route.params?.clienteId) {
          const cliId = Number(route.params.clienteId);
          const cli = agrupados.find((c) => c.id === cliId);
          if (cli) {
            setClienteSelecionado(cli);
            if (cli.pendencias.length === 1) {
              const unica = cli.pendencias[0];
              setPendenciaSelecionada(unica);
              setValorTexto(String(unica.saldoDevedor || ""));
            }
          }
        }
      } catch (error) {
        console.error("Erro ao carregar pendências:", error);
      } finally {
        setCarregandoPendencias(false);
      }
    },
    [user, route.params]
  );

  useEffect(() => {
    carregarDados(true);
  }, [carregarDados]);

  // Ao selecionar um cliente
  const aoSelecionarCliente = (cliente) => {
    setClienteSelecionado(cliente);
    const pendenciasDoCliente = cliente.pendencias || [];

    if (pendenciasDoCliente.length === 1) {
      // Se tiver apenas 1 pendência, seleciona automaticamente
      const unica = pendenciasDoCliente[0];
      setPendenciaSelecionada(unica);
      setValorTexto(String(unica.saldoDevedor || ""));
    } else {
      // Se tiver 2 ou mais, limpa a seleção para o usuário escolher o pedido específico
      setPendenciaSelecionada(null);
      setValorTexto("");
    }
  };

  // Ao selecionar uma pendência específica
  const aoSelecionarPendencia = (pendencia) => {
    setPendenciaSelecionada(pendencia);
    // Sugere o saldo devedor total da pendência
    setValorTexto(String(pendencia.saldoDevedor || ""));
  };

  // Tratamento do valor digitado
  const tratarTextoValor = (texto) => {
    const limpo = texto.replace(/[^0-9.,]/g, "").replace(",", ".");
    setValorTexto(limpo);
  };

  const valorNumerico = parseFloat(valorTexto) || 0;
  const saldoDevedorAtual = Number(pendenciaSelecionada?.saldoDevedor) || 0;

  // Atalho para preencher quitação total
  const preencherQuitacaoTotal = () => {
    if (saldoDevedorAtual > 0) {
      setValorTexto(String(saldoDevedorAtual.toFixed(2)));
    }
  };

  // Validação de valor em tempo real
  const excedeSaldo = valorNumerico > saldoDevedorAtual + 0.009;
  const isQuitacaoTotal =
    valorNumerico > 0 && Math.abs(valorNumerico - saldoDevedorAtual) <= 0.01;
  const isBaixaParcial = valorNumerico > 0 && valorNumerico < saldoDevedorAtual;

  // Pendências ativas do cliente selecionado
  const pendenciasDoClienteSelecionado = useMemo(() => {
    if (!clienteSelecionado) return [];
    return clienteSelecionado.pendencias || [];
  }, [clienteSelecionado]);

  // Salvar pagamento
  const salvar = async () => {
    if (!clienteSelecionado) {
      Alert.alert(
        "Atenção",
        "Por favor, selecione o cliente que efetuou o pagamento."
      );
      return;
    }

    if (!pendenciaSelecionada) {
      Alert.alert(
        "Selecione o Pedido",
        "É obrigatório selecionar em qual pedido/pendência este pagamento dará baixa."
      );
      return;
    }

    if (valorNumerico <= 0) {
      Alert.alert(
        "Valor inválido",
        "Informe um valor de pagamento maior que zero."
      );
      return;
    }

    if (excedeSaldo) {
      Alert.alert(
        "Valor excede o saldo",
        `O valor informado (${formatarMoeda(
          valorNumerico
        )}) é maior do que o saldo devedor restante (${formatarMoeda(
          saldoDevedorAtual
        )}).`
      );
      return;
    }

    const formaObj = formasPagamento.find((f) => f.id === formaPagamentoId);
    const formaNome = formaObj?.nome || "Não informada";

    setSalvando(true);
    try {
      const resultado = await registrarNovoPagamento({
        pendenciaId: pendenciaSelecionada.id,
        pedidoId: pendenciaSelecionada.pedidoId,
        clienteId: clienteSelecionado.id,
        clienteNome: clienteSelecionado.nome || clienteSelecionado.fantasia,
        valor: valorNumerico,
        formaPagamentoId,
        formaPagamentoNome: formaNome,
        observacao,
        user,
      });

      if (resultado.sucesso) {
        const mensagemSucesso = resultado.sincronizado
          ? "Pagamento coletado e enviado ao servidor com sucesso!"
          : "Pagamento coletado e gravado no dispositivo (offline). O saldo foi abatido localmente e será sincronizado na descarga.";

        Alert.alert("Sucesso", mensagemSucesso, [
          {
            text: "OK",
            onPress: () => {
              navigation.goBack();
            },
          },
        ]);
      }
    } catch (error) {
      Alert.alert("Erro", error.message || "Falha ao registrar o pagamento.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* CABEÇALHO */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.botaoVoltar}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#212529" />
          <Text style={styles.textoVoltar}>Voltar</Text>
        </TouchableOpacity>

        <Text style={styles.tituloHeader}>Baixa de Pendência</Text>

        <TouchableOpacity
          style={styles.botaoRefresh}
          onPress={() => carregarDados(true)}
          disabled={carregandoPendencias}
        >
          {carregandoPendencias ? (
            <ActivityIndicator size="small" color="#EF3C28" />
          ) : (
            <Ionicons name="reload" size={20} color="#495057" />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* BANNER DE INFORMAÇÃO */}
        <View style={styles.cardStatusInicial}>
          <Ionicons name="information-circle" size={22} color="#198754" />
          <View style={{ marginLeft: 10, flex: 1 }}>
            <Text style={styles.statusTitulo}>
              Baixa Vinculada ao Pedido (Status: COLETADO)
            </Text>
            <Text style={styles.statusDescricao}>
              O recebimento abate o saldo devedor diretamente na pendência
              selecionada.
            </Text>
          </View>
        </View>

        {/* 1. SELEÇÃO DO CLIENTE */}
        <View style={styles.secao}>
          <View style={styles.labelLinha}>
            <Text style={styles.label}>1. Cliente com Débito *</Text>
            {clientesComPendencias.length > 0 && (
              <Text style={styles.subContador}>
                {clientesComPendencias.length} cliente(s) com pendência
              </Text>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.seletorCliente,
              clienteSelecionado && styles.seletorClienteAtivo,
            ]}
            onPress={() => setModalClienteVisivel(true)}
          >
            <View style={{ flex: 1 }}>
              {clienteSelecionado ? (
                <>
                  <Text style={styles.nomeClienteSelecionado} numberOfLines={1}>
                    {clienteSelecionado.nome}
                  </Text>
                  <Text style={styles.subClienteSelecionado}>
                    {clienteSelecionado.quantidadePendencias}{" "}
                    {clienteSelecionado.quantidadePendencias === 1
                      ? "pedido pendente"
                      : "pedidos pendentes"}{" "}
                    • Débito Total:{" "}
                    {formatarMoeda(clienteSelecionado.totalDevedor)}
                  </Text>
                </>
              ) : (
                <Text style={styles.placeholderCliente}>
                  Clique para selecionar o cliente com pendência...
                </Text>
              )}
            </View>
            <Ionicons
              name={clienteSelecionado ? "swap-horizontal" : "search"}
              size={20}
              color={clienteSelecionado ? "#EF3C28" : "#6C757D"}
            />
          </TouchableOpacity>
        </View>

        {/* 2. SELEÇÃO DA PENDÊNCIA (SE CLIENTE SELECIONADO) */}
        {clienteSelecionado && (
          <View style={styles.secao}>
            <View style={styles.labelLinha}>
              <Text style={styles.label}>
                2. Selecione o Pedido para Baixa *
              </Text>
              {pendenciasDoClienteSelecionado.length > 1 && (
                <Text style={styles.avisoMultiplas}>
                  {pendenciasDoClienteSelecionado.length} pedidos em aberto
                </Text>
              )}
            </View>

            {/* LISTA DE PENDÊNCIAS DESTE CLIENTE */}
            <View style={styles.listaPendenciasContainer}>
              {pendenciasDoClienteSelecionado.map((pend) => {
                const isSelected = pendenciaSelecionada?.id === pend.id;
                const estaVencida = pend.estaVencida || pend.diasAtraso > 0;
                const itensPedido = pend.pedido?.itens || [];

                return (
                  <TouchableOpacity
                    key={pend.id}
                    style={[
                      styles.cardPendencia,
                      isSelected && styles.cardPendenciaSelecionada,
                    ]}
                    onPress={() => aoSelecionarPendencia(pend)}
                    activeOpacity={0.8}
                  >
                    {/* Topo do card: Identificação do Pedido e Badges */}
                    <View style={styles.pendenciaHeader}>
                      <View style={styles.pendenciaHeaderEsquerda}>
                        <Ionicons
                          name={
                            isSelected
                              ? "radio-button-on"
                              : "radio-button-off"
                          }
                          size={20}
                          color={isSelected ? "#EF3C28" : "#ADB5BD"}
                          style={{ marginRight: 8 }}
                        />
                        <View>
                          <Text style={styles.tituloPedido}>
                            {pend.pedidoId
                              ? `Pedido #${pend.pedidoId}`
                              : `Pendência #${pend.id}`}
                          </Text>
                          <Text style={styles.dataEmissao}>
                            Emitido em: {formatarDataAmigavel(pend.data)}
                          </Text>
                        </View>
                      </View>

                      {/* Badges de Status */}
                      <View style={styles.badgesLinha}>
                        {estaVencida && (
                          <View style={styles.badgeVencida}>
                            <Ionicons
                              name="alert-circle"
                              size={12}
                              color="#DC3545"
                              style={{ marginRight: 3 }}
                            />
                            <Text style={styles.textoBadgeVencida}>
                              {pend.diasAtraso > 0
                                ? `Vencida (${pend.diasAtraso}d)`
                                : "Vencida"}
                            </Text>
                          </View>
                        )}

                        <View
                          style={[
                            styles.badgeStatus,
                            pend.status === "parcial"
                              ? styles.badgeParcial
                              : styles.badgeAberta,
                          ]}
                        >
                          <Text
                            style={[
                              styles.textoBadgeStatus,
                              pend.status === "parcial"
                                ? styles.textoParcial
                                : styles.textoAberta,
                            ]}
                          >
                            {pend.status.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Vencimento e Resumo de Itens */}
                    <View style={styles.detalhesPedidoBox}>
                      <View style={styles.linhaInfo}>
                        <Text style={styles.labelInfoCinza}>Vencimento:</Text>
                        <Text
                          style={[
                            styles.valorInfoDestaque,
                            estaVencida && { color: "#DC3545" },
                          ]}
                        >
                          {formatarDataAmigavel(pend.dataVencimento)}
                        </Text>
                      </View>

                      {itensPedido.length > 0 && (
                        <View style={styles.itensResumoRow}>
                          <Text style={styles.labelInfoCinza}>Itens:</Text>
                          <Text style={styles.textoItensResumo} numberOfLines={2}>
                            {itensPedido
                              .map(
                                (it) =>
                                  `${it.quantidade}x ${
                                    it.produto?.nome || "Item"
                                  }`
                              )
                              .join(", ")}
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* Rodapé do Card: Balanço Financeiro */}
                    <View style={styles.financeiroRow}>
                      <View style={styles.colunaFinanceira}>
                        <Text style={styles.labelFinanceiro}>Original</Text>
                        <Text style={styles.valorFinanceiroNeutro}>
                          {formatarMoeda(pend.valor)}
                        </Text>
                      </View>

                      <View style={styles.colunaFinanceira}>
                        <Text style={styles.labelFinanceiro}>Já Pago</Text>
                        <Text style={styles.valorFinanceiroPago}>
                          {formatarMoeda(pend.valorPago || 0)}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.colunaFinanceira,
                          styles.colunaSaldoDestaque,
                        ]}
                      >
                        <Text style={styles.labelSaldo}>Saldo Devedor</Text>
                        <Text style={styles.valorSaldoDestaque}>
                          {formatarMoeda(pend.saldoDevedor)}
                        </Text>
                      </View>
                    </View>

                    {isSelected && (
                      <View style={styles.faixaSelecionado}>
                        <Ionicons
                          name="checkmark-circle"
                          size={14}
                          color="#198754"
                          style={{ marginRight: 4 }}
                        />
                        <Text style={styles.textoFaixaSelecionado}>
                          Pedido selecionado para baixa
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* 3. VALOR DO PAGAMENTO (APENAS COM PENDÊNCIA SELECIONADA) */}
        {pendenciaSelecionada && (
          <View style={styles.secao}>
            <View style={styles.labelLinha}>
              <Text style={styles.label}>3. Valor a Receber (R$) *</Text>
              <TouchableOpacity
                style={styles.botaoAtalhoQuitar}
                onPress={preencherQuitacaoTotal}
              >
                <Ionicons
                  name="flash"
                  size={14}
                  color="#198754"
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.textoAtalhoQuitar}>Quitar Total</Text>
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.inputValorContainer,
                excedeSaldo && styles.inputValorErro,
              ]}
            >
              <Text style={styles.cifrao}>R$</Text>
              <TextInput
                style={styles.inputValor}
                placeholder="0,00"
                placeholderTextColor="#ADB5BD"
                keyboardType="decimal-pad"
                value={valorTexto}
                onChangeText={tratarTextoValor}
              />
            </View>

            {/* MENSAGENS DINÂMICAS DE FEEDBACK */}
            {excedeSaldo && (
              <View style={styles.mensagemErroContainer}>
                <Ionicons name="alert-circle" size={16} color="#DC3545" />
                <Text style={styles.mensagemErroTexto}>
                  Valor excede o saldo devedor ({formatarMoeda(saldoDevedorAtual)})!
                </Text>
              </View>
            )}

            {isQuitacaoTotal && !excedeSaldo && (
              <View style={styles.mensagemSucessoContainer}>
                <Ionicons name="checkmark-circle" size={16} color="#198754" />
                <Text style={styles.mensagemSucessoTexto}>
                  Quitação total: esta pendência será finalizada!
                </Text>
              </View>
            )}

            {isBaixaParcial && !excedeSaldo && (
              <View style={styles.mensagemParcialContainer}>
                <Ionicons name="time" size={16} color="#0D6EFD" />
                <Text style={styles.mensagemParcialTexto}>
                  Baixa parcial: Restará saldo de{" "}
                  {formatarMoeda(saldoDevedorAtual - valorNumerico)} a pagar.
                </Text>
              </View>
            )}
          </View>
        )}

        {/* 4. FORMA DE PAGAMENTO */}
        {pendenciaSelecionada && (
          <View style={styles.secao}>
            <Text style={styles.label}>4. Forma de Pagamento *</Text>
            <View style={styles.gridFormas}>
              {formasPagamento.map((item) => {
                const selecionado = formaPagamentoId === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.cardForma,
                      selecionado && styles.cardFormaSelecionada,
                    ]}
                    onPress={() => setFormaPagamentoId(item.id)}
                  >
                    <Ionicons
                      name={
                        selecionado ? "radio-button-on" : "radio-button-off"
                      }
                      size={18}
                      color={selecionado ? "#FFFFFF" : "#6C757D"}
                      style={{ marginRight: 6 }}
                    />
                    <Text
                      style={[
                        styles.textoForma,
                        selecionado && styles.textoFormaSelecionada,
                      ]}
                    >
                      {item.nome}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* 5. OBSERVAÇÃO */}
        {pendenciaSelecionada && (
          <View style={styles.secao}>
            <Text style={styles.label}>5. Observação (Opcional)</Text>
            <TextInput
              style={styles.inputObservacao}
              placeholder="Ex: Recebido em dinheiro no balcão, comprovante pix, etc..."
              placeholderTextColor="#ADB5BD"
              multiline
              numberOfLines={3}
              value={observacao}
              onChangeText={setObservacao}
            />
          </View>
        )}

        {/* BOTÃO SALVAR */}
        <TouchableOpacity
          style={[
            styles.botaoSalvar,
            (!pendenciaSelecionada ||
              valorNumerico <= 0 ||
              excedeSaldo ||
              salvando) &&
              styles.botaoDesabilitado,
          ]}
          onPress={salvar}
          disabled={
            !pendenciaSelecionada ||
            valorNumerico <= 0 ||
            excedeSaldo ||
            salvando
          }
        >
          {salvando ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons
                name="checkmark-circle-outline"
                size={24}
                color="#FFFFFF"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.textoBotaoSalvar}>
                {valorNumerico > 0
                  ? `Confirmar Baixa (${formatarMoeda(valorNumerico)})`
                  : "Confirmar Baixa"}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* MODAL DE SELEÇÃO DE CLIENTE COM PENDÊNCIAS */}
      <ModalSelecionarClienteComPendencia
        visible={modalClienteVisivel}
        onClose={() => setModalClienteVisivel(false)}
        clientesComPendencias={clientesComPendencias}
        query={queryCliente}
        setQuery={setQueryCliente}
        onSelecionar={aoSelecionarCliente}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 45,
    paddingBottom: 14,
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
  tituloHeader: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#212529",
  },
  botaoRefresh: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: "#F1F3F5",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  cardStatusInicial: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    borderLeftWidth: 4,
    borderLeftColor: "#198754",
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
  },
  statusTitulo: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#198754",
  },
  statusDescricao: {
    fontSize: 12,
    color: "#2E7D32",
    marginTop: 2,
  },
  secao: {
    marginBottom: 22,
  },
  labelLinha: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#343A40",
  },
  subContador: {
    fontSize: 12,
    color: "#6C757D",
    fontWeight: "500",
  },
  avisoMultiplas: {
    fontSize: 12,
    color: "#EF3C28",
    fontWeight: "bold",
  },
  seletorCliente: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CED4DA",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  seletorClienteAtivo: {
    borderColor: "#EF3C28",
    backgroundColor: "#FFF9F8",
  },
  placeholderCliente: {
    fontSize: 14,
    color: "#6C757D",
  },
  nomeClienteSelecionado: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#212529",
  },
  subClienteSelecionado: {
    fontSize: 12,
    color: "#6C757D",
    marginTop: 2,
  },
  listaPendenciasContainer: {
    gap: 10,
  },
  cardPendencia: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1.5,
    borderColor: "#E9ECEF",
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  cardPendenciaSelecionada: {
    borderColor: "#198754",
    backgroundColor: "#F9FCF9",
  },
  pendenciaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  pendenciaHeaderEsquerda: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  tituloPedido: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#212529",
  },
  dataEmissao: {
    fontSize: 11,
    color: "#ADB5BD",
  },
  badgesLinha: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  badgeVencida: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFEBEE",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  textoBadgeVencida: {
    fontSize: 10,
    color: "#DC3545",
    fontWeight: "bold",
  },
  badgeStatus: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeAberta: {
    backgroundColor: "#FFF3CD",
  },
  badgeParcial: {
    backgroundColor: "#CFE2FF",
  },
  textoBadgeStatus: {
    fontSize: 10,
    fontWeight: "bold",
  },
  textoAberta: {
    color: "#856404",
  },
  textoParcial: {
    color: "#084298",
  },
  detalhesPedidoBox: {
    backgroundColor: "#F8F9FA",
    borderRadius: 6,
    padding: 8,
    marginVertical: 6,
    gap: 4,
  },
  linhaInfo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  labelInfoCinza: {
    fontSize: 11,
    color: "#6C757D",
    fontWeight: "500",
  },
  valorInfoDestaque: {
    fontSize: 12,
    color: "#212529",
    fontWeight: "600",
  },
  itensResumoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  textoItensResumo: {
    flex: 1,
    fontSize: 11,
    color: "#495057",
  },
  financeiroRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F3F5",
  },
  colunaFinanceira: {
    alignItems: "center",
    flex: 1,
  },
  colunaSaldoDestaque: {
    alignItems: "flex-end",
  },
  labelFinanceiro: {
    fontSize: 10,
    color: "#6C757D",
  },
  valorFinanceiroNeutro: {
    fontSize: 13,
    fontWeight: "600",
    color: "#495057",
  },
  valorFinanceiroPago: {
    fontSize: 13,
    fontWeight: "600",
    color: "#198754",
  },
  labelSaldo: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#DC3545",
  },
  valorSaldoDestaque: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#DC3545",
  },
  faixaSelecionado: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E8F5E9",
    borderRadius: 4,
    paddingVertical: 4,
    marginTop: 8,
  },
  textoFaixaSelecionado: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#198754",
  },
  botaoAtalhoQuitar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#A3CFBB",
  },
  textoAtalhoQuitar: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#198754",
  },
  inputValorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#CED4DA",
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 54,
  },
  inputValorErro: {
    borderColor: "#DC3545",
    backgroundColor: "#FFF8F8",
  },
  cifrao: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#198754",
    marginRight: 8,
  },
  inputValor: {
    flex: 1,
    fontSize: 22,
    fontWeight: "bold",
    color: "#212529",
  },
  mensagemErroContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  mensagemErroTexto: {
    fontSize: 12,
    color: "#DC3545",
    fontWeight: "600",
  },
  mensagemSucessoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  mensagemSucessoTexto: {
    fontSize: 12,
    color: "#198754",
    fontWeight: "600",
  },
  mensagemParcialContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  mensagemParcialTexto: {
    fontSize: 12,
    color: "#0D6EFD",
    fontWeight: "600",
  },
  gridFormas: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  cardForma: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CED4DA",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
  },
  cardFormaSelecionada: {
    backgroundColor: "#EF3C28",
    borderColor: "#EF3C28",
  },
  textoForma: {
    fontSize: 13,
    fontWeight: "500",
    color: "#495057",
  },
  textoFormaSelecionada: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  inputObservacao: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CED4DA",
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: "#212529",
    textAlignVertical: "top",
    minHeight: 70,
  },
  botaoSalvar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#198754",
    borderRadius: 12,
    paddingVertical: 16,
    marginTop: 10,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  botaoDesabilitado: {
    opacity: 0.45,
  },
  textoBotaoSalvar: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
});
