import { api } from "../utils/conexaoAxios";

/**
 * Busca a listagem de pendências da API
 * @param {Object} params - { status, clienteId, vendedor, atendimento, pedidoId, diasVencida }
 * @returns {Promise<Array>} Lista de pendências
 */
export const buscarPendenciasAPI = async (params = {}) => {
  try {
    const resposta = await api.get("/pendencias", {
      params,
      timeout: 12000,
    });

    return resposta.data?.resultado || [];
  } catch (error) {
    if (error.response?.data?.mensagem) {
      throw new Error(error.response.data.mensagem);
    }
    if (error.request) {
      throw new Error("Sem resposta do servidor ao buscar pendências.");
    }
    throw new Error(error.message || "Erro ao buscar pendências.");
  }
};

/**
 * Busca uma pendência específica pelo ID com detalhes
 * @param {number|string} id
 * @returns {Promise<Object>}
 */
export const buscarPendenciaPorIdAPI = async (id) => {
  try {
    const resposta = await api.get(`/pendencias/${id}`, {
      timeout: 10000,
    });

    return resposta.data?.resultado || null;
  } catch (error) {
    if (error.response?.data?.mensagem) {
      throw new Error(error.response.data.mensagem);
    }
    throw new Error(error.message || "Erro ao buscar detalhes da pendência.");
  }
};

