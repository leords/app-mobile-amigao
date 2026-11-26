import { api } from "../utils/conexaoAxios";

export const criarLocalizacao = async (localizacoes) => {
  try {
    const resposta = await api.post("/criar-localizacao-pedido", { localizacoes });
    return resposta.data;

  } catch (error) {
    if (error.response) {
      throw new Error(error.response.data.mensagem || "Erro na requisição");
    }

    if (error.request) {
      throw new Error("Servidor não respondeu, tente novamente");
    }

    throw new Error(error.message);
  }
};