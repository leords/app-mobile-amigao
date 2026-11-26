import { buscarStorage, salvarStorage } from "../storage/ControladorStorage";
import { gerarUUID } from "../utils/Uid";
import { dataFormatada, dataHoraFormatada, dataISO } from "../utils/Data";
import {
  criarPagamentoAPI,
  cancelarPagamentoAPI,
  buscarPagamentosAPI,
} from "../API/pagamentosAPI";
import { abaterSaldoPendenciaLocal } from "./PendenciasService";
import { eAdministrador } from "../utils/permissoes";
import { testeConexao } from "./TesteConexao";

const CHAVE_STORAGE = "@pagamentos";

/**
 * Cria um novo pagamento localmente (offline-first) vinculado a uma pendência
 * Status inicial OBRIGATÓRIO: 'coletado'
 */
export const registrarNovoPagamento = async ({
  pendenciaId,
  pedidoId,
  clienteId,
  clienteNome,
  valor,
  formaPagamentoId,
  formaPagamentoNome,
  observacao = "",
  user,
}) => {
  try {
    if (!pendenciaId) {
      throw new Error(
        "A identificação da pendência é obrigatória para registrar o pagamento."
      );
    }

    const uuid = gerarUUID();
    const dataHoje = dataFormatada();
    const horaAtual = dataHoraFormatada();
    const vendedorNome = user?.nome?.toLowerCase() || "";
    const usuarioId = user?.id || null;

    const novoPagamento = {
      uuid,
      data: dataHoje,
      dataHora: horaAtual,
      timestamp: Date.now(),
      usuarioId,
      vendedor: vendedorNome,
      pendenciaId: Number(pendenciaId),
      pedidoId: pedidoId ? Number(pedidoId) : null,
      clienteId,
      clienteNome,
      valor: Number(valor),
      formaPagamentoId,
      formaPagamentoNome,
      observacao: (observacao || "").trim(),
      status: "coletado", // Inicia sempre com o status coletado
      sincronizado: false,
    };

    // 1. Grava no storage local antes de qualquer requisição de rede (Offline-First)
    const pagamentosAtuais = (await buscarStorage(CHAVE_STORAGE)) || [];
    const listaAtualizada = [novoPagamento, ...pagamentosAtuais];
    await salvarStorage(CHAVE_STORAGE, listaAtualizada);

    // 2. Abate imediatamente o saldo da pendência no cache local
    await abaterSaldoPendenciaLocal({
      pendenciaId,
      valorPago: valor,
    });

    // 3. Se houver conexão com a internet, tenta sincronizar com a API imediatamente
    let sincronizadoOnline = false;
    try {
      const temInternet = await testeConexao().catch(() => false);

      if (temInternet) {
        const retornoAPI = await criarPagamentoAPI(novoPagamento);
        sincronizadoOnline = true;

        const backendId = retornoAPI?.resultado?.id || null;

        // Se deu certo na API, atualiza flag local para sincronizado e guarda o ID do backend
        const listaPosEnvio = listaAtualizada.map((p) =>
          p.uuid === uuid
            ? { ...p, id: backendId || p.id, sincronizado: true }
            : p
        );
        await salvarStorage(CHAVE_STORAGE, listaPosEnvio);
        novoPagamento.sincronizado = true;
        if (backendId) novoPagamento.id = backendId;
      } else {
        console.log(
          "Sem internet no momento: pagamento salvo no storage (@pagamentos) para posterior descarga."
        );
      }
    } catch (apiError) {
      console.log(
        "Aviso: Pagamento salvo apenas localmente (modo offline ou API pendente):",
        apiError.message
      );
    }

    return {
      sucesso: true,
      pagamento: novoPagamento,
      sincronizado: sincronizadoOnline,
    };
  } catch (error) {
    console.error("Erro ao registrar novo pagamento:", error);
    throw new Error(
      error.message || "Não foi possível salvar o pagamento no dispositivo."
    );
  }
};

/**
 * Atualiza o pagamento diretamente para o status 'cancelado'
 */
export const cancelarPagamento = async (uuid) => {
  try {
    const pagamentos = (await buscarStorage(CHAVE_STORAGE)) || [];
    const index = pagamentos.findIndex((p) => p.uuid === uuid);

    if (index === -1) {
      throw new Error("Pagamento não encontrado no dispositivo.");
    }

    const pagamento = pagamentos[index];

    // Altera o status para 'cancelado'
    pagamentos[index] = {
      ...pagamento,
      status: "cancelado",
      dataCancelamento: dataHoraFormatada(),
      sincronizadoCancelamento: false,
    };

    await salvarStorage(CHAVE_STORAGE, pagamentos);

    // Se o pagamento já tinha sido sincronizado com a API (possui ID da API)
    if (pagamento.id) {
      try {
        await cancelarPagamentoAPI(pagamento.id);
        pagamentos[index].sincronizadoCancelamento = true;
        await salvarStorage(CHAVE_STORAGE, pagamentos);
      } catch (apiError) {
        console.log(
          "Aviso: Cancelamento registrado localmente (pendente de sincronização com API):",
          apiError.message
        );
      }
    } else {
      // Se nunca foi para o servidor, o cancelamento local já é suficiente
      pagamentos[index].sincronizadoCancelamento = true;
      await salvarStorage(CHAVE_STORAGE, pagamentos);
    }

    return { sucesso: true };
  } catch (error) {
    console.error("Erro ao cancelar pagamento:", error);
    throw error;
  }
};

