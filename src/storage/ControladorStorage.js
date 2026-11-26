import AsyncStorage from "@react-native-async-storage/async-storage";

// Busca dados
export const buscarStorage = async (chave) => {
  try {
    const dados = await AsyncStorage.getItem(chave);
    return dados ? JSON.parse(dados) : [];
  } catch (error) {
    console.error(`Erro ao buscar dados da chave ${chave}`, error);
    return [];
  }
};

// Salvar dados
export const salvarStorage = async (chave, valor) => {
  try {
    await AsyncStorage.setItem(chave, JSON.stringify(valor));
  } catch (error) {
    console.error(`Erro ao salvar dados na chave ${chave}:`, error);
  }
};

// Remove dados
export const removerStorage = async (chave) => {
  try {
    await AsyncStorage.removeItem(chave);
  } catch (error) {
    console.error(`Erro ao remover a chave ${chave}:`, error);
  }
};

// Adicionar um novo pedido a mais na lista
export const adicionarStorage = async (chave, novoPedido) => {
  try {
    let pedidosAtuais = await buscarStorage(chave);

    // Se não for um array, transforme para um array vazio.
    if (!Array.isArray(pedidosAtuais)) pedidosAtuais = [];

    const novosPedidos = [...pedidosAtuais, novoPedido];

    // Salva novamente no storage
    await salvarStorage(chave, novosPedidos);

    console.log("Pedido adicionado com sucesso na chave:", chave);

    return novoPedido; 
  } catch (error) {
    console.error(`Erro ao adicionar pedido na chave ${chave}`, error);
  }
};

export const removerPedidoPorIndiceDoStorage = async (indice) => {
  try {
    // Buscar pedidos no storaged
    const pedidos = await buscarStorage("@pedidos");
    const pedidosLista = await buscarStorage("@pedidoParaLista");

    console.log('Tamanho de pedidos: ', pedidos.length)
    console.log('Tamanho de pedidosLista: ', pedidosLista.length)

    // validando pedidos e pedidosLista.
    if (!pedidos || pedidos.length === 0 || !pedidosLista || pedidosLista.length === 0) {
      console.log("Nenhum pedido encontrado.");
      return;
    }

    // Validando se o indice passado está dentro das possibilidades de pedidos.
    if (indice < 0 || indice >= pedidos.length || indice >= pedidosLista.length) {
      console.warn("Índice inválido.");
      console.log("Índice inválido.");
      return;
    }

    // criando um array, filtrando todos os pedidos com indice diferente do passado
    const pedidosAtualizados = pedidos.filter((_, i) => i !== indice);
    await salvarStorage("@pedidos", pedidosAtualizados);

    // criando um array, filtrando todos os pedidos com indice diferente do passado
    const pedidosListaAtualizados = pedidosLista.filter((_, i) => i !== indice);
    await salvarStorage("@pedidoParaLista", pedidosListaAtualizados);


    // cria um historico de pedidos deletados.
    const pedidosDeletadosAnteriores = await buscarStorage("@pedidosDeletados");
    const pedidoDeletado = pedidos.filter((_, i) => i === indice);
    const novosDeletados = [...pedidosDeletadosAnteriores, ...pedidoDeletado];

    // atualiza lista de pedidosDeletados com array novo
    await salvarStorage("@pedidosDeletados", novosDeletados);
 
    console.log("Pedido deletado com sucesso.");
  } catch (error) {
    console.error("Erro ao deletar o pedido", error);
  }
};

// Atualiza um pedido existente no storage local (em memória) pelo UUID
export const atualizarPedidoNoStorage = async (uuid, dadosPedido, dadosPedidoLista) => {
  try {
    const pedidos = await buscarStorage("@pedidos");
    const pedidosLista = await buscarStorage("@pedidoParaLista");

    if (Array.isArray(pedidos)) {
      const novosPedidos = pedidos.map((p) =>
        p.uuid === uuid ? { ...p, ...dadosPedido } : p
      );
      await salvarStorage("@pedidos", novosPedidos);
    }

    if (Array.isArray(pedidosLista)) {
      const novosPedidosLista = pedidosLista.map((p) =>
        p.uuid === uuid ? { ...p, ...dadosPedidoLista } : p
      );
      await salvarStorage("@pedidoParaLista", novosPedidosLista);
    }

    console.log("Pedido atualizado com sucesso no storage:", uuid);
    return true;
  } catch (error) {
    console.error("Erro ao atualizar pedido no storage:", error);
    throw error;
  }
};

// Remove um pedido do storage pelo UUID
export const removerPedidoPorUUIDDoStorage = async (uuid) => {
  try {
    const pedidos = (await buscarStorage("@pedidos")) || [];
    const pedidosLista = (await buscarStorage("@pedidoParaLista")) || [];

    const pedidosAtualizados = pedidos.filter((p) => p.uuid !== uuid);
    await salvarStorage("@pedidos", pedidosAtualizados);

    const pedidosListaAtualizados = pedidosLista.filter((p) => p.uuid !== uuid);
    await salvarStorage("@pedidoParaLista", pedidosListaAtualizados);

    const pedidosDeletadosAnteriores = (await buscarStorage("@pedidosDeletados")) || [];
    const pedidoDeletado = pedidos.filter((p) => p.uuid === uuid);
    if (pedidoDeletado.length > 0) {
      await salvarStorage("@pedidosDeletados", [...pedidosDeletadosAnteriores, ...pedidoDeletado]);
    }

    console.log("Pedido removido por UUID com sucesso:", uuid);
    return true;
  } catch (error) {
    console.error("Erro ao deletar pedido por UUID:", error);
    return false;
  }
};

