import { api } from "../utils/conexaoAxios";

/**
 * Consulta o status atualizado de um pedido no backend.
 * @param {Object} params
 * @param {string} [params.setor="externo"] - "externo", "delivery" ou "balcao"
 * @param {string} params.uuid - UUID do pedido
 * @returns {Promise<{ uuid: string, status: string, cargaId: number | null, podeEditar: boolean, motivoBloqueio: string | null }>}
 */
export const consultarStatusPedido = async ({ setor = "externo", uuid }) => {
  if (!uuid) {
    throw new Error("UUID do pedido é obrigatório para consultar o status.");
  }

  try {
    const resposta = await api.get(`/status-pedido/${setor}/${uuid}`);
    return resposta.data;
  } catch (error) {
    if (error.response?.data?.erro?.mensagem) {
      throw new Error(error.response.data.erro.mensagem);
    }
    if (error.response?.data?.mensagem) {
      throw new Error(error.response.data.mensagem);
    }
    if (error.request) {
      throw new Error("Servidor não respondeu. Verifique sua conexão com a internet.");
    }
    throw new Error(error.message || "Erro ao consultar status do pedido");
  }
};

