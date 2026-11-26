import { useEffect, useState, useRef, useCallback } from "react";
import { Alert, ScrollView, StyleSheet, View, Text } from "react-native";
import Cabecalho from "../components/Cabecalho";
import { PermissaoAcessoGaleria } from "../services/PermissaoAcessoGaleria";
import { buscarPedidos } from "../API/buscarPedidos";
import { useAuth } from "../context/AuthContext";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import PedidoCardDescarregado from "../components/PedidoCardDescarregado";
import { cancelarPedido } from "../API/cancelarPedido";
import { salvarStorage } from "../storage/ControladorStorage";
import { obterFiltroVendedor } from "../utils/permissoes";
import { testeConexao } from "../services/TesteConexao";

export default function ListaPedidoDescarregados() {
  const navigation = useNavigation();
  const [pedidos, setPedidos] = useState([]);
  const [atualizar, setAtualizar] = useState(0);
  const imagem = require("../assets/logo.png");
  const [carregar, setCarregar] = useState(false);

  const { user } = useAuth();

  const vendedor = obterFiltroVendedor(user);

  const hoje = new Date();
  const dataHoje = [
      hoje.getFullYear(),
      String(hoje.getMonth() + 1).padStart(2, "0"),
      String(hoje.getDate()).padStart(2, "0")
  ].join("-");

  // Carrega os pedidos da API ao focar na tela ou atualizar
  useFocusEffect(
    useCallback(() => {
      async function carregarPedidos() {
        const pedidosAPI = await buscarPedidos({
          setor: 'externo', 
          dataInicio: dataHoje, 
          dataFim: dataHoje, 
          vendedor
        });
        if(pedidosAPI) {
          setPedidos(pedidosAPI);
          await salvarStorage("@pedidoParaLista", pedidosAPI);
        }
      }

      carregarPedidos();
    }, [atualizar])
  );

  const referencias = useRef([]); // array de refs para os pedidos

  const baixarImagem = async (indice) => {
    const refView = referencias.current[indice];
    await PermissaoAcessoGaleria(refView);
  };

  const apagarPedido = async (uuid) => {
    setCarregar(true);
    try {
      const pedido = await cancelarPedido(uuid);
      console.log(pedido.mensagem);

      const pedidosAPI = await buscarPedidos({
        setor: 'externo', 
        dataInicio: dataHoje, 
        dataFim: dataHoje, 
        vendedor
      });

      if(pedidosAPI) {
        setPedidos(pedidosAPI);
        await salvarStorage("@pedidoParaLista", pedidosAPI);
      }
      
    } catch (error) {
      console.log('error: ', error);
    } finally {
      setCarregar(false);
    }
  };

  // Navega para a tela de edição do pedido já enviado para a API
  const editarPedidoDescarregado = async (pedido) => {
    const statusFormatado = String(pedido?.status || "").toLowerCase();
    if (statusFormatado === "carregado" || pedido?.cargaId) {
      Alert.alert(
        "Pedido Bloqueado",
        "O pedido consta como já carregado, não é possível realizar a edição. Por favor, fale com o administrador."
      );
      return;
    }

    // Abordagem A: Pedidos já descarregados/enviados exigem conexão com a internet
    const online = await testeConexao();
    if (!online) {
      Alert.alert(
        "Conexão Necessária",
        "Para editar pedidos que já foram enviados à Central, é necessário ter conexão com a internet para confirmar que a mercadoria ainda não foi carregada no caminhão. Por favor, conecte-se à internet ou fale com o administrador."
      );
      return;
    }

    Alert.alert(
      "Editar Pedido",
      "Deseja realmente editar este pedido?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Editar",
          onPress: () => navigation.navigate("EditarPedido", { pedido, statusPedido: "enviado" }),
        },
      ]
    );
  };

  return (
    <View style={estilos.container}>
      <Cabecalho
        onPress={() => setAtualizar((prev) => prev + 1)}
        icone={"reload"}
        descriptionIcone={"Atualizar"}
        image={imagem}
      />

      {pedidos.length > 0 ? (
        // Lista de pedidos
        <ScrollView style={estilos.containerScroll}>
          {pedidos.map((pedido, indice) => {
            try {
              return (
                <PedidoCardDescarregado
                  key={pedido.uuid}
                  pedido={pedido}
                  index={indice}
                  refs={referencias}
                  baixarImagem={baixarImagem}
                  apagarPedido={() => apagarPedido(pedido.uuid)}
                  onEditar={() => editarPedidoDescarregado(pedido)}
                />
              );
            } catch (err) {
              console.error("Erro ao renderizar pedido:", err);
              return <Text key={indice}>Erro no pedido #{indice}</Text>;
            }
          })}
        </ScrollView>
      ) : (
        // MSG se não houver pedidos.
        <>
        <Text
          style={{
            textAlign: "center",
            marginTop: 60,
            paddingHorizontal: 20,
            fontSize: 18,
            fontWeight: 800,
            color: "#F26B1D"
          }}
        >
          Lista vazia!
        </Text>

        <Text
          style={{
            textAlign: "center",
            marginTop: 10,
            paddingHorizontal: 20,
            fontSize: 14,
            fontWeight: 400,
            color: "#4d4b4b"
          }}
        >
          Não há pedidos pendentes para descarga.
        </Text>
        </>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  container: {
    height: "92%",
    padding: 16,
  },
  containerScroll: {
    padding: 2,
  },
  caixaPedido: {
    marginBottom: 24,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#cccbcb",
    padding: 10,
    backgroundColor: "white",
  },
  cabecalhoPedido: {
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
  etiquetaColuna: {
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
  titulosTabela: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  linhaItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    width: "100%",
    padding: 4,
  },
  qtdItem: {
    fontSize: 12,
    width: "5%",
    color: "#494747",
  },
  nomeItem: {
    fontSize: 12,
    width: "50%",
    color: "#494747",
  },
  precoItem: {
    fontSize: 12,
    width: "18%",
    textAlign: "right",
    color: "#494747",
  },
  totalItem: {
    fontSize: 12,
    width: "20%",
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
  textoResumo: {
    fontSize: 12,
    color: "#494747",
  },
  acoesPedido: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 5,
    paddingBottom: 5,
  },
});
