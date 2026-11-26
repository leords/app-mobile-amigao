import * as Network from "expo-network";

export const testeConexao = async () => {
  try {
    const networkState = await Network.getNetworkStateAsync();
    // Em redes locais/Wi-Fi interno, isInternetReachable pode ser falso ou null
    // mesmo com conexão ativa ao servidor da distribuidora.
    return !!networkState.isConnected;
  } catch {
    return false;
  }
};
