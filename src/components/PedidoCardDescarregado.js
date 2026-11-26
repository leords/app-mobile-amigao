import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import FontAwesome5 from "@expo/vector-icons/FontAwesome5";
import { dataHoraFormatada } from "../utils/Data";
import { usarProdutos } from "../context/ProdutosContext";
import { usarClientes } from "../context/ClientesContext";
import * as Progress from "react-native-progress"; // 🐛 import que faltava para o Progress.CircleSnail
import { useRef, useMemo } from "react"; // 🆕 useRef para controlar o Swipeable
import { Swipeable } from "react-native-gesture-handler"; // 🆕 import do Swipeable

// Formata CNPJ ou CPF para exibição amigável
const formatarDocumentoCliente = (doc) => {
  if (!doc) return "";
  const limpo = String(doc).replace(/\D/g, "");
  if (limpo.length === 14) {
    return `CNPJ: ${limpo.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}`;
  }
  if (limpo.length === 11) {
    return `CPF: ${limpo.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4")}`;
  }
  const str = String(doc).trim();
  if (!str) return "";
  if (str.toUpperCase().startsWith("CNPJ:") || str.toUpperCase().startsWith("CPF:")) {
    return str;
  }
  return limpo.length > 11 ? `CNPJ: ${str}` : `CPF: ${str}`;
};