/**
 * Lista os pagamentos conciliando cache local (@pagamentos) com o banco de dados (API)
 * Atualiza status para 'baixado' quando alterado pelo financeiro no backend
 */
export const obterPagamentosDoDia = async (user) => {
  try {
    let pagamentosLocais = (await buscarStorage(CHAVE_STORAGE)) || [];
    const dataHoje = dataFormatada();
    const vendedorNome = user?.nome?.toLowerCase();
    const isAdmin = eAdministrador(user);

    // Tenta buscar pagamentos do banco de dados (API) para conciliar e atualizar status (ex: 'baixado' pelo financeiro)
    try {
      // Busca sem restrição de usuarioId para capturar confirmações de baixa feitas pelo financeiro/admin
      const pagamentosAPI = await buscarPagamentosAPI();

      if (Array.isArray(pagamentosAPI) && pagamentosAPI.length > 0) {
        let houveAlteracao = false;

        for (const apiItem of pagamentosAPI) {
          const statusAPI = (apiItem.status || "").toLowerCase();

          // Tenta localizar o pagamento correspondente no storage local por múltiplos critérios
          let index = -1;

          // Critério 1: Pelo ID da API
          if (apiItem.id) {
            index = pagamentosLocais.findIndex(
              (local) => local.id && Number(local.id) === Number(apiItem.id)
            );
          }

          // Critério 2: Pelo Pedido (pedidoId)
          if (index === -1 && apiItem.pendencia?.pedidoId) {
            index = pagamentosLocais.findIndex(
              (local) =>
                local.pedidoId &&
                Number(local.pedidoId) === Number(apiItem.pendencia.pedidoId)
            );
          }

          // Critério 3: Pela Pendência (pendenciaId) e Valor aproximado
          if (index === -1 && apiItem.pendenciaId) {
            index = pagamentosLocais.findIndex(
              (local) =>
                local.pendenciaId &&
                Number(local.pendenciaId) === Number(apiItem.pendenciaId) &&
                Math.abs(Number(local.valor) - Number(apiItem.valor)) < 0.05
            );
          }

          // Critério 4: Pelo Cliente (ID ou Nome) e Valor aproximado
          if (index === -1) {
            index = pagamentosLocais.findIndex((local) => {
              const mesmoClienteId =
                local.clienteId &&
                apiItem.pendencia?.clienteId &&
                Number(local.clienteId) === Number(apiItem.pendencia.clienteId);

              const mesmoClienteNome =
                local.clienteNome &&
                apiItem.pendencia?.cliente?.nome &&
                local.clienteNome.trim().toLowerCase() ===
                  apiItem.pendencia.cliente.nome.trim().toLowerCase();

              const mesmoValor =
                Math.abs(Number(local.valor) - Number(apiItem.valor)) < 0.05;

              return (mesmoClienteId || mesmoClienteNome) && mesmoValor;
            });
          }

          if (index !== -1) {
            // Pagamento encontrado no storage local: atualiza com os dados mais recentes do banco
            const local = pagamentosLocais[index];

            // Não reverte se estiver cancelado localmente pendente de sincronização
            const canceladoLocalPendente =
              local.status === "cancelado" &&
              local.sincronizadoCancelamento === false;

            if (!canceladoLocalPendente) {
              const statusAtualizado = statusAPI || local.status;
              const precisaAtualizar =
                local.status !== statusAtualizado ||
                !local.id ||
                !local.sincronizado;

              if (precisaAtualizar) {
                pagamentosLocais[index] = {
                  ...local,
                  id: apiItem.id,
                  status: statusAtualizado, // Atualiza para 'baixado' se o financeiro deu baixa
                  sincronizado: true,
                  pedidoId: local.pedidoId || apiItem.pendencia?.pedidoId || null,
                  pendenciaId: local.pendenciaId || apiItem.pendenciaId,
                  clienteNome:
                    apiItem.pendencia?.cliente?.nome || local.clienteNome,
                  formaPagamentoNome:
                    apiItem.formaPagamento?.nome || local.formaPagamentoNome,
                };
                houveAlteracao = true;
              }
            }
          } else {
            // Pagamento existe no banco mas não no aparelho: adiciona se pertencer ao vendedor autenticado
            const vendedorCliente = (
              apiItem.pendencia?.cliente?.vendedor || ""
            ).toLowerCase();
            const usuarioNome = (apiItem.usuario?.nome || "").toLowerCase();
            const pertenceAoVendedor =
              isAdmin ||
              vendedorCliente === vendedorNome ||
              usuarioNome === vendedorNome ||
              apiItem.usuarioId === user?.id;

            if (pertenceAoVendedor) {
              const dataObj = apiItem.data ? new Date(apiItem.data) : new Date();
              pagamentosLocais.push({
                uuid: gerarUUID(),
                id: apiItem.id,
                data: dataFormatada(dataObj),
                dataHora: dataHoraFormatada(dataObj),
                timestamp: dataObj.getTime(),
                usuarioId: apiItem.usuarioId || null,
                vendedor: vendedorCliente || vendedorNome || usuarioNome,
                pendenciaId: Number(apiItem.pendenciaId),
                pedidoId: apiItem.pendencia?.pedidoId
                  ? Number(apiItem.pendencia.pedidoId)
                  : null,
                clienteId: apiItem.pendencia?.clienteId || null,
                clienteNome:
                  apiItem.pendencia?.cliente?.nome || "Cliente",
                valor: Number(apiItem.valor),
                formaPagamentoId: apiItem.formaPagamentoId || null,
                formaPagamentoNome:
                  apiItem.formaPagamento?.nome || "À vista",
                observacao: apiItem.observacao || "",
                status: statusAPI || "coletado",
                sincronizado: true,
              });
              houveAlteracao = true;
            }
          }
        }

        // Remove duplicatas caso tenham sido criadas anteriormente
        const idsVistos = new Set();
        pagamentosLocais = pagamentosLocais.filter((p) => {
          if (!p.id) return true;
          if (idsVistos.has(p.id)) return false;
          idsVistos.add(p.id);
          return true;
        });

        if (houveAlteracao) {
          await salvarStorage(CHAVE_STORAGE, pagamentosLocais);
        }
      }
    } catch (errSync) {
      console.log(
        "Aviso: Não foi possível sincronizar pagamentos com a API no momento (utilizando cache local):",
        errSync.message
      );
    }

    // Filtra pelo vendedor autenticado e data (hoje ou últimas 48h/ainda coletados)
    const pagamentosDoDia = pagamentosLocais.filter((p) => {
      const mesmoVendedor =
        isAdmin ||
        p.vendedor === vendedorNome ||
        (p.usuarioId && p.usuarioId === user?.id);

      if (!mesmoVendedor) return false;

      // Exibe pagamentos registrados hoje, das últimas 48h ou que ainda estejam pendentes de baixa ('coletado')
      const mesmoDia = p.data === dataHoje;
      const recente48h =
        p.timestamp && Date.now() - p.timestamp < 48 * 3600 * 1000;
      const aindaColetado = p.status === "coletado";

      return mesmoDia || recente48h || aindaColetado;
    });

    // Ordena do mais recente para o mais antigo
    pagamentosDoDia.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    return pagamentosDoDia;
  } catch (error) {
    console.error("Erro ao buscar pagamentos do dia:", error);
    return [];
  }
};

