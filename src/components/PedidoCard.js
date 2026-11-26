import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import FontAwesome5 from "@expo/vector-icons/FontAwesome5";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Ionicons } from "@expo/vector-icons";
import { dataHoraFormatada } from "../utils/Data";
import { usarProdutos } from "../context/ProdutosContext";
import { usarClientes } from "../context/ClientesContext";
import { useNavigation } from "@react-navigation/native";
import { testeConexao } from "../services/TesteConexao";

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

// Componente exportado como Reac.memo, evita que o mesmo
// seja re-renderizado caso não haja nenhuma alteração em suas props.

export default function PedidoCard({
  pedido,
  index,
  refs,
  baixarImagem,
  apagarPedido,
  pedidosAPI = [], // lista opcional de pedidos retornados da API
}) {
  const navigation = useNavigation();
  const { produtos } = usarProdutos();
  const { clientes } = usarClientes();

  // Resolução inteligente do CNPJ/CPF do cliente:
  // 1. Objeto pedido.cliente (se vindo da API)
  // 2. Campo pedido.clienteCnpj / pedido.cnpj
  // 3. Fallback no cache local de clientes (usarClientes)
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
    typeof pedido.vendedor === "object"
      ? pedido.vendedor?.nome
      : (pedido.vendedor ?? "Desconhecido");

  // Validação entre a lista da API e a salva em memória:
  // 1. Se o pedido tem status 'enviado' ou 'descarregado'
  // 2. Ou se o UUID/ID do pedido existe na lista retornada pela API
  const foiEnviadoParaAPI =
    pedido?.status === "enviado" ||
    pedido?.status === "descarregado" ||
    (Array.isArray(pedidosAPI) &&
      pedidosAPI.some(
        (p) =>
          (p?.uuid && pedido?.uuid && p.uuid === pedido.uuid) ||
          (p?.id && pedido?.id && p.id === pedido.id)
      ));

  const statusPedido = foiEnviadoParaAPI ? "enviado" : (pedido?.status || "digitado");

  return (
    <View
      ref={(el) => (refs.current[index] = el)}
      collapsable={false}
      style={styles.pedidoBox}
    >
      {/* Área clicável do card para abrir a tela de edição */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={async () => {
          const statusFormatado = String(pedido?.status || pedido?.statusBanco || "").toLowerCase();
          if (statusFormatado === "carregado" || pedido?.cargaId) {
            Alert.alert(
              "Pedido Bloqueado",
              "O pedido consta como já carregado, não é possível realizar a edição. Por favor, fale com o administrador."
            );
            return;
          }

          // Abordagem A: Pedidos já enviados à Central exigem conexão com a internet
          if (statusPedido === "enviado") {
            const online = await testeConexao();
            if (!online) {
              Alert.alert(
                "Conexão Necessária",
                "Para editar pedidos que já foram enviados à Central, é necessário ter conexão com a internet para confirmar que a mercadoria ainda não foi carregada no caminhão. Por favor, conecte-se à internet ou fale com o administrador."
              );
              return;
            }
          }

          Alert.alert(
            "Editar Pedido",
            "Deseja realmente editar este pedido?",
            [
              { text: "Cancelar", style: "cancel" },
              {
                text: "Editar",
                onPress: () => navigation.navigate("EditarPedido", { pedido, statusPedido }),
              },
            ]
          );
        }}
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
            {/* quantidade */}
            <Text style={styles.itemQtd}>{item.quantidade}</Text>

            {/* produto - busca pelo id ou nome */}
            <Text style={styles.itemNome}>
              {typeof item.nome === "string" && item.nome
                ? item.nome
                : item.produto?.nome ||
                  produtos.find((p) => p.id === item.produtoId)?.nome ||
                  "Produto"}
            </Text>
            
            <Text style={styles.itemPreco}>R$ {item.valorUnit ? item.valorUnit.toFixed(2) : "0.00"}</Text>
            {/* 🐛 corrigido: era item.total, o campo certo é item.valorTotal */}
            <Text style={styles.itemTotal}>R$ {((item.quantidade || 0) * (item.valorUnit || 0)).toFixed(2)}</Text> 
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
            TOTAL: R$ {typeof pedido.total === "number" ? pedido.total.toFixed(2) : (Number(pedido.total) || 0).toFixed(2)}
          </Text>
        </View>
      </TouchableOpacity>

      <View style={styles.acoesPedido}>
        {statusPedido === "enviado" ? (
          /* Pedido enviado para a API: badge verde com cloud-done */
          <View style={styles.badgeEnviado}>
            <Ionicons name="cloud-done" size={17} color="#198754" />
            <Text style={styles.textoBadgeEnviado}>Enviado à Central</Text>
          </View>
        ) : (
          /* Pedido em memória: badge laranja com cloud-offline + botão de apagar */
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={styles.badgePendente}>
              <Ionicons name="cloud-offline" size={16} color="#FD7E14" />
              <Text style={styles.textoBadgePendente}>Salvo no Aparelho</Text>
            </View>

            <TouchableOpacity
              onPress={() => {
                Alert.alert(
                  "Confirmar Apagar",
                  "Deseja realmente apagar pedido?",
                  [
                    { text: "Não", style: "cancel" },
                    { text: "Sim", onPress: () => apagarPedido(pedido.uuid || index) },
                  ]
                );
              }}
              style={styles.botaoLixeira}
            >
              <FontAwesome name="trash-o" size={20} color="#DC3545" />
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity onPress={() => baixarImagem(index)}>
          <FontAwesome5 name="file-download" size={21} color="#198754" />
        </TouchableOpacity>
      </View>
    </View>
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
    alignItems: "center",
    paddingHorizontal: 5,
    paddingBottom: 5,
  },
  badgeEnviado: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 5,
  },
  textoBadgeEnviado: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#198754",
  },
  badgePendente: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF3E0",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 5,
  },
  textoBadgePendente: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#FD7E14",
  },
  botaoLixeira: {
    padding: 4,
  },
});


