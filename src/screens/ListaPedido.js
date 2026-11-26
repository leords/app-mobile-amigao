import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { Alert, ScrollView, StyleSheet, View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Cabecalho from "../components/Cabecalho";
import { PermissaoAcessoGaleria } from "../services/PermissaoAcessoGaleria";
import {
  buscarStorage,
  salvarStorage,
  removerPedidoPorIndiceDoStorage,
  removerPedidoPorUUIDDoStorage,
} from "../storage/ControladorStorage";
import { buscarPedidos } from "../API/buscarPedidos";
import { useAuth } from "../context/AuthContext";
import { useFocusEffect } from "@react-navigation/native";
import PedidoCard from "../components/PedidoCard";
import { obterFiltroVendedor } from "../utils/permissoes";

export default function ListaPedido() {
  const [pedidos, setPedidos] = useState([]);
  const [pedidosAPI, setPedidosAPI] = useState([]); // lista de pedidos retornados da API
  const [atualizar, setAtualizar] = useState(0);
  const imagem = require("../assets/logo.png");
  const { user } = useAuth();

  // Tratando as datas para busca na API
  const hoje = new Date();
  const dataHoje = [
    hoje.getFullYear(),
    String(hoje.getMonth() + 1).padStart(2, "0"),
    String(hoje.getDate()).padStart(2, "0"),
  ].join("-");

  // Função auxiliar para verificar se a data de um pedido corresponde à data de hoje (YYYY-MM-DD)
  const ehDataDeHoje = (dataValor, dataHojeISO) => {
    if (!dataValor) return false;
    try {
      if (typeof dataValor === "string" && /^\d{4}-\d{2}-\d{2}/.test(dataValor)) {
        return dataValor.substring(0, 10) === dataHojeISO;
      }

      const d = new Date(isNaN(Number(dataValor)) ? dataValor : Number(dataValor));
      if (isNaN(d.getTime())) return false;

      const dataFormatada = [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0"),
      ].join("-");

      return dataFormatada === dataHojeISO;
    } catch {
      return false;
    }
  };

  const vendedor = obterFiltroVendedor(user);

  // Carrega e consolida pedidos em memória e da API toda vez que a tela for focada ou atualizada
  useFocusEffect(
    useCallback(() => {
      async function carregarDados() {
        try {
          // 1. Busca pedidos salvos em memória (storage local)
          const dadosStorage = (await buscarStorage("@pedidoParaLista")) || [];

          // 2. Limpeza preventiva do storage: remove pedidos de dias anteriores que já foram enviados
          const storageLimpo = dadosStorage.filter((p) => {
            const ehHoje = ehDataDeHoje(p.data, dataHoje);
            const estaPendente = p.status !== "enviado" && p.status !== "descarregado";
            return ehHoje || estaPendente;
          });
          if (storageLimpo.length !== dadosStorage.length) {
            await salvarStorage("@pedidoParaLista", storageLimpo);
          }

          // 3. Busca pedidos enviados da API para o dia de hoje
          let dadosAPI = [];
          try {
            const retornoAPI = await buscarPedidos({
              setor: "externo",
              dataInicio: dataHoje,
              dataFim: dataHoje,
              vendedor,
            });
            if (Array.isArray(retornoAPI)) {
              dadosAPI = retornoAPI;
              setPedidosAPI(retornoAPI);
            }
          } catch (error) {
            console.log("Erro ao buscar pedidos da API:", error);
          }

          // Conjunto de UUIDs dos pedidos retornados da API
          const uuidsAPI = new Set(dadosAPI.map((p) => p.uuid).filter(Boolean));

          // 4. Filtra apenas os pedidos do dia de HOJE salvos em memória
          const dadosStorageHoje = storageLimpo.filter((p) => ehDataDeHoje(p.data, dataHoje));

          // 5. Pedidos em memória de hoje que ainda NÃO constam na resposta da API
          const pedidosPendentesMemoria = dadosStorageHoje
            .filter((p) => !uuidsAPI.has(p.uuid))
            .map((p) => {
              const foiEnviado = p.status === "enviado" || p.status === "descarregado";
              return {
                ...p,
                status: foiEnviado ? "enviado" : "digitado",
              };
            });

          // 6. Pedidos da API marcados como enviados, preservando status e cargaId do banco
          const pedidosEnviadosAPI = dadosAPI.map((p) => ({
            ...p,
            status: "enviado",
            statusBanco: p.status,
            cargaId: p.cargaId,
          }));

          // 7. Lista consolidada: Pedidos de hoje em memória (não duplicados) + Pedidos da API
          const todosPedidos = [...pedidosPendentesMemoria, ...pedidosEnviadosAPI];

          // Ordena por data mais recente
          todosPedidos.sort((a, b) => (b.data || 0) - (a.data || 0));

          setPedidos(todosPedidos);
        } catch (err) {
          console.log("Erro ao consolidar pedidos:", err);
        }
      }

      carregarDados();
    }, [atualizar])
  );

  const referencias = useRef([]); // array de refs para os pedidos.

  const baixarImagem = async (indice) => {
    const refView = referencias.current[indice];
    await PermissaoAcessoGaleria(refView);
  };

  const apagarPedido = async (uuidOuIndice) => {
    try {
      if (typeof uuidOuIndice === "string") {
        await removerPedidoPorUUIDDoStorage(uuidOuIndice);
      } else if (typeof uuidOuIndice === "number") {
        await removerPedidoPorIndiceDoStorage(uuidOuIndice);
      }
      // Atualiza a listagem
      setAtualizar((prev) => prev + 1);
    } catch (error) {
      console.log("Erro ao apagar pedido:", error);
      Alert.alert("Erro ao encontrar o pedido");
    }
  };

  // Resumo de pedidos enviados vs pendentes no aparelho
  const resumo = useMemo(() => {
    let enviadosQtd = 0;
    let pendentesQtd = 0;

    pedidos.forEach((p) => {
      if (p.status === "enviado") {
        enviadosQtd += 1;
      } else {
        pendentesQtd += 1;
      }
    });

    return {
      total: pedidos.length,
      enviados: enviadosQtd,
      pendentes: pendentesQtd,
    };
  }, [pedidos]);

  return (
    <View style={estilos.container}>
      <Cabecalho
        onPress={() => setAtualizar((prev) => prev + 1)}
        icone={"reload"}
        descriptionIcone={"Atualizar"}
        image={imagem}
      />

      {pedidos.length > 0 && (
        <View style={estilos.painelResumo}>
          <View style={estilos.linhaResumo}>
            <View style={estilos.itemResumo}>
              <Text style={estilos.labelResumo}>Total Hoje</Text>
              <Text style={estilos.valorResumoNeutro}>{resumo.total}</Text>
            </View>

            <View style={estilos.divisorVertical} />

            <View style={estilos.itemResumo}>
              <Text style={[estilos.labelResumo, { color: "#198754" }]}>Enviados</Text>
              <Text style={estilos.valorResumoVerde}>{resumo.enviados}</Text>
            </View>

            <View style={estilos.divisorVertical} />

            <View style={estilos.itemResumo}>
              <Text style={[estilos.labelResumo, { color: "#FD7E14" }]}>No Aparelho</Text>
              <Text style={estilos.valorResumoLaranja}>{resumo.pendentes}</Text>
            </View>
          </View>

          {resumo.pendentes > 0 && (
            <View style={estilos.avisoPendentes}>
              <Ionicons name="information-circle-outline" size={14} color="#856404" />
              <Text style={estilos.textoAvisoPendentes}>
                {resumo.pendentes === 1
                  ? "1 pedido salvo no aparelho aguardando Descarga."
                  : `${resumo.pendentes} pedidos salvos no aparelho aguardando Descarga.`}
              </Text>
            </View>
          )}
        </View>
      )}

      {pedidos.length > 0 ? (
        // Lista consolidada de pedidos (Pendentes e Enviados)
        <ScrollView style={estilos.containerScroll}>
          {pedidos.map((pedido, indice) => {
            try {
              return (
                <PedidoCard
                  key={pedido.uuid || indice}
                  pedido={pedido}
                  index={indice}
                  refs={referencias}
                  baixarImagem={baixarImagem}
                  apagarPedido={apagarPedido}
                  pedidosAPI={pedidosAPI}
                />
              );
            } catch (err) {
              console.error("Erro ao renderizar pedido:", err);
              return <Text key={indice}>Erro no pedido #{indice}</Text>;
            }
          })}
        </ScrollView>
      ) : (
        // Mensagem se não houver pedidos
        <>
        <Text
          style={{
            textAlign: "center",
            marginTop: 60,
            paddingHorizontal: 20,
            fontSize: 18,
            fontWeight: "800",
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
            fontWeight: "400",
            color: "#4d4b4b"
          }}
        >
          Não há pedidos cadastrados para hoje.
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
  painelResumo: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  linhaResumo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  itemResumo: {
    alignItems: "center",
    flex: 1,
  },
  divisorVertical: {
    width: 1,
    height: 30,
    backgroundColor: "#E9ECEF",
  },
  labelResumo: {
    fontSize: 11,
    fontWeight: "600",
    color: "#6C757D",
    textTransform: "uppercase",
  },
  valorResumoNeutro: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#212529",
    marginTop: 2,
  },
  valorResumoVerde: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#198754",
    marginTop: 2,
  },
  valorResumoLaranja: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FD7E14",
    marginTop: 2,
  },
  avisoPendentes: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF3CD",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginTop: 10,
    gap: 6,
  },
  textoAvisoPendentes: {
    fontSize: 11,
    color: "#856404",
    fontWeight: "500",
    flex: 1,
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
