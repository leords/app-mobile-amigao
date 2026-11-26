import { buscarStorage, salvarStorage } from "../storage/ControladorStorage";
import { buscarPendenciasAPI } from "../API/buscarPendencias";
import { obterFiltroVendedor } from "../utils/permissoes";

const CHAVE_STORAGE = "@pendencias";

/**
 * Carrega a lista de pendências ativas.
 * Tenta buscar da API primeiro e atualiza o cache local. Se offline, retorna o cache local.
 *
 * @param {Object} options
 * @param {Object} options.user - Usuário logado
 * @param {boolean} options.forcarAPI - Se true, força chamada na API mesmo que haja cache
 * @returns {Promise<Array>} Lista de pendências
 */
export const carregarPendencias = async ({ user, forcarAPI = false } = {}) => {
  const vendedor = obterFiltroVendedor(user);

  try {
    const params = {
      status: "ativas",
    };
    if (vendedor) {
      params.vendedor = vendedor;
    }

    // Busca da API
    const pendenciasAPI = await buscarPendenciasAPI(params);

    if (Array.isArray(pendenciasAPI)) {
      // Salva no storage local para uso offline
      await salvarStorage(CHAVE_STORAGE, pendenciasAPI);
      return pendenciasAPI;
    }
  } catch (error) {
    console.log(
      "Aviso: Não foi possível atualizar pendências pela API. Carregando do cache local:",
      error.message
    );
  }

  // Fallback: carrega do storage local
  const pendenciasLocais = (await buscarStorage(CHAVE_STORAGE)) || [];
  return Array.isArray(pendenciasLocais) ? pendenciasLocais : [];
};

/**
 * Abate o saldo devedor de uma pendência localmente no storage.
 * Garante que a interface reflita imediatamente o novo saldo mesmo offline.
 *
 * @param {Object} options
 * @param {number} options.pendenciaId - ID da pendência
 * @param {number} options.valorPago - Valor do pagamento
 */
export const abaterSaldoPendenciaLocal = async ({ pendenciaId, valorPago }) => {
  try {
    const pendencias = (await buscarStorage(CHAVE_STORAGE)) || [];
    const index = pendencias.findIndex((p) => p.id === Number(pendenciaId));

    if (index !== -1) {
      const p = pendencias[index];
      const novoValorPago = (Number(p.valorPago) || 0) + Number(valorPago);
      const novoSaldo = Math.max(0, Number(p.valor) - novoValorPago);
      const novoStatus = novoSaldo <= 0.001 ? "fechada" : "parcial";

      pendencias[index] = {
        ...p,
        valorPago: novoValorPago,
        saldoDevedor: novoSaldo,
        status: novoStatus,
      };

      await salvarStorage(CHAVE_STORAGE, pendencias);
    }
  } catch (error) {
    console.error("Erro ao abater saldo da pendência localmente:", error);
  }
};

/**
 * Agrupa as pendências ativas por cliente para facilitar a listagem e seleção.
 *
 * @param {Array} pendencias - Lista bruta de pendências
 * @returns {Array} Lista de clientes enriquecida com suas pendências e totais
 */
export const agruparPendenciasPorCliente = (pendencias = []) => {
  if (!Array.isArray(pendencias)) return [];

  const mapaClientes = new Map();

  for (const item of pendencias) {
    // Considera apenas pendências com saldo devedor positivo e status diferente de fechada/cancelada
    if (
      item.status === "fechada" ||
      item.status === "cancelada" ||
      Number(item.saldoDevedor) <= 0
    ) {
      continue;
    }

    const clienteId = item.clienteId;
    const clienteDados = item.cliente || {};

    if (!mapaClientes.has(clienteId)) {
      mapaClientes.set(clienteId, {
        id: clienteId,
        nome: clienteDados.nome || `Cliente #${clienteId}`,
        fantasia: clienteDados.fantasia || "",
        telefone: clienteDados.telefone || "",
        vendedor: clienteDados.vendedor || "",
        atendimento: clienteDados.atendimento || "",
        totalDevedor: 0,
        quantidadePendencias: 0,
        pendencias: [],
      });
    }

    const clienteObj = mapaClientes.get(clienteId);
    clienteObj.totalDevedor += Number(item.saldoDevedor) || 0;
    clienteObj.quantidadePendencias += 1;
    clienteObj.pendencias.push(item);
  }

  // Converte para array e ordena em ordem alfabética de cliente
  const resultado = Array.from(mapaClientes.values());
  resultado.sort((a, b) => a.nome.localeCompare(b.nome));

  return resultado;
};

