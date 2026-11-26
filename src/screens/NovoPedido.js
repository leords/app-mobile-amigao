import React, { useState } from "react";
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
import { useNavigation, useRoute } from "@react-navigation/native";
import { GpsCliente } from "../utils/GeradorGPSCliente";
import {
  adicionarStorage,
  buscarStorage,
  salvarStorage,
} from "../storage/ControladorStorage";
import ModalSelecionarProduto from "../components/ModalSelecionarProduto";
import { gerarPedidoId, gerarUUID } from "../utils/Uid";
import { usarProdutos } from "../context/ProdutosContext";
import { useAuth } from "../context/AuthContext";
import { formatarMoeda } from "../utils/formatarMoeda";
import { usarFormasPagamento } from "../context/FormasPagamentosContext";
import { testeConexao } from "../services/TesteConexao";
import { criarPedidoExterno } from "../API/criarPedidoExterno";



export default function Pedido() {
  // Estados
  const [produtoSelecionado, setProdutoSelecionado] = useState(null);
  const [produtoQuery, setProdutoQuery] = useState("");
  const [quantidade, setQuantidade] = useState("");
  const [itensPedido, setItensPedido] = useState([]);
  const [formaPagamento, setFormaPagamento] = useState(1); // INICIA COMO A VISTA
  const [modalVisible, setModalVisible] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const navigation = useNavigation();
  const route = useRoute();

  // Hook
  const { user } = useAuth();
  const { cliente } = route.params;
  const { produtos, carregandoProdutos, atualizarProdutos } = usarProdutos();
  const { formasPagamento } = usarFormasPagamento(); 

  const qtdNumerica = parseFloat((quantidade || "0").replace(",", "."));
  const podeAdicionar = !!produtoSelecionado && qtdNumerica > 0;
  const totalGeral = itensPedido.reduce((acc, i) => acc + i.total, 0);


  const adicionarItem = () => {
    if (!podeAdicionar) return;
    Keyboard.dismiss();

    const preco = parseFloat(produtoSelecionado.precoVenda);

    setItensPedido((prev) => {
      const indiceExistente = prev.findIndex(
        (item) => item.produtoId === produtoSelecionado.id
      );

      if (indiceExistente !== -1) {
        // Produto já existe: soma a quantidade e recalcula o total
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

      const novoProduto = produtos.find(produto => produto.id === produtoSelecionado.id);

      // Pegando quantidade e nome do produto a ser adicionado
      const estoqueProdutoQuantidade = novoProduto?.estoque ?? 0
      const estoqueProdutoNome = novoProduto?.nome ?? produtoSelecionado.nome

      // validando a quantidade digitada VS quantidade em estoque
      if(estoqueProdutoQuantidade < qtdNumerica) {
        Alert.alert(
          estoqueProdutoQuantidade > 0 
          ? `Produto ${estoqueProdutoNome} possui apenas ${estoqueProdutoQuantidade} unidades em estoque` 
          : `Produto ${estoqueProdutoQuantidade} está zerado no estoque!`
        );

        return prev
      }
      
      const novoItem = {
        id: Date.now(), // serve para controlar o item no array. (remover)
        produtoId: produtoSelecionado.id,
        quantidade: qtdNumerica,
        nome: produtoSelecionado.nome,
        preco,
        total: preco * qtdNumerica,
      };

      return [...prev, novoItem];
    });

    setProdutoSelecionado(null);
    setProdutoQuery("");
    setQuantidade("");
  };

  const confirmarRemocao = (id) => {
    Alert.alert("Remover item", "Deseja remover este item do pedido?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Remover", style: "destructive", onPress: () => removerItem(id) },
    ]);
  };

  const removerItem = (id) => {
    setItensPedido((prev) => prev.filter((item) => item.id !== id));
  };

  const salvarPedido = async () => {
    
    if (!itensPedido.length) {
      Alert.alert("Pedido vazio", "Adicione pelo menos um produto ao pedido.");
      return;
    }

    setSalvando(true);
    try {
      
      // validando a existencia de cliente.id
      if (!cliente.id) return;

      const pedidoUuid = gerarUUID();
      const dataAgora = Date.now();

      // Criando a estrutura técnica do pedido para enviar via req
      const pedido = {
        uuid: pedidoUuid,
        data: dataAgora,
        clienteId: cliente.id,
        formaPagamentoId: formaPagamento,
        vendedor: cliente.vendedor,
        usuarioId: user.id,
        itens: itensPedido.map((item) => ({
          produtoId: item.produtoId,
          quantidade: item.quantidade,
          valorUnit: item.preco || 0,
        })),
      };

      // Validando o objeto
      if (
        !pedido.data ||
        !pedido.clienteId ||
        !pedido.formaPagamentoId ||
        !pedido.vendedor ||
        !pedido.usuarioId ||
        pedido.itens.length === 0
      ) {
        Alert.alert("Atenção", "Dados do pedido incompletos.");
        return;
      }

      // Criando estrutura amigável para listar pedidos no app
      const pedidoParaLista = {
        uuid: pedidoUuid,
        data: dataAgora,
        status: "pendente",
        clienteId: cliente.id,
        cliente: cliente.nome || "",
        clienteCnpj: cliente.cnpj || "",
        formaPagamento: formasPagamento.find((forma) => forma.id === formaPagamento)?.nome,
        vendedor: user.nome,
        itens: itensPedido.map((item) => ({
          nome: item.nome,
          produtoId: item.produtoId,
          quantidade: item.quantidade,
          valorUnit: item.preco,
          total: item.total,
        })),
        total: totalGeral || 0,
      };

      // 1. Grava no storage local antes de qualquer requisição de rede (Offline-First)
      await adicionarStorage("@pedidos", pedido);
      await adicionarStorage("@pedidoParaLista", pedidoParaLista);

      // Função que coleta as coords e salva no storage em background
      GpsCliente(pedido).catch((e) =>
        console.log("Erro no envio de GPS (background):", e)
      );

      // 2. Se houver conexão com a internet, tenta sincronizar imediatamente com a central
      let enviadoOnline = false;
      try {
        const temInternet = await testeConexao().catch(() => false);

        if (temInternet) {
          const retornoAPI = await criarPedidoExterno([pedido]);
          const enviadoComSucesso =
            Array.isArray(retornoAPI?.enviados) &&
            retornoAPI.enviados.some((p) => p.uuid === pedidoUuid);

          if (enviadoComSucesso) {
            enviadoOnline = true;

            // Remove de @pedidos para não duplicar na Descarga
            const pedidosAtuais = (await buscarStorage("@pedidos")) || [];
            const pedidosRestantes = pedidosAtuais.filter((p) => p.uuid !== pedidoUuid);
            await salvarStorage("@pedidos", pedidosRestantes);

            // Atualiza status para 'enviado' no @pedidoParaLista
            const listaAtuais = (await buscarStorage("@pedidoParaLista")) || [];
            const listaAtualizada = listaAtuais.map((p) =>
              p.uuid === pedidoUuid ? { ...p, status: "enviado" } : p
            );
            await salvarStorage("@pedidoParaLista", listaAtualizada);

            // Atualiza produtos/estoque em background
            if (typeof atualizarProdutos === "function") {
              atualizarProdutos().catch(() => {});
            }
          }
        } else {
          console.log(
            "Sem internet no momento: pedido salvo no storage (@pedidos) para descarga."
          );
        }
      } catch (errEnvio) {
        console.log(
          "Aviso: Pedido salvo apenas localmente (modo offline ou conexão oscilou):",
          errEnvio.message
        );
      }

      if (enviadoOnline) {
        Alert.alert("Sucesso", "Pedido enviado com sucesso para a central!", [
          { text: "OK", onPress: () => navigation.navigate("Client") },
        ]);
      } else {
        Alert.alert(
          "Pedido Salvo",
          "Pedido salvo no dispositivo (offline). Ele está seguro e será sincronizado na Descarga.",
          [{ text: "OK", onPress: () => navigation.navigate("Client") }]
        );
      }

    } catch (e) {
      Alert.alert("Erro", "Não foi possível salvar o pedido. Tente novamente.");
      console.log(e);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={80}
    >
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.container}>
          {/* CABEÇALHO + FORMULÁRIO (fecham teclado ao tocar fora dos inputs) */}
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View>
              {/* CABEÇALHO */}
              <View style={styles.header}>
                <Text style={styles.titulo}>{cliente.nome}</Text>
                <Text style={styles.subtitulo}>Vendedor: {cliente.vendedor}</Text>
              </View>

              {/* FORMULÁRIO DE ADIÇÃO */}
              <View style={styles.card}>
                <Text style={styles.label}>Produto</Text>
                <TouchableOpacity
                  onPress={() => setModalVisible(true)}
                  style={styles.inputSelect}
                  disabled={carregandoProdutos}
                >
                  <Text style={produtoSelecionado ? styles.inputTextSelected : styles.inputPlaceholder}>
                    {carregandoProdutos
                      ? "Carregando produtos..."
                      : produtoSelecionado
                      ? produtoSelecionado.nome
                      : "Toque para selecionar um produto"}
                  </Text>
                  {carregandoProdutos && <ActivityIndicator size="small" />}
                </TouchableOpacity>

                <View style={styles.linhaQuantidadePreco}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Quantidade</Text>
                    <TextInput
                      keyboardType="numeric"
                      style={styles.inputQuantidade}
                      placeholder="0"
                      placeholderTextColor="#aaa"
                      value={quantidade}
                      onChangeText={setQuantidade}
                    />
                  </View>

                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <Text style={styles.label}>Subtotal</Text>
                    <Text style={styles.subtotalValor}>
                      {podeAdicionar
                        ? formatarMoeda(qtdNumerica * (produtoSelecionado?.precoVenda || 0))
                        : "R$ 0,00"}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.botaoAdicionar, !podeAdicionar && styles.botaoDesabilitado]}
                  onPress={adicionarItem}
                  disabled={!podeAdicionar}
                >
                  <Text style={styles.botaoTexto}>+ Adicionar Produto</Text>
                </TouchableOpacity>
              </View>

              {/* LISTA DE ITENS - HEADER */}
              <View style={styles.listaHeaderRow}>
                <Text style={styles.listaTitulo}>Itens do pedido</Text>
              </View>
            </View>
          </TouchableWithoutFeedback>

          {/* LISTA DE PRODUTOS - área com scroll livre, sem TouchableWithoutFeedback por cima */}
          <View style={{ flex: 1, minHeight: 0 }}>
            <FlatList
              data={itensPedido}
              keyExtractor={(item) => String(item.id)}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={true}
              contentContainerStyle={
                itensPedido.length === 0
                  ? { flexGrow: 1, justifyContent: "center" }
                  : { paddingBottom: 12 }
              }
              style={{ flex: 1 }}
              ListEmptyComponent={
                <View style={styles.vazioContainer}>
                  <Text style={styles.vazioTexto}>Nenhum item adicionado ainda.</Text>
                </View>
              }
              renderItem={({ item }) => (
                <View style={styles.itemCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemNome}>{item.nome}</Text>
                    <Text style={styles.itemDetalhe}>
                      {item.quantidade} x {formatarMoeda(item.preco)} = {formatarMoeda(item.total)}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => confirmarRemocao(item.id)} style={styles.botaoRemover}>
                    <Text style={styles.botaoRemoverTexto}>✕</Text>
                  </TouchableOpacity>
                </View>
              )}
            />
          </View>

          {/* RODAPÉ FIXO */}
          <View style={styles.footer}>
            <Text style={styles.total}>Total: {formatarMoeda(totalGeral)}</Text>

            <Text style={styles.label}>Forma de Pagamento</Text>
            <FlatList
              data={formasPagamento}
              keyExtractor={(item) => item.id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingVertical: 4 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.opcaoPagamento, formaPagamento === item.id && styles.opcaoSelecionada]}
                  onPress={() => setFormaPagamento(item.id)}
                >
                  <Text
                    style={[
                      styles.opcaoTexto,
                      formaPagamento === item.id && { color: "#fff" },
                    ]}
                  >
                    {item.nome}
                  </Text>
                </TouchableOpacity>
              )}
            />

            <View style={styles.containerButton}>
              <TouchableOpacity
                style={[styles.botaoCondition, styles.botaoCancelar]}
                onPress={() =>
                  Alert.alert("Cancelar pedido", "Deseja cancelar e sair sem salvar?", [
                    { text: "Não", style: "cancel" },
                    { text: "Sim", onPress: () => navigation.navigate("Client") },
                  ])
                }
              >
                <Text style={styles.botaoTexto}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.botaoCondition,
                  styles.botaoSalvar,
                  (!itensPedido.length || salvando) && styles.botaoDesabilitado,
                ]}
                disabled={!itensPedido.length || salvando}
                onPress={() =>
                  Alert.alert("Salvar pedido", "Confirma o salvamento deste pedido?", [
                    { text: "Não", style: "cancel" },
                    { text: "Sim", onPress: salvarPedido },
                  ])
                }
              >
                {salvando ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.botaoTexto}>Salvar Pedido</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>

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
  titulo: { fontSize: 20, fontWeight: "700", color: "#222" },
  subtitulo: { fontSize: 13, color: "#666", marginTop: 2 },

  card: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 14,
    marginBottom: 14,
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
    paddingVertical: 14,
    backgroundColor: "#fafafa",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  inputTextSelected: { color: "#222", fontWeight: "500" },
  inputPlaceholder: { color: "#999" },

  linhaQuantidadePreco: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginTop: 12,
    marginBottom: 4,
  },
  inputQuantidade: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    height: 48,
    textAlign: "center",
    fontSize: 22,
    fontWeight: "700",
    backgroundColor: "#fafafa",
    width: 90,
  },
  subtotalValor: { fontSize: 18, fontWeight: "700", color: "#2e7d32" },

  botaoAdicionar: {
    backgroundColor: "#1976d2",
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 14,
    alignItems: "center",
  },
  botaoDesabilitado: { opacity: 0.4 },

  listaHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  listaTitulo: { fontSize: 14, fontWeight: "700", color: "#333" },
  listaContador: { fontSize: 12, color: "#888" },

  vazioContainer: { paddingVertical: 24, alignItems: "center" },
  vazioTexto: { color: "#999" },

  itemCard: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  itemNome: { fontWeight: "600", color: "#222", marginBottom: 2 },
  itemDetalhe: { fontSize: 12, color: "#666" },

  botaoRemover: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#ffebee",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },
  botaoRemoverTexto: { color: "#d32f2f", fontWeight: "700" },

  footer: {
    borderTopWidth: 1,
    borderColor: "#e0e0e0",
    paddingTop: 10,
    marginTop: 6,
  },
  total: { fontSize: 18, fontWeight: "700", textAlign: "center", marginBottom: 8, color: "#222" },

  opcaoPagamento: {
    alignItems: "center",
    justifyContent: "center",
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#ccc",
    backgroundColor: "#fff",
    marginRight: 8,
  },
  opcaoSelecionada: { backgroundColor: "#4caf50", borderColor: "#4caf50" },
  opcaoTexto: { color: "#333", fontWeight: "600", fontSize: 12 },

  containerButton: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    gap: 10,
  },
  botaoCondition: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  botaoCancelar: { backgroundColor: "#e53935" },
  botaoSalvar: { backgroundColor: "#2e7d32" },
  botaoTexto: { color: "#fff", fontWeight: "700" },
});
