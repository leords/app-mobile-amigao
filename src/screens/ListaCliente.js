import React, { useState, useMemo, useCallback, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Progress from "react-native-progress";
import Cabecalho from "../components/Cabecalho";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { usarClientes } from "../context/ClientesContext";
import { buscarPedidos } from "../API/buscarPedidos";
import { useAuth } from "../context/AuthContext";
import { buscarStorage } from "../storage/ControladorStorage";
import { obterFiltroVendedor } from "../utils/permissoes";

export default function ListaCliente() {
  const navegacao = useNavigation();
  const imagem = require("../assets/clientes.png");
  const [busca, setBusca] = useState("");
  const [positivados, setPositivados] = useState([]);
  const [pedidosPendentes, setPedidosPendentes] = useState([]); // estado para pedidos salvos no storage local (em memória)
  const { clientes, carregandoClientes, atualizarClientes } = usarClientes();
  const { user } = useAuth();

  // filtragem dos clientes de acordo com a busca.
  const clientesFiltrados = useMemo(() => {
    const texto = busca.trim().toLowerCase();
    if (!texto) return clientes;
    return clientes.filter(
      (p) => typeof p.nome === "string" && p.nome.toLowerCase().includes(texto)
    );
  }, [busca, clientes]);


  // tratando as datas
  const hoje = new Date();
  const dataHoje = [
      hoje.getFullYear(),
      String(hoje.getMonth() + 1).padStart(2, "0"),
      String(hoje.getDate()).padStart(2, "0")
  ].join("-");

  
  // caso o usuario for o ADM, listar tudo! caso não, vai listar apenas o que for do vendedor.
  const vendedor = obterFiltroVendedor(user);


  // função que busca pedidos salvos na API (descarregados).
  useEffect(() => {
    async function buscarPedidosSalvos() {
      const pedidos = await buscarPedidos({
        setor: 'externo', 
        dataInicio: dataHoje, 
        dataFim: dataHoje, 
        vendedor
      })

      if(pedidos) {
        setPositivados(pedidos);
      }
    }

    buscarPedidosSalvos();
  }, [])


  // busca pedidos pendentes salvos no storage toda vez que a tela for focada
  useFocusEffect(
    useCallback(() => {
      async function carregarPedidosPendentes() {
        const dados = await buscarStorage("@pedidoParaLista");
        if (dados) {
          setPedidosPendentes(dados);
        }
      }

      carregarPedidosPendentes();
    }, [])
  );


  // atualizar a lista de clientes via context e recarrega os pendentes
  const handleAtualizar = useCallback(() => {
    atualizarClientes();

    async function recarregarPendentes() {
      const dados = await buscarStorage("@pedidoParaLista");
      if (dados) {
        setPedidosPendentes(dados);
      }
    }

    recarregarPendentes();
  }, [atualizarClientes]);


  // renderização do item da lista.
  const renderizarItem = useCallback(
    ({ item }) => {

      // verifica se o cliente já teve pedido enviado para a API (verde)
      const positivou = positivados?.some((pedido) => pedido?.clienteId === item?.id);

      // verifica se o cliente possui pedido pendente em memória (amarelo)
      const pendente = !positivou && pedidosPendentes?.some(
        (pedido) => pedido?.clienteId === item?.id || pedido?.cliente === item?.nome
      );

      const documento = item.cnpj || "";

      return (
        <TouchableOpacity
          style={[
            estilos.item,
            positivou && estilos.itemPositivado,
            pendente && estilos.itemPendente
          ]}
          onPress={() => navegacao.navigate("Order", { cliente: item })}
          activeOpacity={0.7}
        >
          <View style={estilos.linhaTopo}>
            <Text style={estilos.nome} numberOfLines={1}>
              {item.nome}
            </Text>
            {positivou && (
              <View style={estilos.badge}>
                <Ionicons name="checkmark-circle" size={12} color="#FFF" />
                <Text style={estilos.badgeTexto}>Positivado</Text>
              </View>
            )}
            {pendente && (
              <View style={estilos.badgePendente}>
                <Ionicons name="time-outline" size={12} color="#FFF" />
                <Text style={estilos.badgeTexto}>Pendente</Text>
              </View>
            )}
          </View>

          <View style={estilos.linhaInfo}>
            <Ionicons name="document-text-outline" size={13} color="#9A9A9A" />
            <Text style={estilos.dados}>
              {documento.length > 11 ? `CNPJ: ${documento}` : `CPF: ${documento}`}
            </Text>
          </View>

          <View style={estilos.linhaInfo}>
            <Ionicons name="location-outline" size={13} color="#9A9A9A" />
            <Text style={estilos.endereco} numberOfLines={2}>
              {item.endereco} - {item.cidade}
            </Text>
          </View>
        </TouchableOpacity>
      );
    },
    [positivados, pedidosPendentes, navegacao]
  );

  // keyExtractor otimiza a renderização
  const keyExtractor = useCallback(
    (item, index) => item?.id.toString() ?? index.toString(),
    []
  );


 
  return (
    <View style={estilos.container}>
      <Cabecalho
        onPress={handleAtualizar}
        icone={"reload"}
        descriptionIcone={"Atualizar"}
        image={imagem}
      />

      {/* CAMPO DE BUSCA */}
      <View style={estilos.buscaContainer}>
        <Ionicons name="search-outline" size={18} color="#9A9A9A" />
        <TextInput
          placeholder="Buscar cliente"
          placeholderTextColor="#9A9A9A"
          value={busca}
          onChangeText={setBusca}
          style={estilos.entrada}
          returnKeyType="search"
        />
        {busca.length > 0 && (
          <TouchableOpacity onPress={() => setBusca("")}>
            <Ionicons name="close-circle" size={18} color="#C4C4C4" />
          </TouchableOpacity>
        )}
      </View>

      {carregandoClientes ? (
        <View style={estilos.loadingContainer}>
          <Progress.CircleSnail size={40} color={["#F15B6C"]} />
          <Text style={estilos.loadingTitulo}>Aguarde um momento...</Text>
          <Text style={estilos.loadingSubtitulo}>
            Estamos buscando sua base de clientes
          </Text>
        </View>
      ) : (
        <View style={{ flex: 1 }}>


          {busca.length > 0 && (
            <Text style={estilos.contadorResultados}>
              {clientesFiltrados.length} resultado(s) para "{busca}"
            </Text>
          )}

          <FlatList
            style={estilos.lista}
            data={clientesFiltrados}
            extraData={[positivados, pedidosPendentes]}
            keyExtractor={keyExtractor}
            renderItem={renderizarItem}
            contentContainerStyle={estilos.listaContent}
            showsVerticalScrollIndicator={false}
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={10}
            removeClippedSubviews
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={estilos.vazioContainer}>
                <Ionicons name="people-outline" size={40} color="#D0D0D0" />
                <Text style={estilos.vazio}>
                  {busca.length > 0
                    ? "Nenhum cliente encontrado para essa busca"
                    : "Nenhum cliente cadastrado"}
                </Text>
              </View>
            }
          />
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: "#F5F6FA",
  },

  buscaContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFF",
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EDEDED",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  entrada: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: "#1A1A1A",
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingTitulo: {
    marginTop: 20,
    fontSize: 15,
    fontWeight: "600",
    color: "#1A1A1A",
  },
  loadingSubtitulo: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "400",
    color: "#9A9A9A",
  },

  resumoContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#EDEDED",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  resumoIconeWrapper: {
    backgroundColor: "#FFF0F1",
    borderRadius: 8,
    padding: 6,
    marginRight: 8,
  },
  tituloPositivacao: {
    flex: 1,
    fontSize: 13,
    fontWeight: "500",
    color: "#5A5A5A",
  },
  pillValor: {
    backgroundColor: "#F15B6C",
    borderRadius: 20,
    minWidth: 28,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  valorPositivacao: {
    color: "#FFF",
    fontSize: 13,
    fontWeight: "700",
  },

  lista: {
    flex: 1,
  },
  listaContent: {
    paddingBottom: 24,
  },

  item: {
    flexDirection: "column",
    padding: 14,
    borderRadius: 14,
    backgroundColor: "#FFF",
    marginTop: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  itemPositivado: {
    backgroundColor: "#EAF7EC",
    borderWidth: 1,
    borderColor: "#B7E4BE",
  },
  itemPendente: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FCD34D",
  },

  linhaTopo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  nome: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1A1A1A",
    flex: 1,
  },

  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#2E9E4A",
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginLeft: 8,
  },
  badgePendente: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#D97706",
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginLeft: 8,
  },
  badgeTexto: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "700",
  },

  linhaInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 3,
  },
  dados: {
    fontSize: 12,
    fontWeight: "400",
    color: "#7A7A7A",
  },
  endereco: {
    fontSize: 12,
    fontWeight: "400",
    color: "#7A7A7A",
    flex: 1,
  },

  vazioContainer: {
    alignItems: "center",
    marginTop: 60,
    gap: 8,
  },
  vazio: {
    textAlign: "center",
    color: "#A0A0A0",
    fontSize: 13,
  },

  contadorResultados: {
    fontSize: 12,
    color: "#9A9A9A",
    marginBottom: 8,
    marginLeft: 4,
  },
});
