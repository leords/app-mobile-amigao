import AsyncStorage from "@react-native-async-storage/async-storage";
import { ObterLocalizacaoAtual } from "../services/ObterLocalizacaoAtual";
import { dataHoraFormatada } from "./Data";

export const GpsCliente = async (pedido) => {
  try {
    // pegando as coordenadas.
    const localizacao = await ObterLocalizacaoAtual();

    // validando se existe localizacao
    if (!localizacao) {
      console.warn("Localização não disponivel!");
      return;
    }

    // criando um novo array.
    const novoGPS = {
        data: new Date().toISOString(),
        latitude: localizacao.latitude,
        longitude: localizacao.longitude,
        precisao: localizacao.accuracy,
        origem: "externo",
        usuarioId: Number(pedido.usuarioId),
        clienteId: Number(pedido.clienteId)
    };

    // pegando a lista de gps
    const DadosGPS = JSON.parse(await AsyncStorage.getItem("@gps")) || [];
    // adicionando o novo GPS na lista
    await AsyncStorage.setItem("@gps", JSON.stringify([...DadosGPS, novoGPS]));


  } catch (error) {
    console.error("Erro ao salvar localização:", error);
  }
};
