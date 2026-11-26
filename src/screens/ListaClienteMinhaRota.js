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
import { useAuth } from "../context/AuthContext";
import { buscarClientes } from "../API/buscarClientes";
import { buscarPedidos } from "../API/buscarPedidos";
import { buscarStorage } from "../storage/ControladorStorage";
import { obterFiltroVendedor } from "../utils/permissoes";

export default function ListaClienteMinhaRota() {
  const navegacao = useNavigation();
  const imagem = require("../assets/clientes.png");
  const [busca, setBusca] = useState("");
  const [positivados, setPositivados] = useState([]);
  const [pedidosPendentes, setPedidosPendentes] = useState([]); // estado para pedidos salvos no storage local (em memória)
  const [clientes, setClientes] = useState([])
  const [carregandoClientes, setCarregandoClientes] = useState(false)
  const [atualizarClientes, setAtualizarClientes] = useState(false)

  const { user } = useAuth();

  const clientesFiltrados = useMemo(() => {
    const texto = busca.trim().toLowerCase();
    if (!texto) return clientes;
    return clientes.filter(
      (p) => typeof p.nome === "string" && p.nome.toLowerCase().includes(texto)
    );
  }, [busca, clientes]);

  // cálculo dos clientes positivados na API (confirmados)
  const totalPositivados = useMemo(() => {
    return clientes.filter((cliente) =>
      positivados?.some((pedido) => pedido?.clienteId === cliente?.id)
    ).length;
  }, [clientes, positivados]);

  // cálculo da tendência de positivação (confirmados na API + pedidos pendentes em memória)
  const totalTendencia = useMemo(() => {
    return clientes.filter((cliente) => {
      const estaPositivado = positivados?.some(
        (pedido) => pedido?.clienteId === cliente?.id
      );
      const estaPendente = pedidosPendentes?.some(
        (pedido) => pedido?.clienteId === cliente?.id || pedido?.cliente === cliente?.nome
      );
      return estaPositivado || estaPendente;
    }).length;
  }, [clientes, positivados, pedidosPendentes]);

  // Tratando as datas
  const hoje = new Date();
  const dataHoje = [
      hoje.getFullYear(),
      String(hoje.getMonth() + 1).padStart(2, "0"),
      String(hoje.getDate()).padStart(2, "0")
  ].join("-");

  // Formatando a data para SEGUNDA, TERÇA, QUARTA ...
  const diaSemana = hoje
    .toLocaleDateString('pt-BR', { weekday: 'long' })
    .replace('-feira', '')
    .toUpperCase();

  
  // Se usuario for o ADM, lista tudo! caso não, vai listar apenas o que for do vendedor.
  const vendedor = obterFiltroVendedor(user);

  // buscando lista de clientes referencia a rota do dia.
  useEffect(() => {
    async function buscarClientesAPI() {

      setCarregandoClientes(true)
      try {
        
        const clientesAPI = await buscarClientes({
          atendimento: diaSemana,
          vendedor,
        })

        if(clientesAPI) {
          setClientes(clientesAPI)
        }

      } catch (error) {
        console.log(error)
      } finally {
        setCarregandoClientes(false)
      }
    }

    buscarClientesAPI()
  }, [atualizarClientes])

  // função que busca pedidos salvos na api.
  useEffect(() => {
    async function buscarPedidosSalvos() {
      const pedidosAPI = await buscarPedidos({
        setor: 'externo', 
        dataInicio: dataHoje, 
        dataFim: dataHoje, 
        vendedor
      })

      if(pedidosAPI) {
        setPositivados(pedidosAPI);
      }
    }

    buscarPedidosSalvos();
  }, []);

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

  // renderização do item da lista
  const renderizarItem = useCallback(
    ({ item }) => {

      // verifica se o cliente já teve pedido enviado para a API (verde)
      const positivou = positivados?.some(
          (pedido) => pedido?.clienteId === item?.id
      );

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

          {/* dados do cliente */}
          <View style={estilos.linhaInfo}>
            <Ionicons name="document-text-outline" size={13} color="#9A9A9A" />
            <Text style={estilos.dados}>
              {documento.length > 11 ? `CNPJ: ${documento}` : `CPF: ${documento}`}
            </Text>
          </View>
          {/* dados do cliente */}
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

  // keyExtractor é tipo um CPF de cada item
  const keyExtractor = useCallback(
    (item, index) => item?.id.toString() ?? index.toString(),
    []
  );


  return (
    <View style={estilos.container}>
      <Cabecalho
        onPress={() => {
          setAtualizarClientes((prev) => !prev);
          async function recarregarPendentes() {
            const dados = await buscarStorage("@pedidoParaLista");
            if (dados) {
              setPedidosPendentes(dados);
            }
          }
          recarregarPendentes();
        }}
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
          <View style={estilos.resumoContainer}>
            {/* POSITIVADOS CONFIRMADOS PELA API */}
            <View style={estilos.resumoLinha}>
              <View style={estilos.resumoIconeWrapper}>
                <Ionicons name="trophy-outline" size={16} color="#2E9E4A" />
              </View>
              <Text style={estilos.tituloPositivacao}>Positivados sistema</Text>
              <View style={[estilos.pillValor, { backgroundColor: "#2E9E4A" }]}>
                <Text style={estilos.valorPositivacao}>{totalPositivados} / {clientes.length}</Text>
              </View>
              <View style={[estilos.pillPorcentagem, { backgroundColor: "#EAF7EC" }]}>
                <Text style={[estilos.valorPorcentagem, { color: "#2E9E4A" }]}>
                  {clientes.length > 0
                    ? `${((totalPositivados / clientes.length) * 100).toFixed(1)}%`
                    : '0%'}
                </Text>
              </View>
            </View>

            {/* DIVISOR */}
            <View style={estilos.resumoDivisor} />

            {/* TENDÊNCIA DE POSITIVAÇÃO (API + PENDENTES EM MEMÓRIA) */}
            <View style={estilos.resumoLinha}>
              <View style={[estilos.resumoIconeWrapper, { backgroundColor: "#FFF8E1" }]}>
                <Ionicons name="trending-up-outline" size={16} color="#D97706" />
              </View>
              <Text style={estilos.tituloPositivacao}>Tendência de Positivação</Text>
              <View style={[estilos.pillValor, { backgroundColor: "#D97706" }]}>
                <Text style={estilos.valorPositivacao}>{totalTendencia} / {clientes.length}</Text>
              </View>
              <View style={[estilos.pillPorcentagem, { backgroundColor: "#FFFBEB" }]}>
                <Text style={[estilos.valorPorcentagem, { color: "#D97706" }]}>
                  {clientes.length > 0
                    ? `${((totalTendencia / clientes.length) * 100).toFixed(1)}%`
                    : '0%'}
                </Text>
              </View>
            </View>
          </View>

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
    flexDirection: "column",
    backgroundColor: "#FFF",
    borderRadius: 12,
    paddingVertical: 12,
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
  resumoLinha: {
    flexDirection: "row",
    alignItems: "center",
  },
  resumoDivisor: {
    height: 1,
    backgroundColor: "#F0F0F0",
    marginVertical: 8,
  },
  resumoIconeWrapper: {
    backgroundColor: "#EAF7EC",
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
  // estilo para item com pedido pendente (amarelo)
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
  // badge para pedidos pendentes (amarelo/âmbar)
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

  pillPorcentagem: {
  marginLeft: 8,
  paddingHorizontal: 8,
  paddingVertical: 4,
  borderRadius: 12,
  backgroundColor: '#FCECEF',
},

valorPorcentagem: {
  fontSize: 12,
  fontWeight: '700',
  color: '#F15B6C',
},
});
