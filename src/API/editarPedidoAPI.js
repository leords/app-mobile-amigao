import { api } from "../utils/conexaoAxios";

// Função para editar pedido existente na API
export const editarPedidoAPI = async ({
  setor = "externo",
  uuid,
  formaPagamentoId,
  itens = [],
}) => {
  try {
    // Formata os itens conforme esperado pelo backend
    const dadosFormatados = itens.map((item) => ({
      produtoId: item.produtoId,
      quantidade: item.quantidade,
      valorUnit: item.valorUnit || item.preco || 0,
    }));

    const resposta = await api.put(
      `/editar-pedido/${setor}/${uuid}`,
      { dados: dadosFormatados },
      {
        params: {
          formaPagamentoId: Number(formaPagamentoId),
        },
      }
    );

    return resposta.data;
  } catch (error) {
    if (error.response?.data?.mensagem) {
      throw new Error(error.response.data.mensagem);
    }
    if (error.request) {
      throw new Error("Servidor não respondeu. Verifique sua conexão com a internet.");
    }
    throw new Error(error.message || "Erro ao editar pedido na API");
  }
};
