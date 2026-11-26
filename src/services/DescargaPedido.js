import { Alert } from "react-native";
import { buscarStorage, salvarStorage } from "../storage/ControladorStorage";
import { criarPedidoExterno } from "../API/criarPedidoExterno";

// Flag global para prevenir execução simultânea
let isProcessing = false;

export const DescargaPedido = async () => {

  // Previne múltiplas execuções simultâneas.
  if (isProcessing) {
    console.log("Descarga já em andamento, aguarde...");
    Alert.alert("Descarga já em andamento, aguarde...");
    return;
  }

  isProcessing = true;

  try {
    
    // Busca todos os pedidos armazenados no AsyncStorage.
    const pedidos = await buscarStorage("@pedidos");

    // Verifica se existe algum pedido.
    if (!pedidos || pedidos.length === 0) {
      Alert.alert("Nenhum pedido novo para enviar.");
      return;
    }

    try {

      Alert.alert(`Descarregando ${pedidos.length} pedidos!`)
      // Envia para a API os pedidos.
      const retornoAPI = await criarPedidoExterno(pedidos)

      Alert.alert(`Descarga de ${retornoAPI.enviados.length} enviados com sucesso!`)


      // Verifica se a API retornou a lista de pedidos enviados
      if (!retornoAPI || !Array.isArray(retornoAPI.enviados)) {
        throw new Error("Retorno da API inválido.");
      }

      // UUIDs dos pedidos que foram confirmados pela API
      const uuidsEnviados = new Set(
          retornoAPI.enviados.map((pedido) => pedido.uuid)
      );

      // Mantém no storage somente os pedidos técnicos que NÃO foram enviados
      const pedidosRestantes = pedidos.filter(
        (pedido) => !uuidsEnviados.has(pedido.uuid)
      );
      await salvarStorage("@pedidos", pedidosRestantes);

      // No @pedidoParaLista, marca os enviados com status 'enviado' para exibição correta
      const listaVisual = (await buscarStorage("@pedidoParaLista")) || [];
      const listaVisualAtualizada = listaVisual.map((p) =>
        uuidsEnviados.has(p.uuid) ? { ...p, status: "enviado" } : p
      );
      await salvarStorage("@pedidoParaLista", listaVisualAtualizada); 
      
    } catch (error) {
      console.log("Erro no envio:", error);
      Alert.alert(
        "Erro",
        error.message || "Falha ao enviar pedidos. Tente novamente mais tarde."
      );
    }

  } finally {
    // Libera o lock
    isProcessing = false;
  }
};