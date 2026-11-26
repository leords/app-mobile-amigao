import {
  TouchableOpacity,
  StyleSheet,
  View,
  Text,
  Alert,
  ActivityIndicator,
  Animated,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Cabecalho from "../components/Cabecalho";
import { useNavigation } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { DescargaPedido } from "../services/DescargaPedido";
import { testeConexao } from "../services/TesteConexao";
import { buscarStorage } from "../storage/ControladorStorage";
import { limparStorageComCarga } from "../services/LimparStorageComCarga";
import { buscarClientesDaAPI } from "../services/ClientesService";
import { buscarProdutosDaAPI } from "../services/ProdutosService";
import { useAuth } from "../context/AuthContext";
import { DescargaGPS } from "../services/DescargaGPS";
import { buscarClientes } from "../API/buscarClientes";
import { buscarProdutos } from "../API/buscarProdutos";
import { usarProdutos } from "../context/ProdutosContext";
import { sincronizarPagamentosPendentes } from "../services/PagamentosService";
import { obterFiltroVendedor } from "../utils/permissoes";

export default function Sincronizacao() {
  const [pedidos, setPedidos] = useState([]);
  const [remetenteLoading, setRemetente] = useState("");
  const [produtos, setProdutos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const navegacao = useNavigation();
  const imagem = require("../assets/logo.png");
  const { user, sincronizando, setSincronizando } = useAuth();
  const [showBar, setShowBar] = useState(false);
  const [progress] = useState(new Animated.Value(0));


    const { atualizarProdutos } = usarProdutos();

  useEffect(() => {
    let timer;

    if (sincronizando) {
      // Se passar de 5s, ativa a barra
      timer = setTimeout(() => {
        setShowBar(true);

        // Simula o progresso até 30s
        Animated.timing(progress, {
          toValue: 1,
          duration: 25000,
          useNativeDriver: false,
        }).start();
      }, 5000);
    } else {
      setShowBar(false);
      progress.setValue(0);
    }

    return () => {
      clearTimeout(timer);
    };
  }, [sincronizando]);

  const barWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });


  useEffect(() => {
    buscarPedidos();
  }, []);

  // Buscando pedidos no storage
  const buscarPedidos = async () => {
    const dados = await buscarStorage("@pedidos");
    if (dados) setPedidos(dados);
  };

  // Função valida a conexao e faz as descargas de GPS e pedidos.
  const tentarEnviarPedidos = async () => {

    // texstando a conexão com a internet
    const online = await testeConexao();
    if (!online) {
      setSincronizando(false);
      Alert.alert("Sem conexão com a internet. Tente novamente assim que se conectar à internet.");
      return;
    }

    try {
      // enviando pedidos, gps e pagamentos para a API.
      await DescargaPedido();
      await DescargaGPS();
      await sincronizarPagamentosPendentes();

      // FUNÇÃO QUE VEM DO CONTEXT PRODUTOS, PARA ATUALIZAR PRODUTOS TODA VEZ QUE DER DESCARGA TAMBÉM.
      // MOTIVO: ATUALIZAR O ESTOQUE DOS PRODUTOS. PQ ESTA SENDO VALIDADO NO MOMENTO DE DIGITAR UM NOVO PEDIDO. 
      atualizarProdutos()


    } catch (error) {
      console.log("Erro ao enviar os pedidos!", error);
      Alert.alert("Erro ao enviar os pedidos. Tente novamente!");
    } finally {

      setSincronizando(false);
      navegacao.reset({
        index: 0,
        routes: [{ name: "Home" }],
      });
    }
  };

  // Função que valida a descarga, verificando de existe pedido a serem enviados.
  const validarDescarga = async () => {
    // valida a lista de pedidos

    if(pedidos) {
      setRemetente("descarga");
      setSincronizando(true);
      await tentarEnviarPedidos();
    } else {
      Alert.alert("Não há pedidos pendentes para envio.");
    }
  };

  // Função valida a carga, zerando storaged e atualizando lista de clientes.
  const validarCarga = async () => {

    try {

      setRemetente("carga");
      setSincronizando(true);
      // limpa todos os storaged
      await limparStorageComCarga();

      try {


        // Busca novamente produtos
        const listaProdutosAtualizados = await buscarProdutos();
        setProdutos(listaProdutosAtualizados)

        if (!produtos && !Array.isArray(produtos) && produtos.length == 0) {
            throw new Error("Nenhum produto carregado!");
        }

        if (user) {
          const vendedor = obterFiltroVendedor(user);
          const paramsClientes = vendedor ? { vendedor } : {};
          const listaClientesAtualizados = await buscarClientes(paramsClientes);
          setClientes(listaClientesAtualizados)
          

          if (!clientes && !Array.isArray(clientes) && clientes.length == 0) {
              throw new Error("Nenhum cliente carregado!");
          }

        } else {
          throw new Error("Usuario não encontrado.");
        }

      } catch (error) {
        throw error;
      }
      Alert.alert("Carga realizada com sucesso!");

    } catch (error) {
      console.log(error);
      Alert.alert(
        "Erro",
        error?.message || "Ocorreu um erro durante a carga."
      );

    } finally {

      setSincronizando(false);
      navegacao.reset({
        index: 0,
        routes: [{ name: "Home" }],
      });
    }
  };

  return (
    <View style={styles.container}>
      <Cabecalho
        onPress={() => {
          navegacao.navigate("Home");
        }}
        icone={""}
        descriptionIcone={""}
        image={imagem}
      />

      {sincronizando ? (
        <View style={styles.overlay}>
          {remetenteLoading === "descarga" ? (
            !showBar ? (
              <>
                <ActivityIndicator size="large" color="#fff" />
                <Text style={styles.texto}>Processando pedidos...</Text>
              </>
            ) : (
              <>
                <Text style={styles.texto}>
                  Aguarde, fila de descarregamento...
                </Text>
                <Text style={styles.textoEsperar}>
                  Atenção: não saia do cliente até concluir a descarga dos
                  pedidos.
                </Text>
                <View style={styles.barraProgresso}>
                  <Animated.View
                    style={[styles.progresso, { width: barWidth }]}
                  />
                </View>
              </>
            )
          ) : (
            <>
              <ActivityIndicator size="large" color="#F26B1D" />
              <Text style={styles.texto}>
                Processo de carga em andamento, aguarde um instante...
              </Text>
            </>
          )}
        </View>
      ) : (
        <View style={styles.containerBotao}>
          <TouchableOpacity
            style={[styles.botao, { backgroundColor: "#EF3C28" }]}
            onPress={() => {
              Alert.alert("Confirmar Carga", "Deseja realmente dar carga?", [
                { text: "Não", style: "cancel" },
                { text: "Sim", onPress: () => validarCarga() },
              ]);
            }}
            activeOpacity={0.85}
          >
            <View style={styles.icone}>
              <Ionicons name="cloud-upload-outline" size={55} color="white" />
            </View>
            <Text style={styles.texto}>Carregar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.botao, { backgroundColor: "#5dc770" }]}
            onPress={() => {
              Alert.alert(
                "Confirmar Descarga",
                "Deseja realmente dar descarga?",
                [
                  { text: "Não", style: "cancel" },
                  { text: "Sim", onPress: () => validarDescarga() },
                ]
              );
            }}
            activeOpacity={0.85}
          >
            <View style={styles.icone}>
              <Ionicons
                name="cloud-download-outline"
                size={55}
                color="white"
              />
            </View>
            <Text style={styles.texto}>Descarregar</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    flex: 1,
    backgroundColor: "#F5F6FA",
  },
  containerBotao: {
    marginTop: 20,
    justifyContent: "flex-start",
    alignItems: "center",
  },
  botao: {
    width: "90%",
    height: "40%",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  texto: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    marginTop: 10,
    width: "75%",
    textAlign: "center",
  },
  textoEsperar: {
    color: "white",
    fontSize: 14,
    fontWeight: "500",
    marginTop: 20,
    width: "75%",
    textAlign: "center",
  },
  icone: {
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 50,
    padding: 12,
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  barraProgresso: {
    width: "70%",
    height: 10,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 5,
    marginTop: 20,
    overflow: "hidden",
  },
  progresso: {
    height: "100%",
    backgroundColor: "#F26B1D",
  },
});
