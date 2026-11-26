import { api } from "../utils/conexaoAxios";

/**
 * Busca o total de vendas e quantidade de pedidos para um período e setor especificados.
 * 
 * ROTA: GET /total-vendas-periodo/:setor?dataInicio=YYYY-MM-DD&dataFim=YYYY-MM-DD&vendedor=nome
 * Retorno esperado: { totalVendas: number, quantidadePedidos: number }
 */
export const buscarTotalVendasPeriodo = async ({
  setor = "externo",
  dataInicio,
  dataFim,
  vendedor,
} = {}) => {
  try {
    const resposta = await api.get(`/total-vendas-periodo/${setor}`, {
      params: {
        dataInicio,
        dataFim,
        vendedor: vendedor || undefined,
      },
    });

    return resposta.data;
  } catch (error) {
    if (error.response?.data?.mensagem) {
      throw new Error(error.response.data.mensagem);
    }
    if (error.request) {
      throw new Error("Servidor não respondeu, tente novamente");
    }
    throw new Error(error.message || "Erro ao buscar total de vendas por período");
  }
};

/**
 * Busca o total por forma de pagamento para um período e setor especificados.
 * 
 * ROTA: GET /total-por-forma-pagamento/:setor?dataInicio=YYYY-MM-DD&dataFim=YYYY-MM-DD&vendedor=nome
 * Retorno esperado: { resultado: { [chaveForma]: valor }, total: number, interno: number }
 */
export const buscarTotalPorFormaPagamento = async ({
  setor = "externo",
  dataInicio,
  dataFim,
  vendedor,
} = {}) => {
  try {
    const resposta = await api.get(`/total-por-forma-pagamento/${setor}`, {
      params: {
        dataInicio,
        dataFim,
        vendedor: vendedor || undefined,
      },
    });

    return resposta.data;
  } catch (error) {
    if (error.response?.data?.mensagem) {
      throw new Error(error.response.data.mensagem);
    }
    if (error.request) {
      throw new Error("Servidor não respondeu, tente novamente");
    }
    throw new Error(error.message || "Erro ao buscar totais por forma de pagamento");
  }
};

/**
 * Busca os dados de vendas mês a mês para o ano fixado (Janeiro a Dezembro).
 * Realiza as requisições em paralelo para cada um dos 12 meses.
 */
export const buscarVendasMesAMes = async ({
  setor = "externo",
  ano = new Date().getFullYear(),
  vendedor,
} = {}) => {
  const nomesMeses = [
    "Jan",
    "Fev",
    "Mar",
    "Abr",
    "Mai",
    "Jun",
    "Jul",
    "Ago",
    "Set",
    "Out",
    "Nov",
    "Dez",
  ];

  const nomesMesesCompletos = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ];

  const promessas = nomesMeses.map(async (sigla, index) => {
    const mesNumero = index + 1;
    const mesFormatado = String(mesNumero).padStart(2, "0");
    const dataInicio = `${ano}-${mesFormatado}-01`;
    const ultimoDia = new Date(ano, mesNumero, 0).getDate();
    const dataFim = `${ano}-${mesFormatado}-${String(ultimoDia).padStart(2, "0")}`;

    try {
      const dados = await buscarTotalVendasPeriodo({
        setor,
        dataInicio,
        dataFim,
        vendedor,
      });

      return {
        mes: sigla,
        mesCompleto: nomesMesesCompletos[index],
        mesIndex: index,
        mesNumero,
        dataInicio,
        dataFim,
        totalVendas: Number(dados?.totalVendas) || 0,
        quantidadePedidos: Number(dados?.quantidadePedidos) || 0,
      };
    } catch (err) {
      console.log(`Erro ao buscar dados do mês ${sigla}:`, err?.message);
      return {
        mes: sigla,
        mesCompleto: nomesMesesCompletos[index],
        mesIndex: index,
        mesNumero,
        dataInicio,
        dataFim,
        totalVendas: 0,
        quantidadePedidos: 0,
      };
    }
  });

  const resultados = await Promise.all(promessas);
  return resultados;
};
