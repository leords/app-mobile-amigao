import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Alert,
  Platform,
  SafeAreaView,
  KeyboardAvoidingView,
  Keyboard,
  TouchableWithoutFeedback,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import ModalSelecionarProduto from "../components/ModalSelecionarProduto";
import { usarProdutos } from "../context/ProdutosContext";
import { usarFormasPagamento } from "../context/FormasPagamentosContext";
import { formatarMoeda } from "../utils/formatarMoeda";
import { dataHoraFormatada } from "../utils/Data";
import { atualizarPedidoNoStorage } from "../storage/ControladorStorage";
import { editarPedidoAPI } from "../API/editarPedidoAPI";
import { consultarStatusPedido } from "../API/consultarStatusPedido";

export default function EditarPedido() {
  const navigation = useNavigation();
  const route = useRoute();

  // Recebe o pedido e o status (enviado ou em memória) via parâmetros da rota
  const { pedido, statusPedido = "digitado" } = route.params || {};

  // Contextos
  const { produtos } = usarProdutos();
  const { formasPagamento } = usarFormasPagamento();

  // Estados locais
  const [produtoSelecionado, setProdutoSelecionado] = useState(null);
  const [produtoQuery, setProdutoQuery] = useState("");
  const [quantidade, setQuantidade] = useState("");
  const [itensPedido, setItensPedido] = useState([]);
  const [formaPagamento, setFormaPagamento] = useState(1);
  const [modalVisible, setModalVisible] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [verificandoStatus, setVerificandoStatus] = useState(
    statusPedido === "enviado"
  );

  // Inicializa os dados do pedido ao carregar a tela
  useEffect(() => {
    if (pedido) {
      // 1. Inicializa os itens existentes
      if (Array.isArray(pedido.itens)) {
        const itensCarregados = pedido.itens.map((item, idx) => {
          const precoUnit = Number(item.preco || item.valorUnit || 0);
          const qtd = Number(item.quantidade) || 0;
          const produtoRef = produtos.find((p) => p.id === item.produtoId);
          const nomeProduto =
            (typeof item.nome === "string" && item.nome) ||
            item.produto?.nome ||
            produtoRef?.nome ||
            "Produto";

          return {
            id: item.id || Date.now() + idx,
            produtoId: item.produtoId,
            nome: nomeProduto,
            preco: precoUnit,
            valorUnit: precoUnit,
            quantidade: qtd,
            total: qtd * precoUnit,
          };
        });
        setItensPedido(itensCarregados);
      }

      // 2. Inicializa a forma de pagamento
      if (pedido.formaPagamentoId) {
        setFormaPagamento(Number(pedido.formaPagamentoId));
      } else if (typeof pedido.formaPagamento === "object" && pedido.formaPagamento?.id) {
        setFormaPagamento(Number(pedido.formaPagamento.id));
      } else if (pedido.formaPagamento) {
        const nomeOuId = typeof pedido.formaPagamento === "object" ? pedido.formaPagamento?.nome : pedido.formaPagamento;
        const encontrada = formasPagamento.find(
          (f) =>
            f.nome?.toLowerCase() === String(nomeOuId).toLowerCase() ||
            f.id === pedido.formaPagamento
        );
        if (encontrada) setFormaPagamento(encontrada.id);
      }
    }
  }, [pedido, produtos, formasPagamento]);

  // Validação em tempo real do status no servidor ao abrir o pedido
  useEffect(() => {
    let montado = true;

    async function validarStatusAoAbrir() {
      if (statusPedido !== "enviado" || !pedido?.uuid) {
        if (montado) setVerificandoStatus(false);
        return;
      }

      try {
        setVerificandoStatus(true);
        const info = await consultarStatusPedido({
          setor: "externo",
          uuid: pedido.uuid,
        });

        if (!montado) return;

        const statusFormatado = String(info?.status || "").toLowerCase();
        const estaCarregado = statusFormatado === "carregado";
        const bloqueado = info?.podeEditar === false || estaCarregado;

        if (bloqueado) {
          const mensagemBloqueio =
            info?.motivoBloqueio ||
            (estaCarregado
              ? "O pedido consta como já carregado, não é possível realizar a edição. Por favor, fale com o administrador."
              : "Este pedido não pode ser editado. Por favor, fale com o administrador.");

          Alert.alert("Pedido Bloqueado", mensagemBloqueio, [
            {
              text: "OK",
              onPress: () => navigation.goBack(),
            },
          ]);
          return;
        }
      } catch (err) {
        console.log("Erro ao checar status do pedido no servidor:", err);
        if (!montado) return;

        const msgOriginal = err.message || "";
        const ehErroConexao =
          !err.response ||
          msgOriginal.toLowerCase().includes("conexão") ||
          msgOriginal.toLowerCase().includes("servidor não respondeu") ||
          msgOriginal.toLowerCase().includes("network") ||
          msgOriginal.toLowerCase().includes("timeout");

        const titulo = ehErroConexao ? "Conexão Necessária" : "Aviso";
        const mensagem = ehErroConexao
          ? "Para editar pedidos que já foram enviados à Central, é necessário ter conexão com a internet para confirmar que a mercadoria ainda não foi carregada no caminhão. Por favor, conecte-se à internet ou fale com o administrador."
          : (msgOriginal || "Não foi possível validar o status atual do pedido no servidor.");

        Alert.alert(
          titulo,
          mensagem,
          [
            {
              text: "Voltar",
              onPress: () => navigation.goBack(),
            },
          ]
        );
      } finally {
        if (montado) setVerificandoStatus(false);
      }
    }

    validarStatusAoAbrir();

    return () => {
      montado = false;
    };
  }, [pedido?.uuid, statusPedido]);

  const qtdNumerica = parseFloat((quantidade || "0").replace(",", "."));
  const podeAdicionar = !!produtoSelecionado && qtdNumerica > 0;
  const totalGeral = itensPedido.reduce((acc, i) => acc + i.total, 0);

  // Adicionar ou incrementar produto na lista
  const adicionarItem = () => {
    if (!podeAdicionar) return;
    Keyboard.dismiss();

    const preco = parseFloat(produtoSelecionado.precoVenda || 0);

    setItensPedido((prev) => {
      const indiceExistente = prev.findIndex(
        (item) => item.produtoId === produtoSelecionado.id
      );

      if (indiceExistente !== -1) {
        // Produto já existe na lista: atualiza quantidade e total
        const atualizado = [...prev];
        const itemExistente = atualizado[indiceExistente];
        const novaQuantidade = itemExistente.quantidade + qtdNumerica;

        atualizado[indiceExistente] = {
          ...itemExistente,
          quantidade: novaQuantidade,
          total: preco * novaQuantidade,
        };

        return atualizado;
      }

      const novoProduto = produtos.find((p) => p.id === produtoSelecionado.id);
      const estoqueQuantidade = novoProduto?.estoque ?? 0;
      const estoqueNome = novoProduto?.nome ?? produtoSelecionado.nome;

      if (estoqueQuantidade < qtdNumerica) {
        Alert.alert(
          "Estoque insuficiente",
          estoqueQuantidade > 0
            ? `O produto ${estoqueNome} possui apenas ${estoqueQuantidade} unidades em estoque.`
            : `O produto ${estoqueNome} está zerado no estoque!`
        );
        return prev;
      }

      const novoItem = {
        id: Date.now(),
        produtoId: produtoSelecionado.id,
        quantidade: qtdNumerica,
        nome: produtoSelecionado.nome,
        preco,
        valorUnit: preco,
        total: preco * qtdNumerica,
      };

      return [...prev, novoItem];
    });

    setProdutoSelecionado(null);
    setProdutoQuery("");
    setQuantidade("");
  };

  // Alterar quantidade de um item existente (+ ou -)
  const alterarQuantidadeItem = (id, delta) => {
    setItensPedido((prev) => {
      return prev
        .map((item) => {
          if (item.id === id) {
            const novaQtd = item.quantidade + delta;
            if (novaQtd <= 0) return null; // Será removido
            return {
              ...item,
              quantidade: novaQtd,
              total: novaQtd * item.preco,
            };
          }
          return item;
        })
        .filter(Boolean);
    });
  };

  // Remover item
  const confirmarRemocao = (id) => {
    Alert.alert("Remover item", "Deseja remover este item do pedido?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: () => setItensPedido((prev) => prev.filter((i) => i.id !== id)),
      },
    ]);
  };

  // Confirmação antes de salvar edições
  const confirmarSalvarEdicao = () => {
    Keyboard.dismiss();

    if (!itensPedido.length) {
      Alert.alert("Aviso", "O pedido precisa ter pelo menos um produto.");
      return;
    }

    Alert.alert(
      "Confirmar Alterações",
      "Deseja realmente salvar as alterações deste pedido?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Salvar",
          onPress: executarSalvarEdicao,
        },
      ]
    );
  };

  // Salvar edições (executa a gravação em memória ou na API)
  const executarSalvarEdicao = async () => {
    if (!itensPedido.length) {
      Alert.alert("Aviso", "O pedido precisa ter pelo menos um produto.");
      return;
    }

    setSalvando(true);
    try {
      const nomeFormaPagamento =
        formasPagamento.find((f) => f.id === formaPagamento)?.nome || "";

      // 1. PEDIDO ENVIADO PARA A API -> Atualiza via Requisição PUT no backend
      if (statusPedido === "enviado") {
        // Validação adicional de segurança no momento de salvar (double check no banco)
        try {
          const info = await consultarStatusPedido({
            setor: "externo",
            uuid: pedido.uuid,
          });

          const statusFormatado = String(info?.status || "").toLowerCase();
          const estaCarregado = statusFormatado === "carregado";
          const bloqueado = info?.podeEditar === false || estaCarregado;

          if (bloqueado) {
            Alert.alert(
              "Pedido Bloqueado",
              info?.motivoBloqueio ||
                "O pedido consta como já carregado, não é possível realizar a edição. Por favor, fale com o administrador.",
              [{ text: "OK", onPress: () => navigation.goBack() }]
            );
            return;
          }
        } catch (statusError) {
          console.log("Aviso ao checar status antes de salvar:", statusError);
          Alert.alert(
            "Conexão Necessária",
            "Para salvar alterações em pedidos que já foram enviados à Central, é necessário ter conexão com a internet para confirmar que a mercadoria não foi carregada no caminhão. Verifique sua conexão e tente novamente."
          );
          return;
        }

        await editarPedidoAPI({
          setor: "externo",
          uuid: pedido.uuid,
          formaPagamentoId: formaPagamento,
          itens: itensPedido.map((item) => ({
            produtoId: item.produtoId,
            quantidade: item.quantidade,
            valorUnit: item.preco || item.valorUnit || 0,
          })),
        });

        Alert.alert("Sucesso", "Pedido atualizado com sucesso no servidor!", [
          { text: "OK", onPress: () => navigation.goBack() },
        ]);
        return;
      }

      // 2. PEDIDO EM MEMÓRIA -> Atualiza no AsyncStorage local
      const dadosPedidoAtualizado = {
        formaPagamentoId: formaPagamento,
        itens: itensPedido.map((item) => ({
          produtoId: item.produtoId,
          quantidade: item.quantidade,
          valorUnit: item.preco || item.valorUnit || 0,
        })),
      };

      const dadosPedidoListaAtualizado = {
        formaPagamento: nomeFormaPagamento,
        itens: itensPedido.map((item) => ({
          nome: item.nome,
          produtoId: item.produtoId,
          quantidade: item.quantidade,
          valorUnit: item.preco || item.valorUnit || 0,
          total: item.total,
        })),
        total: totalGeral,
      };

      await atualizarPedidoNoStorage(
        pedido.uuid,
        dadosPedidoAtualizado,
        dadosPedidoListaAtualizado
      );

      Alert.alert("Sucesso", "Pedido atualizado com sucesso na memória!", [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      console.log("Erro ao salvar edição:", error);
      const msgErro = error.message || "";
      if (
        msgErro.toLowerCase().includes("carga") ||
        msgErro.toLowerCase().includes("carregado")
      ) {
        Alert.alert(
          "Pedido Bloqueado",
          "O pedido consta como já carregado, não é possível realizar a edição. Por favor, fale com o administrador.",
          [{ text: "OK", onPress: () => navigation.goBack() }]
        );
        return;
      }

      const ehErroConexao =
        msgErro.toLowerCase().includes("conexão") ||
        msgErro.toLowerCase().includes("servidor não respondeu") ||
        msgErro.toLowerCase().includes("network") ||
        msgErro.toLowerCase().includes("timeout");

      if (ehErroConexao && statusPedido === "enviado") {
        Alert.alert(
          "Conexão Necessária",
          "Para salvar alterações em pedidos que já foram enviados à Central, é necessário ter conexão com a internet para confirmar que a mercadoria não foi carregada no caminhão. Verifique sua conexão e tente novamente."
        );
        return;
      }

      Alert.alert("Erro", msgErro || "Falha ao salvar as alterações do pedido.");
    } finally {
      setSalvando(false);
    }
  };

  const nomeCliente =
    typeof pedido?.cliente === "object"
      ? pedido.cliente?.nome
      : pedido?.cliente ?? "Cliente";

  if (verificandoStatus) {
    return (
      <SafeAreaView style={styles.containerCarregando}>
        <ActivityIndicator size="large" color="#EF3C28" />
        <Text style={styles.textoCarregando}>
          Verificando status do pedido no servidor...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: "#f2f2f2" }}>
        <View style={styles.container}>
          {/* CABEÇALHO */}
          <View style={styles.header}>
            <View style={styles.headerRow}>
              <TouchableOpacity
                style={styles.botaoVoltar}
                onPress={() => navigation.goBack()}
              >
                <Ionicons name="arrow-back" size={24} color="#222" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.titulo}>Editar Pedido</Text>
                <Text style={styles.subtitulo} numberOfLines={1}>
                  {nomeCliente}
                </Text>
              </View>
              {statusPedido === "enviado" ? (
                <View style={styles.badgeEnviado}>
                  <Ionicons name="cloud-done-outline" size={14} color="#2E9E4A" />
                  <Text style={styles.badgeTextoEnviado}>Na API</Text>
                </View>
              ) : (
                <View style={styles.badgePendente}>
                  <Ionicons name="save-outline" size={14} color="#D97706" />
                  <Text style={styles.badgeTextoPendente}>Em memória</Text>
                </View>
              )}
            </View>
          </View>

          {/* CARD DE ADICIONAR NOVO PRODUTO */}
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.card}>
              <Text style={styles.label}>Adicionar / Alterar Produto</Text>

              <TouchableOpacity
                style={styles.inputSelect}
                onPress={() => setModalVisible(true)}
              >
                <Text
                  style={
                    produtoSelecionado
                      ? styles.inputTextSelected
                      : styles.inputPlaceholder
                  }
                  numberOfLines={1}
                >
                  {produtoSelecionado ? produtoSelecionado.nome : "Selecione um produto..."}
                </Text>
                <Ionicons name="search" size={18} color="#999" />
              </TouchableOpacity>

              <View style={styles.linhaQuantidadePreco}>
                <View>
                  <Text style={styles.label}>Qtd.</Text>
                  <TextInput
                    style={styles.inputQuantidade}
                    keyboardType="numeric"
                    value={quantidade}
                    onChangeText={setQuantidade}
                    placeholder="0"
                    placeholderTextColor="#bbb"
                  />
                </View>

                <View style={{ flex: 1, alignItems: "flex-end" }}>
                  <Text style={styles.label}>Subtotal</Text>
                  <Text style={styles.subtotalValor}>
                    {podeAdicionar
                      ? formatarMoeda(
                          qtdNumerica * (produtoSelecionado?.precoVenda || 0)
                        )
                      : "R$ 0,00"}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[
                  styles.botaoAdicionar,
                  !podeAdicionar && styles.botaoDesabilitado,
                ]}
                onPress={adicionarItem}
                disabled={!podeAdicionar}
              >
                <Text style={styles.botaoTexto}>+ Adicionar ao Pedido</Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>

          {/* LISTA DE ITENS */}
          <View style={styles.listaHeaderRow}>
            <Text style={styles.listaTitulo}>Itens do Pedido ({itensPedido.length})</Text>
          </View>

          <View style={{ flex: 1, minHeight: 0 }}>
            <FlatList
              data={itensPedido}
              keyExtractor={(item) => String(item.id)}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={true}
              contentContainerStyle={
                itensPedido.length === 0
                  ? { flexGrow: 1, justifyContent: "center" }
                  : { paddingBottom: 12 }
              }
              ListEmptyComponent={
                <View style={styles.vazioContainer}>
                  <Ionicons name="cart-outline" size={40} color="#ccc" />
                  <Text style={styles.vazioTexto}>Nenhum item no pedido.</Text>
                </View>
              }
              renderItem={({ item }) => (
                <View style={styles.itemCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemNome} numberOfLines={2}>
                      {item.nome}
                    </Text>
                    <Text style={styles.itemDetalhe}>
                      {formatarMoeda(item.preco)} un. ={" "}
                      <Text style={{ fontWeight: "700", color: "#1A1A1A" }}>
                        {formatarMoeda(item.total)}
                      </Text>
                    </Text>
                  </View>

                  {/* CONTROLE DE QUANTIDADE (+ / -) */}
                  <View style={styles.controlesQtd}>
                    <TouchableOpacity
                      style={styles.botaoQtd}
                      onPress={() => alterarQuantidadeItem(item.id, -1)}
                    >
                      <Text style={styles.botaoQtdTexto}>-</Text>
                    </TouchableOpacity>

                    <Text style={styles.qtdNumero}>{item.quantidade}</Text>

                    <TouchableOpacity
                      style={styles.botaoQtd}
                      onPress={() => alterarQuantidadeItem(item.id, 1)}
                    >
                      <Text style={styles.botaoQtdTexto}>+</Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    onPress={() => confirmarRemocao(item.id)}
                    style={styles.botaoRemover}
                  >
                    <Ionicons name="trash-outline" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              )}
            />
          </View>

          {/* RODAPÉ: FORMA DE PAGAMENTO E BOTÃO SALVAR */}
          <View style={styles.footer}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total do Pedido:</Text>
              <Text style={styles.totalValor}>{formatarMoeda(totalGeral)}</Text>
            </View>

            <Text style={styles.label}>Forma de Pagamento</Text>
            <FlatList
              data={formasPagamento}
              keyExtractor={(item) => String(item.id)}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingVertical: 4, marginBottom: 8 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.opcaoPagamento,
                    formaPagamento === item.id && styles.opcaoSelecionada,
                  ]}
                  onPress={() => setFormaPagamento(item.id)}
                >
                  <Text
                    style={[
                      styles.opcaoTexto,
                      formaPagamento === item.id && { color: "#fff", fontWeight: "700" },
                    ]}
                  >
                    {item.nome}
                  </Text>
                </TouchableOpacity>
              )}
            />

            <View style={styles.containerButton}>
              <TouchableOpacity
                style={[styles.botaoAction, styles.botaoCancelar]}
                onPress={() => navigation.goBack()}
              >
                <Text style={styles.botaoTextoCancelar}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.botaoAction,
                  styles.botaoSalvar,
                  (!itensPedido.length || salvando) && styles.botaoDesabilitado,
                ]}
                disabled={!itensPedido.length || salvando}
                onPress={confirmarSalvarEdicao}
              >
                {salvando ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.botaoTexto}>Salvar Alterações</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* MODAL DE SELEÇÃO DE PRODUTO */}
        <ModalSelecionarProduto
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          produtos={produtos}
          query={produtoQuery}
          setQuery={setProdutoQuery}
          onSelecionar={(item) => {
            setProdutoSelecionado(item);
            setProdutoQuery(String(item.nome));
            setModalVisible(false);
          }}
        />
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#f2f2f2", minHeight: 0 },

  header: { marginBottom: 12 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  botaoVoltar: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  titulo: { fontSize: 18, fontWeight: "700", color: "#1A1A1A" },
  subtitulo: { fontSize: 13, color: "#6B7280", marginTop: 1 },

  badgeEnviado: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#EAF7EC",
    borderColor: "#B7E4BE",
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeTextoEnviado: {
    fontSize: 11,
    fontWeight: "700",
    color: "#2E9E4A",
  },
  badgePendente: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFFBEB",
    borderColor: "#FCD34D",
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeTextoPendente: {
    fontSize: 11,
    fontWeight: "700",
    color: "#D97706",
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },

  label: { fontSize: 12, fontWeight: "600", color: "#555", marginBottom: 4 },

  inputSelect: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "#fafafa",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  inputTextSelected: { color: "#222", fontWeight: "500", flex: 1 },
  inputPlaceholder: { color: "#999", flex: 1 },

  linhaQuantidadePreco: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginTop: 10,
    marginBottom: 4,
  },
  inputQuantidade: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    height: 44,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "700",
    backgroundColor: "#fafafa",
    width: 80,
  },
  subtotalValor: { fontSize: 16, fontWeight: "700", color: "#2e7d32" },

  botaoAdicionar: {
    marginTop: 12,
    backgroundColor: "#F15B6C",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto: { color: "#fff", fontWeight: "700", fontSize: 14 },

  listaHeaderRow: { marginBottom: 6 },
  listaTitulo: { fontSize: 13, fontWeight: "700", color: "#4A4A4A" },

  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 8,
  },
  itemNome: { fontSize: 13, fontWeight: "700", color: "#1F2937" },
  itemDetalhe: { fontSize: 12, color: "#6B7280", marginTop: 2 },

  controlesQtd: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 6,
    padding: 2,
  },
  botaoQtd: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  botaoQtdTexto: { fontSize: 16, fontWeight: "700", color: "#374151" },
  qtdNumero: {
    paddingHorizontal: 8,
    fontSize: 13,
    fontWeight: "700",
    color: "#1F2937",
    minWidth: 28,
    textAlign: "center",
  },

  botaoRemover: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: "#FEE2E2",
  },

  vazioContainer: { alignItems: "center", paddingVertical: 20, gap: 6 },
  vazioTexto: { color: "#9CA3AF", fontSize: 13 },

  footer: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 14,
    marginTop: 6,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    paddingBottom: 8,
  },
  totalLabel: { fontSize: 14, fontWeight: "600", color: "#4B5563" },
  totalValor: { fontSize: 18, fontWeight: "800", color: "#1F2937" },

  opcaoPagamento: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    marginRight: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  opcaoSelecionada: {
    backgroundColor: "#F15B6C",
    borderColor: "#F15B6C",
  },
  opcaoTexto: { fontSize: 12, color: "#4B5563", fontWeight: "500" },

  containerButton: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },
  botaoAction: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  botaoCancelar: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#D1D5DB",
  },
  botaoTextoCancelar: { color: "#4B5563", fontWeight: "700", fontSize: 14 },
  botaoSalvar: {
    backgroundColor: "#2E9E4A",
  },
  containerCarregando: {
    flex: 1,
    backgroundColor: "#F2F2F2",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  textoCarregando: {
    marginTop: 14,
    fontSize: 15,
    color: "#4A4A4A",
    fontWeight: "500",
    textAlign: "center",
  },
});
