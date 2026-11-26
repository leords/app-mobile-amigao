import React, { useMemo, useState, useCallback } from "react";
import {
  View,
  TextInput,
  FlatList,
  Text,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Progress from "react-native-progress";
import Cabecalho from "../components/Cabecalho";
import { usarProdutos } from "../context/ProdutosContext";
import { formatarMoeda } from "../utils/formatarMoeda";

export default function ListaProduto() {
  const imagem = require("../assets/vasilhames.png");

  const [busca, setBusca] = useState("");

  const { produtos, carregandoProdutos, atualizarProdutos } = usarProdutos();

  const produtosFiltrados = useMemo(() => {
    const texto = busca.trim().toLowerCase();
    if (!texto) return produtos;
    return produtos.filter(
      (p) => typeof p?.nome === "string" && p.nome.toLowerCase().includes(texto)
    );
  }, [produtos, busca]);

  const renderizarItem = useCallback(
    ({ item }) => (
      <View style={estilos.item}>
        <View style={estilos.containerDescricao}>
          <Text style={estilos.nome} numberOfLines={2}>
            {item.nome}
          </Text>
          <View style={estilos.tagSegmento}>
            <Text style={estilos.segmento} numberOfLines={1}>
              {item.segmento}
            </Text>
          </View>
        </View>

        <View style={estilos.containerPreco}>
          <Text style={estilos.preco}>
            R$ {formatarMoeda(Number(item.precoVenda))}
          </Text>
          <View style={estilos.unidade}>
            <Text style={estilos.quantidade}>{item.quantidade} und</Text>
            <Text style={estilos.separador}>·</Text>
            <Text style={estilos.precoUnidade}>
              R$ {formatarMoeda(Number(item.precoUndVenda))}
            </Text>
          </View>
        </View>
      </View>
    ),
    []
  );

  const keyExtractor = useCallback(
    (item, index) => item?.id?.toString() ?? index.toString(),
    []
  );

  return (
    <View style={estilos.container}>
      <Cabecalho
        onPress={atualizarProdutos}
        icone={"reload"}
        descriptionIcone={"Atualizar"}
        image={imagem}
      />

      <View style={estilos.inputWrapper}>
        <Ionicons name="search-outline" size={18} color="#9A9A9A" />
        <TextInput
          placeholder="Buscar produto"
          placeholderTextColor="#9A9A9A"
          value={busca}
          onChangeText={setBusca}
          style={estilos.entrada}
          returnKeyType="search"
        />
        {busca.length > 0 && (
          <Ionicons
            name="close-circle"
            size={18}
            color="#C4C4C4"
            onPress={() => setBusca("")}
          />
        )}
      </View>

      {carregandoProdutos ? (
        <View style={estilos.loadingContainer}>
          <Progress.CircleSnail size={40} color={["#F15B6C"]} />
          <Text style={estilos.loadingTexto}>Carregando produtos...</Text>
        </View>
      ) : (
        <FlatList
          data={produtosFiltrados}
          keyExtractor={keyExtractor}
          renderItem={renderizarItem}
          contentContainerStyle={estilos.listaContent}
          showsVerticalScrollIndicator={false}
          // 🚀 Performance / fluidez
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={10}
          removeClippedSubviews
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={estilos.vazioContainer}>
              <Ionicons name="cube-outline" size={40} color="#D0D0D0" />
              <Text style={estilos.vazio}>
                {busca.length > 0
                  ? "Nenhum produto encontrado para essa busca"
                  : "Nenhum produto cadastrado"}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: "#F5F6FA",
  },

  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFF",
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EDEDED",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },

  entrada: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: "#1A1A1A",
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingTexto: {
    marginTop: 14,
    fontSize: 13,
    fontWeight: "400",
    color: "#8A8A8A",
  },

  listaContent: {
    paddingBottom: 24,
  },

  item: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },

  containerDescricao: {
    width: "52%",
    justifyContent: "center",
  },

  nome: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: 4,
  },

  tagSegmento: {
    alignSelf: "flex-start",
    backgroundColor: "#F1F2F6",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },

  segmento: {
    fontSize: 11,
    fontWeight: "500",
    color: "#8A8A8A",
  },

  containerPreco: {
    width: "44%",
    alignItems: "flex-end",
    justifyContent: "center",
  },

  preco: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1A1A1A",
  },

  unidade: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    gap: 4,
  },

  quantidade: {
    fontSize: 11,
    color: "#9A9A9A",
  },

  separador: {
    fontSize: 11,
    color: "#C4C4C4",
  },

  precoUnidade: {
    fontSize: 11,
    color: "#9A9A9A",
  },

  vazioContainer: {
    alignItems: "center",
    marginTop: 60,
    gap: 8,
  },

  vazio: {
    textAlign: "center",
    color: "#A0A0A0",
    fontSize: 13,
  },
});
