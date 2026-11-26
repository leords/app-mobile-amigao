import { api } from "../utils/conexaoAxios";

/**
 * Envia um novo pagamento para o servidor vinculado a uma pendência
 * @param {Object} pagamento - { pendenciaId, valor, formaPagamentoId, observacao }
 */
export const criarPagamentoAPI = async (pagamento) => {
  try {
    const payload = {
      pendenciaId: Number(pagamento.pendenciaId),
      valor: Number(pagamento.valor),
      formaPagamentoId: pagamento.formaPagamentoId
        ? Number(pagamento.formaPagamentoId)
        : null,
      observacao: pagamento.observacao || "",
      status: "coletado",
    };

    const resposta = await api.post("/pagamentos", payload, {
      timeout: 10000,
    });

    return resposta.data;
  } catch (error) {
    if (error.response) {
      console.log(
        "Erro API Pagamento:",
        JSON.stringify(error.response.data, null, 2)
      );
      throw new Error(
        error.response.data?.erro?.mensagem ||
          error.response.data?.mensagem ||
          "Erro na resposta da API ao criar pagamento"
      );
    }

    if (error.request) {
      throw new Error("Sem resposta do servidor (offline ou instável)");
    }

    throw new Error(error.message);
  }
};

/**
 * Envia o cancelamento de um pagamento para o servidor
 * @param {number|string} pagamentoId - ID numérico do pagamento na API
 */
export const cancelarPagamentoAPI = async (pagamentoId) => {
  try {
    const resposta = await api.put(
      `/pagamentos/${pagamentoId}`,
      { status: "cancelado" },
      { timeout: 10000 }
    );

    return resposta.data;
  } catch (error) {
    if (error.response) {
      throw new Error(
        error.response.data?.erro?.mensagem ||
          error.response.data?.mensagem ||
          "Erro ao cancelar pagamento na API"
      );
    }

    if (error.request) {
      throw new Error("Sem resposta do servidor ao cancelar pagamento");
    }

    throw new Error(error.message);
  }
};

/**
 * Busca histórico de pagamentos da API
 */
export const buscarPagamentosAPI = async (params = {}) => {
  try {
    const resposta = await api.get("/pagamentos", {
      params,
      timeout: 10000,
    });

    return resposta.data?.resultado || [];
  } catch (error) {
    console.log(
      "Aviso: Falha ao buscar pagamentos da API (pode estar offline):",
      error?.message
    );
    return null;
  }
};
