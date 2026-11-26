import { api } from "../utils/conexaoAxios";

export const buscarClientes = async (params = {}) => {
  try {
    const queryParams =
      typeof params === "string" ? { vendedor: params } : params;

    const resposta = await api.get("/ler-clientes-externo", {
      params: queryParams,
    });

    return resposta.data;
  } catch (error) {
    if (error.response?.data?.mensagem) {
      throw new Error(error.response.data.mensagem);
    }
    if (error.request) {
      throw new Error("Servidor não respondeu, tente novamente");
    }
    throw new Error(error.message || "Erro ao buscar clientes");
  }
};