/**
 * Tenta sincronizar todos os pagamentos pendentes de envio
 */
export const sincronizarPagamentosPendentes = async () => {
  try {
    const temInternet = await testeConexao().catch(() => false);
    if (!temInternet) {
      console.log("Sem conexão: sincronização de pagamentos pendentes ignorada.");
      return;
    }

    const pagamentos = (await buscarStorage(CHAVE_STORAGE)) || [];
    let houveAlteracao = false;

    for (let i = 0; i < pagamentos.length; i++) {
      const item = pagamentos[i];

      // Se ainda não foi sincronizado e está coletado
      if (!item.sincronizado && item.status === "coletado") {
        try {
          const retorno = await criarPagamentoAPI(item);
          pagamentos[i].sincronizado = true;
          if (retorno?.resultado?.id) {
            pagamentos[i].id = retorno.resultado.id;
          }
          houveAlteracao = true;
        } catch (e) {
          // Permanece pendente para próxima tentativa
        }
      }

      // Se foi cancelado e ainda não sincronizou o cancelamento
      if (
        item.status === "cancelado" &&
        item.sincronizadoCancelamento === false
      ) {
        if (item.id) {
          try {
            await cancelarPagamentoAPI(item.id);
            pagamentos[i].sincronizadoCancelamento = true;
            houveAlteracao = true;
          } catch (e) {
            // Permanece pendente
          }
        } else {
          pagamentos[i].sincronizadoCancelamento = true;
          houveAlteracao = true;
        }
      }
    }

    if (houveAlteracao) {
      await salvarStorage(CHAVE_STORAGE, pagamentos);
    }
  } catch (error) {
    console.error("Erro ao sincronizar pagamentos pendentes:", error);
  }
};