export default function PedidoCardDescarregado({
  pedido,
  index,
  refs,
  baixarImagem,
  apagarPedido, // 🆕 nova prop, precisa ser passada pela tela pai
  onEditar,     // 🆕 nova prop, precisa ser passada pela tela pai
}) {

  const { produtos, carregandoProdutos } = usarProdutos();
  const { clientes } = usarClientes();

  // Resolução inteligente do CNPJ/CPF do cliente
  const documentoCliente = useMemo(() => {
    if (typeof pedido.cliente === "object" && pedido.cliente?.cnpj) {
      return formatarDocumentoCliente(pedido.cliente.cnpj);
    }
    if (pedido.clienteCnpj) {
      return formatarDocumentoCliente(pedido.clienteCnpj);
    }
    if (pedido.cnpj && pedido.cnpj !== "41.836.758/0001-41") {
      return formatarDocumentoCliente(pedido.cnpj);
    }

    const nomeOuId = typeof pedido.cliente === "object" ? pedido.cliente?.nome : pedido.cliente;
    const idCliente = pedido.clienteId || (typeof pedido.cliente === "object" ? pedido.cliente?.id : null);

    const clienteEncontrado = clientes?.find((c) => {
      if (idCliente && c.id === idCliente) return true;
      if (
        nomeOuId &&
        typeof c.nome === "string" &&
        c.nome.trim().toLowerCase() === String(nomeOuId).trim().toLowerCase()
      ) {
        return true;
      }
      return false;
    });

    return clienteEncontrado?.cnpj ? formatarDocumentoCliente(clienteEncontrado.cnpj) : "";
  }, [pedido, clientes]);

  const nomeCliente =
    typeof pedido.cliente === "object"
      ? pedido.cliente?.nome
      : (pedido.cliente ?? "Desconhecido");

  const nomeVendedor =
    typeof pedido.cliente === "object"
      ? pedido.cliente?.vendedor
      : (pedido.vendedor?.nome ?? pedido.vendedor ?? "Desconhecido");

  // 🆕 ref para controlar o Swipeable deste card
  const swipeableRef = useRef(null);

  // 🆕 fecha o swipe após clicar em uma ação
  const fecharSwipe = () => {
    swipeableRef.current?.close();
  };

  // 🆕 renderiza os botões Editar/Apagar que aparecem ao arrastar o card para a esquerda
  const renderRightActions = () => (
    <View style={styles.acoesSwipeContainer}>
      <TouchableOpacity
        style={[styles.botaoSwipe, styles.botaoEditar]}
        onPress={() => {
          fecharSwipe();
          onEditar?.(pedido);
        }}
      >
        <FontAwesome5 name="edit" size={18} color="#fff" />
        <Text style={styles.textoBotaoSwipe}>Editar</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.botaoSwipe, styles.botaoApagar]}
        onPress={() => {
          fecharSwipe();
          Alert.alert(
            "Confirmar Apagar",
            "Deseja realmente apagar pedido?",
            [
              { text: "Não", style: "cancel" },
              { text: "Sim", onPress: () => apagarPedido?.(index) },
            ]
          );
        }}
      >
        <FontAwesome5 name="trash-alt" size={18} color="#fff" />
        <Text style={styles.textoBotaoSwipe}>Apagar</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    // 🆕 Swipeable envolvendo o card, revela as ações ao arrastar para a esquerda
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      overshootRight={false}
      friction={2}
    >
      <View
        ref={(el) => (refs.current[index] = el)}
        collapsable={false}
        style={styles.pedidoBox}
      >
        {carregandoProdutos &&
          <View style={styles.loadingContainer}>{/* 🐛 corrigido: era "estilos.loadingContainer" */}
            <Progress.CircleSnail size={40} color={["#F15B6C"]} />
            <Text style={styles.loadingTexto}>Carregando produtos...</Text>
          </View>
        }

        {/* Área clicável do card para abrir a tela de edição */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => onEditar?.(pedido)}
        >
          <View style={styles.pedidoHeader}>
            <Text style={styles.numeroPedido}>{dataHoraFormatada(pedido.data)}</Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <FontAwesome5 name="edit" size={12} color="#9A9A9A" style={{ marginRight: 6 }} />
              <Text style={styles.numeroPedido}>Nº: {index + 1}</Text>
            </View>
          </View>

          <Text style={styles.tituloNota}>CÓPIA DE NOTA DE PEDIDO</Text>
          <Text style={styles.nomeEmpresa}>
            AMIGAO DISTRIBUIDORA DE BEBIDAS LTDA
          </Text>
          <Text style={styles.cnpj}>CNPJ: 41.836.758/0001-41</Text>
          <Text style={styles.endereco}>
            R. Pastor George Weger, 120 - Centro, Canoinhas - SC, 89460-144
          </Text>

          <View style={styles.titulosColunas}>
            <Text style={styles.colunaLabel}>Destinatário/Remetente</Text>
            <Text style={styles.colunaLabel}>Vendedor</Text>
          </View>

          <View style={styles.infoColunas}>
            <View style={styles.infoColunaBloco}>
              <Text style={styles.infoColunaTexto}>{nomeCliente}</Text>
              {documentoCliente ? (
                <Text style={styles.infoColunaDocumento}>{documentoCliente}</Text>
              ) : null}
            </View>
            <View style={styles.infoColunaBlocoDireita}>
              <Text style={styles.infoColunaTexto}>{nomeVendedor}</Text>
            </View>
          </View>

          <View style={styles.tabelaTitulos}>
            <Text style={styles.colunaTitulo}>QTD</Text>
            <Text style={styles.colunaTitulo}>PRODUTO</Text>
            <Text style={styles.colunaTitulo}>R$ UND</Text>
            <Text style={styles.colunaTitulo}>TOTAL</Text>
          </View>

          {Array.isArray(pedido.itens) &&
            pedido.itens.map((item, i) => (
              <View key={i} style={styles.itemLinha}>
                <Text style={styles.itemQtd}>{item.quantidade}</Text>
                <Text style={styles.itemNome}>
                  {typeof item.nome === "string" && item.nome
                    ? item.nome
                    : produtos.find(produto => produto.id === item.id || produto.id === item.produtoId)?.nome || "Produto"}
                </Text>
                <Text style={styles.itemPreco}>R$ {Number(item.valorUnit || item.preco || 0).toFixed(2)}</Text>
                <Text style={styles.itemTotal}>R$ {Number((item.quantidade || 0) * (item.valorUnit || item.preco || 0)).toFixed(2)}</Text>
              </View>
            ))}

          <View style={styles.resumoPedido}>
            <Text style={styles.resumoTexto}>
              PAGAMENTO:{" "}
              {typeof pedido.formaPagamento === "object"
                ? pedido.formaPagamento?.nome ?? "Não informado"
                : pedido.formaPagamento ?? "Não informado"}
            </Text>
            <Text style={styles.resumoTexto}>
              TOTAL: R$ {Number(pedido.total || 0).toFixed(2)}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.acoesPedido}>
          <TouchableOpacity onPress={() => baixarImagem(index)}>
            <FontAwesome5 name="file-download" size={21} color="green" />
          </TouchableOpacity>
        </View>

      </View>
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    padding: 10,
  },
  pedidoBox: {
    marginBottom: 24,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#cccbcb",
    padding: 10,
    backgroundColor: "white",
  },
  pedidoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    marginBottom: 30,
  },
  numeroPedido: {
    fontSize: 12,
    textAlign: "right",
    color: "#494747",
  },
  tituloNota: {
    textAlign: "center",
    fontSize: 15,
    fontWeight: "bold",
    color: "#494747",
    marginBottom: 4,
  },
  nomeEmpresa: {
    textAlign: "center",
    fontSize: 14,
    color: "#494747",
  },
  cnpj: {
    textAlign: "center",
    fontSize: 12,
    color: "#494747",
  },
  endereco: {
    textAlign: "center",
    fontSize: 10,
    color: "#494646",
    marginTop: 10,
    borderBottomWidth: 1,
    paddingBottom: 20,
    borderColor: "#cccbcb",
  },
  titulosColunas: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  infoColunas: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderColor: "#cccbcb",
    marginBottom: 10,
  },
  infoColunaBloco: {
    flex: 1,
    marginHorizontal: 5,
    marginBottom: 10,
  },
  infoColunaBlocoDireita: {
    flex: 1,
    marginHorizontal: 5,
    marginBottom: 10,
    alignItems: "flex-end",
  },
  infoColunaTexto: {
    fontSize: 12,
    fontWeight: "500",
    color: "#212529",
  },
  infoColunaDocumento: {
    fontSize: 11,
    fontWeight: "500",
    color: "#555555",
    marginTop: 2,
  },
  colunaLabel: {
    fontSize: 10,
    marginVertical: 10,
    marginHorizontal: 5,
    color: "#494646",
  },
  infoColuna: {
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 10,
    marginHorizontal: 5,
  },
  tabelaTitulos: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 2,
    marginBottom: 10,
  },
  colunaTitulo: {
    fontSize: 8,
    paddingHorizontal: 5,
    color: "#494646",
  },
  itemLinha: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: 10,
    width: "100%",
    gap: 12,
  },
  itemQtd: {
    fontSize: 12,
    width: "10%",
    color: "#494747",
  },
  itemNome: {
    fontSize: 12,
    width: "35%",
    color: "#494747",
  },
  itemPreco: {
    fontSize: 12,
    width: "18%",
    textAlign: "right",
    color: "#494747",
  },
  itemTotal: {
    fontSize: 12,
    width: "22%",
    textAlign: "right",
    color: "#494747",
  },
  resumoPedido: {
    marginTop: 20,
    marginBottom: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 5,
    borderTopWidth: 1,
    borderColor: "#cccbcb",
    paddingTop: 10,
  },
  resumoTexto: {
    fontSize: 12,
    color: "#494747",
  },
  acoesPedido: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 5,
    paddingBottom: 5,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingTexto: { // 🐛 estilo que faltava para o Text dentro do loading
    marginTop: 8,
    fontSize: 12,
    color: "#494747",
  },

  // 🆕 Container das ações de swipe (Editar/Apagar empilhados)
  acoesSwipeContainer: {
    flexDirection: "column",
    justifyContent: "space-between",
    width: 80,
    marginBottom: 24, // alinha com o marginBottom do pedidoBox
  },
  // 🆕 Estilo base de cada botão de ação
  botaoSwipe: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
    marginLeft: 6,
    marginVertical: 2,
  },
  // 🆕 Cor do botão Editar
  botaoEditar: {
    backgroundColor: "#3498db",
  },
  // 🆕 Cor do botão Apagar
  botaoApagar: {
    backgroundColor: "#e74c3c",
  },
  // 🆕 Texto dentro dos botões de swipe
  textoBotaoSwipe: {
    color: "#fff",
    fontSize: 11,
    marginTop: 2,
  },
});
