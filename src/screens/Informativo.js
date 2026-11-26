import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, Linking } from "react-native";
import Cabecalho from "../components/Cabecalho";
import Constants from "expo-constants";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAuth } from "../context/AuthContext";

// Idealmente isso viria de um arquivo de config separado ou de uma API
const DADOS_EMPRESA = {
  nome: "Amigão Distribuidora de Bebidas",
  cnpj: "41.836.758/0001-41",
  endereco: "Rua Pastor George Weger, 120 - Centro, 89460-144",
  telefones: [
    { label: "Fixo", numero: "4736222148" },
    { label: "Delivery", numero: "47987650404" },
    { label: "Suporte", numero: "47984126073" },
  ],
  conta: "17874-8",
  agencia: "0341 - Bradesco",
};

export default function Informativo() {
  const imagem = require("../assets/logo.png");
  const { sair } = useAuth();

  const versaoApp = Constants.expoConfig?.version ?? "—";

  const confirmarDeslogar = () => {
    Alert.alert(
      "Sair",
      "Tem certeza que deseja sair da sua conta?",
      [
        { text: "Não", style: "cancel" },
        { text: "Sim", style: "destructive", onPress: sair },
      ]
    );
  };

  const ligarPara = (numero) => {
    Linking.openURL(`tel:${numero}`).catch(() =>
      Alert.alert("Erro", "Não foi possível iniciar a ligação.")
    );
  };

  const formatarTelefone = (numero) =>
    numero.replace(/(\d{2})(\d{4,5})(\d{4})/, "($1) $2-$3");

  return (
    <ScrollView
      style={estilos.containerTela}
      contentContainerStyle={estilos.conteudo}
      showsVerticalScrollIndicator={false}
    >
      <Cabecalho image={imagem} />

      {/* DADOS EMPRESARIAIS */}
      <View style={estilos.secao}>
        <View style={estilos.cabecalhoSecao}>
          <View style={estilos.iconeWrapper}>
            <Ionicons name="business-outline" size={16} color="#F15B6C" />
          </View>
          <Text style={estilos.tituloSecao}>Dados Empresariais</Text>
        </View>

        <View style={estilos.linhaInfo}>
          <Ionicons name="storefront-outline" size={16} color="#9A9A9A" style={estilos.iconeLinha} />
          <View style={estilos.conteudoLinha}>
            <Text style={estilos.etiqueta}>Nome da empresa</Text>
            <Text style={estilos.texto}>{DADOS_EMPRESA.nome}</Text>
          </View>
        </View>

        <View style={estilos.divisor} />

        <View style={estilos.linhaInfo}>
          <Ionicons name="document-text-outline" size={16} color="#9A9A9A" style={estilos.iconeLinha} />
          <View style={estilos.conteudoLinha}>
            <Text style={estilos.etiqueta}>CNPJ</Text>
            <Text style={estilos.texto}>{DADOS_EMPRESA.cnpj}</Text>
          </View>
        </View>

        <View style={estilos.divisor} />

        <View style={estilos.linhaInfo}>
          <Ionicons name="location-outline" size={16} color="#9A9A9A" style={estilos.iconeLinha} />
          <View style={estilos.conteudoLinha}>
            <Text style={estilos.etiqueta}>Endereço</Text>
            <Text style={estilos.texto}>{DADOS_EMPRESA.endereco}</Text>
          </View>
        </View>

        <View style={estilos.divisor} />

        <View style={estilos.linhaInfo}>
          <Ionicons name="call-outline" size={16} color="#9A9A9A" style={estilos.iconeLinha} />
          <View style={estilos.conteudoLinha}>
            <Text style={estilos.etiqueta}>Telefones</Text>
            {DADOS_EMPRESA.telefones.map((tel) => (
              <TouchableOpacity
                key={tel.label}
                onPress={() => ligarPara(tel.numero)}
                style={estilos.itemTelefone}
                activeOpacity={0.6}
              >
                <Text style={estilos.textoLink}>
                  {tel.label}: {formatarTelefone(tel.numero)}
                </Text>
                <Ionicons name="call" size={13} color="#1a73e8" />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={estilos.divisor} />

        <View style={estilos.linhaInfo}>
          <Ionicons name="card-outline" size={16} color="#9A9A9A" style={estilos.iconeLinha} />
          <View style={estilos.conteudoLinha}>
            <Text style={estilos.etiqueta}>Conta bancária</Text>
            <Text style={estilos.texto}>{DADOS_EMPRESA.conta}</Text>
          </View>
        </View>

        <View style={estilos.divisor} />

        <View style={estilos.linhaInfo}>
          <Ionicons name="business" size={16} color="#9A9A9A" style={estilos.iconeLinha} />
          <View style={estilos.conteudoLinha}>
            <Text style={estilos.etiqueta}>Agência</Text>
            <Text style={estilos.texto}>{DADOS_EMPRESA.agencia}</Text>
          </View>
        </View>
      </View>

      {/* BOTÃO DE DESLOGAR */}
      <View style={estilos.containerBotaoSair}>
        <TouchableOpacity
          style={estilos.botaoSair}
          onPress={confirmarDeslogar}
          accessibilityRole="button"
          accessibilityLabel="Sair da conta"
          activeOpacity={0.85}
        >
          <FontAwesome name="sign-out" size={20} color="white" />
          <Text style={estilos.textoBotaoSair}>Sair da conta</Text>
        </TouchableOpacity>
        <Text style={estilos.textoVersao}>Versão do aplicativo: {versaoApp} · @2026</Text>
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  containerTela: {
    flex: 1,
    backgroundColor: "#F5F6FA",
    
  },
  conteudo: {
    padding: 16,
    paddingBottom: 40,
  },

  secao: {
    marginTop: 16,
    padding: 16,
    borderRadius: 14,
    backgroundColor: "#FFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },

  cabecalhoSecao: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  iconeWrapper: {
    backgroundColor: "#FFF0F1",
    borderRadius: 8,
    padding: 6,
  },
  tituloSecao: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1A1A1A",
  },

  linhaInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 10,
  },
  iconeLinha: {
    marginTop: 2,
    marginRight: 10,
  },
  conteudoLinha: {
    flex: 1,
  },
  divisor: {
    height: 1,
    backgroundColor: "#F0F0F0",
  },

  etiqueta: {
    fontWeight: "600",
    fontSize: 12,
    color: "#9A9A9A",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    marginBottom: 3,
  },
  texto: {
    fontWeight: "400",
    fontSize: 14,
    color: "#1A1A1A",
    lineHeight: 20,
  },

  itemTelefone: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  textoLink: {
    color: "#1a73e8",
    fontSize: 14,
    fontWeight: "500",
  },

  containerBotaoSair: {
    marginTop: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  botaoSair: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E63946",
    height: 48,
    width: "85%",
    borderRadius: 12,
    shadowColor: "#E63946",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  textoBotaoSair: {
    fontSize: 15,
    fontWeight: "700",
    color: "white",
  },
  textoVersao: {
    marginTop: 20,
    fontWeight: "300",
    fontSize: 12,
    color: "#9A9A9A",
  },
});
