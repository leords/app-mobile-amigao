import { api } from "../utils/conexaoAxios";

export const criarPedidoExterno = async (pedidos) => {
  console.dir(pedidos, { depth: null });

  try {
    const resposta = await api.post("/novo-pedido-app", { pedidos });
    return resposta.data;

  } catch (error) { 

      if (error.response) {
        console.log("DATA:", JSON.stringify(error.response.data, null, 2));

        throw new Error( error.response.data?.erro.mensagem || "Erro na requisição");
      }

      if (error.request) {
        console.log("REQUEST:", error.request);
        throw new Error("Servidor não respondeu, tente novamente");
      }

      console.log("ERROR:", error.message);
      throw new Error(error.message);
  }
};