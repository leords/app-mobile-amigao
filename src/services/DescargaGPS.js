import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { EnviarSolicitacaoGPSPlanilha } from "./EnviarSolicitacaoGPSPlanilha.js";
import { removerStorage, salvarStorage } from "../storage/ControladorStorage.js";
import { criarLocalizacao } from "../API/criarLocalizacao.js";

export const DescargaGPS = async () => {

  // busca localizações salvos no storage
  const listaGPS = JSON.parse(await AsyncStorage.getItem("@gps")) || [];

  console.log('Lista de GPS: ', listaGPS)

  // validando se tem localizações não enviados.
  if (listaGPS.length === 0) { 
    Alert.alert("Nenhum GPS novo para enviar.");
      return;
  }

  try {
      // enviando requisição para API
      const resposta = await criarLocalizacao(listaGPS);

      // por ser dentro de um try/catch só chegará até aqui, caso o retorno da API seja 200=ok.
      await removerStorage("@gps");
      

  } catch (error) {
      console.error("Erro ao enviar GPS:", error);
      console.log("Nenhum GPS novo para enviar.");
  }
};
