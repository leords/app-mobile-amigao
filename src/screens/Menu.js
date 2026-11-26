import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  TouchableOpacity,
  Alert,
} from "react-native";
import {
  Ionicons,
  MaterialIcons,
  FontAwesome6,
} from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import BotaoPaginaInicio from "../components/BotaoPaginaInicio";
import { useAuth } from "../context/AuthContext";
import { dataFormatada, pegarDiaSemanaHoje } from "../utils/Data";
import { eAdministrador } from "../utils/permissoes";

const MENU_ITENS = [
  {
    key: "rota",
    bgColor: "#F26B1D",
    destino: "ClientRoute",
    icone: <Ionicons name="map" size={24} color="#FFFFFF" />,
    nome: "Minha rota",
    subtitulo: "Clientes de hoje",
  },
  {
    key: "pedidos",
    bgColor: "#EF3C28",
    destino: "ListOrder",
    icone: <Ionicons name="receipt" size={24} color="#FFFFFF" />,
    nome: "Pedidos",
    subtitulo: "Histórico e vendas",
  },
  {
    key: "pagamentos",
    bgColor: "#198754",
    destino: "ListaPagamentos",
    icone: <MaterialIcons name="payments" size={26} color="#FFFFFF" />,
    nome: "Pagamentos",
    subtitulo: "Baixas e débitos",
  },
  {
    key: "novoCliente",
    bgColor: "#DC3545",
    destino: "NovoCliente",
    icone: <Ionicons name="person-add" size={24} color="#FFFFFF" />,
    nome: "Novo cliente",
    subtitulo: "Cadastro no banco",
  },
  {
    key: "pix",
    bgColor: "#FD7E14",
    destino: "GerarQRCode",
    icone: <FontAwesome6 name="pix" size={22} color="#FFFFFF" />,
    nome: "Cobrança Pix",
    subtitulo: "QR Code imediato",
  },
  {
    key: "ForaRota",
    bgColor: "#FFA500",
    destino: "Client",
    icone: <Ionicons name="navigate-circle" size={26} color="#FFFFFF" />,
    nome: "Fora de rota",
    subtitulo: "Busca geral",
  },
  {
    key: "vendas",
    bgColor: "#343A40",
    destino: "SalesDay",
    icone: <Ionicons name="stats-chart" size={24} color="#FFFFFF" />,
    nome: "Minhas vendas",
    subtitulo: "Relatório do dia",
  },
  {
    key: "produtos",
    bgColor: "#495057",
    destino: "Product",
    icone: <Ionicons name="cube" size={24} color="#FFFFFF" />,
    nome: "Produtos",
    subtitulo: "Catálogo e estoque",
  },
  {
    key: "comunicacao",
    bgColor: "#E67E22",
    destino: "Communication",
    icone: <Ionicons name="cloud-upload" size={24} color="#FFFFFF" />,
    nome: "Comunicação",
    subtitulo: "Descarga e carga",
  },
  {
    key: "info",
    bgColor: "#6C757D",
    destino: "Info",
    icone: <Ionicons name="information-circle" size={24} color="#FFFFFF" />,
    nome: "Informações",
    subtitulo: "Dados do sistema",
  },
];

export default function Menu() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const logo = require("../assets/logo_name_horizontal.png");

  const confirmarSaida = () => {
    Alert.alert(
      "Sair da Conta",
      "Deseja realmente desconectar e sair do aplicativo?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Sair",
          style: "destructive",
          onPress: () => navigation.navigate("Logout"),
        },
      ]
    );
  };

  const isAdmin = eAdministrador(user);

  return (
    <View style={styles.container}>
      {/* CABEÇALHO */}
      <View style={styles.header}>
        <View style={styles.containerLogo}>
          <Image source={logo} style={styles.logo} />
        </View>

        <TouchableOpacity
          style={styles.botaoSair}
          onPress={confirmarSaida}
          activeOpacity={0.7}
          accessibilityLabel="Sair da conta"
        >
          <Ionicons name="log-out-outline" size={20} color="#DC3545" />
          <Text style={styles.textoSair}>Sair</Text>
        </TouchableOpacity>
      </View>

      {/* BANNER DE BOAS-VINDAS E PERFIL */}
      <View style={styles.painelUsuario}>
        <View style={styles.infoUsuario}>
          <Text style={styles.saudacao}>
            Olá, <Text style={styles.nomeDestaque}>{user?.nome || "Vendedor"}</Text>
          </Text>
          <Text style={styles.dataAtual}>
            {pegarDiaSemanaHoje()} • {dataFormatada()}
          </Text>
        </View>

        <View style={[styles.badgePerfil, isAdmin && styles.badgeAdmin]}>
          <Ionicons
            name={isAdmin ? "shield-checkmark" : "person"}
            size={12}
            color={isAdmin ? "#0D6EFD" : "#198754"}
          />
          <Text style={[styles.textoBadgePerfil, isAdmin && styles.textoAdmin]}>
            {isAdmin ? "ADMINISTRADOR" : "FORÇA DE VENDAS"}
          </Text>
        </View>
      </View>

      {/* GRID DE BOTÕES DO MENU */}
      <ScrollView
        contentContainerStyle={styles.containerBotoes}
        showsVerticalScrollIndicator={false}
      >
        {MENU_ITENS.map((item) => (
          <BotaoPaginaInicio
            key={item.key}
            BGcolor={item.bgColor}
            destinationPage={item.destino}
            image={item.icone}
            name={item.nome}
            subtitulo={item.subtitulo}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 42,
    paddingBottom: 8,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E9ECEF",
  },
  containerLogo: {
    width: 200,
    height: 65,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  logo: {
    width: 200,
    height: 65,
    resizeMode: "cover",
  },
  botaoSair: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF5F5",
    borderWidth: 1,
    borderColor: "#FFCDD2",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 5,
  },
  textoSair: {
    fontSize: 12,
    fontWeight: "600",
    color: "#DC3545",
  },
  painelUsuario: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E9ECEF",
  },
  infoUsuario: {
    flex: 1,
    marginRight: 8,
  },
  saudacao: {
    fontSize: 15,
    color: "#212529",
  },
  nomeDestaque: {
    fontWeight: "bold",
    color: "#198754",
  },
  dataAtual: {
    fontSize: 12,
    color: "#6C757D",
    marginTop: 2,
    textTransform: "capitalize",
  },
  badgePerfil: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    borderWidth: 1,
    borderColor: "#C8E6C9",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  badgeAdmin: {
    backgroundColor: "#E7F1FF",
    borderColor: "#B6D4FE",
  },
  textoBadgePerfil: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#198754",
  },
  textoAdmin: {
    color: "#0D6EFD",
  },
  containerBotoes: {
    padding: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
    paddingBottom: 36,
  },
});
