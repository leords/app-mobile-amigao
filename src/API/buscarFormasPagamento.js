import { api } from "../utils/conexaoAxios";

export const buscarFormasPagamento = async () => {
  try {
    const resposta = await api.get("/ler-formas-pagamento-externa");
    return resposta.data;
  } catch (error) {
    if (error.response?.data?.mensagem) {
      throw new Error(error.response.data.mensagem);
    }
    if (error.request) {
      throw new Error("Servidor não respondeu, tente novamente");
    }
    throw new Error(error.message || "Erro ao buscar formas de pagamento");
  }
};