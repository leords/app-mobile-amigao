import { api } from "../utils/conexaoAxios";

/**
 * Cria um novo cliente externo diretamente no banco de dados central
 * @param {Object} cliente - { nome, cnpj, cidade, endereco, telefone, vendedor, atendimento, frequencia, status }
 */
export const criarClienteExterno = async (cliente) => {
  try {
    const payload = {
      nome: (cliente.nome || "").trim(),
      cnpj: (cliente.cnpj || "").trim(),
      cidade: (cliente.cidade || "").trim(),
      endereco: (cliente.endereco || "").trim(),
      telefone: (cliente.telefone || "").trim(),
      vendedor: (cliente.vendedor || "").trim(),
      atendimento: cliente.atendimento || "SEGUNDA",
      frequencia: cliente.frequencia || "SEMANAL",
      status: cliente.status || "ativo",
    };

    const resposta = await api.post("/criar-cliente-externo", payload, {
      timeout: 15000,
    });

    return resposta.data;
  } catch (error) {
    if (error.response) {
      console.log(
        "Erro API Criar Cliente Externo:",
        JSON.stringify(error.response.data, null, 2)
      );
      throw new Error(
        error.response.data?.erro?.mensagem ||
          error.response.data?.mensagem ||
          "Erro ao cadastrar cliente no servidor"
      );
    }

    if (error.request) {
      throw new Error("Servidor não respondeu, verifique sua conexão.");
    }

    throw new Error(error.message || "Erro inesperado ao cadastrar cliente");
  }
};

