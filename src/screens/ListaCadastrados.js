import React, { useState, useCallback } from "react";
import {
  FlatList,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { buscarStorage } from "../storage/ControladorStorage";

export default function ListaCadastro() {
  const navegacao = useNavigation();
  const [novosCadastros, setNovosCadastros] = useState([]);
  const [carregando, setCarregando] = useState(true);

  const buscarNovosCadastros = async () => {
    try {
      const dados = (await buscarStorage("@cadastro")) || [];
      setNovosCadastros(Array.isArray(dados) ? dados : []);
    } catch (error) {
      console.log("Erro ao carregar cadastros:", error);
    } finally {
      setCarregando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setCarregando(true);
      buscarNovosCadastros();
    }, [])
  );

  const renderizarCadastro = ({ item }) => {
    const nomeVendedor =
      typeof item.user === "object"
        ? item.user?.nome
        : item.user || "Não informado";

    return (
      <View style={styles.card}>
        {/* Topo do Card: Nome e Tag */}
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.clienteNome} numberOfLines={1}>
              {item.nome}
            </Text>
            <Text style={styles.clienteData}>
              Cadastrado em {item.data || "Hoje"}
            </Text>
          </View>

          <View style={styles.badgeNovo}>
            <Text style={styles.textoBadgeNovo}>CADASTRADO</Text>
          </View>
        </View>

        {/* Linha de Dados */}
        <View style={styles.corpoCard}>
          <View style={styles.linhaInfo}>
            <Ionicons name="finger-print-outline" size={14} color="#6C757D" />
            <Text style={styles.labelInfo}>Doc:</Text>
            <Text style={styles.valorInfo}>
              {item.identificadorUnico || "Não informado"}
            </Text>
          </View>

          <View style={styles.linhaInfo}>
            <Ionicons name="location-outline" size={14} color="#6C757D" />
            <Text style={styles.labelInfo}>Local:</Text>
            <Text style={styles.valorInfo} numberOfLines={1}>
              {item.cidade ? `${item.cidade} - ` : ""}
              {item.endereco || "Endereço não informado"}
            </Text>
          </View>

          <View style={styles.linhaInfo}>
            <Ionicons name="call-outline" size={14} color="#6C757D" />
            <Text style={styles.labelInfo}>Tel:</Text>
            <Text style={styles.valorInfo}>
              {item.telefone || "Não informado"}
            </Text>
          </View>
        </View>

        {/* Rodapé: Rota e Vendedor */}
        <View style={styles.rodapeCard}>
          <View style={styles.tagRota}>
            <Ionicons name="calendar-outline" size={13} color="#198754" />
            <Text style={styles.textoTagRota}>
              {item.atendimento || "Sem rota"} • {item.frequencia || "Semanal"}
            </Text>
          </View>

          <View style={styles.tagVendedor}>
            <Ionicons name="person-outline" size={13} color="#495057" />
            <Text style={styles.textoTagVendedor}>{nomeVendedor}</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* CABEÇALHO */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.botaoVoltar}
          onPress={() => navegacao.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#212529" />
          <Text style={styles.textoVoltar}>Voltar</Text>
        </TouchableOpacity>

        <Text style={styles.tituloHeader}>Clientes Cadastrados</Text>

        <TouchableOpacity
          style={styles.botaoNovo}
          onPress={() => navegacao.navigate("CadastroCliente")}
        >
          <Ionicons name="add-circle" size={32} color="#198754" />
        </TouchableOpacity>
      </View>

      {/* PAINEL DE RESUMO */}
      <View style={styles.painelResumo}>
        <Text style={styles.resumoTitulo}>
          Cadastros Realizados no Aparelho
        </Text>
        <Text style={styles.resumoContador}>
          {novosCadastros.length}{" "}
          {novosCadastros.length === 1 ? "cliente salvo" : "clientes salvos"}
        </Text>
      </View>

      {/* LISTA */}
      {carregando ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#198754" />
          <Text style={styles.textoLoading}>Carregando cadastros...</Text>
        </View>
      ) : (
        <FlatList
          data={novosCadastros}
          keyExtractor={(_, index) => index.toString()}
          renderItem={renderizarCadastro}
          contentContainerStyle={styles.listaContainer}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.vazioContainer}>
              <MaterialIcons name="person-off" size={60} color="#CED4DA" />
              <Text style={styles.vazioTitulo}>Nenhum cliente cadastrado</Text>
              <Text style={styles.vazioTexto}>
                Os novos clientes cadastrados no aparelho aparecerão aqui.
              </Text>
              <TouchableOpacity
                style={styles.botaoCriarPrimeiro}
                onPress={() => navegacao.navigate("CadastroCliente")}
              >
                <Ionicons
                  name="add"
                  size={20}
                  color="#FFFFFF"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.textoCriarPrimeiro}>Novo Cliente</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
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
    paddingTop: 45,
    paddingBottom: 14,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E9ECEF",
  },
  botaoVoltar: {
    flexDirection: "row",
    alignItems: "center",
  },
  textoVoltar: {
    fontSize: 14,
    color: "#212529",
    marginLeft: 4,
    fontWeight: "500",
  },
  tituloHeader: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#212529",
  },
  botaoNovo: {
    padding: 2,
  },
  painelResumo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E9ECEF",
  },
  resumoTitulo: {
    fontSize: 13,
    color: "#495057",
    fontWeight: "500",
  },
  resumoContador: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#198754",
  },
  listaContainer: {
    padding: 14,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  clienteNome: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#212529",
  },
  clienteData: {
    fontSize: 11,
    color: "#ADB5BD",
    marginTop: 2,
  },
  badgeNovo: {
    backgroundColor: "#E8F5E9",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  textoBadgeNovo: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#198754",
  },
  corpoCard: {
    backgroundColor: "#F8F9FA",
    borderRadius: 8,
    padding: 10,
    gap: 6,
  },
  linhaInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  labelInfo: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6C757D",
  },
  valorInfo: {
    fontSize: 12,
    color: "#212529",
    flex: 1,
  },
  rodapeCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F3F5",
  },
  tagRota: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  textoTagRota: {
    fontSize: 11,
    color: "#198754",
    fontWeight: "600",
  },
  tagVendedor: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  textoTagVendedor: {
    fontSize: 11,
    color: "#6C757D",
    textTransform: "capitalize",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  textoLoading: {
    marginTop: 10,
    fontSize: 14,
    color: "#6C757D",
  },
  vazioContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  vazioTitulo: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#495057",
    marginTop: 14,
  },
  vazioTexto: {
    fontSize: 13,
    color: "#6C757D",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 20,
  },
  botaoCriarPrimeiro: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#198754",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  textoCriarPrimeiro: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
  },
});
