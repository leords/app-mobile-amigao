import React, { useMemo } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Keyboard,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function ModalSelecionarCliente({
  visible,
  onClose,
  clientes = [],
  query,
  setQuery,
  onSelecionar,
}) {
  const filtrarClientes = useMemo(() => {
    if (!query || query.trim() === "") return clientes;
    const busca = query.trim().toLowerCase();

    return clientes.filter((c) => {
      const nome = String(c?.nome ?? "").toLowerCase();
      const razao = String(c?.razaoSocial ?? "").toLowerCase();
      const doc = String(c?.cpf_cnpj ?? c?.cnpj ?? c?.cpf ?? "");
      const cidade = String(c?.cidade ?? "").toLowerCase();

      return (
        nome.includes(busca) ||
        razao.includes(busca) ||
        doc.includes(busca) ||
        cidade.includes(busca)
      );
    });
  }, [query, clientes]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitulo}>Selecionar Cliente</Text>
              <TouchableOpacity onPress={onClose} style={styles.fecharBotao}>
                <Ionicons name="close" size={24} color="#6C757D" />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Ionicons name="search" size={20} color="#9A9A9A" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.input}
                placeholder="Buscar por nome, CNPJ/CPF ou cidade..."
                placeholderTextColor="#9A9A9A"
                value={query}
                onChangeText={(text) => setQuery(String(text))}
                autoFocus
                returnKeyType="done"
              />
              {query?.length > 0 && (
                <TouchableOpacity onPress={() => setQuery("")}>
                  <Ionicons name="close-circle" size={18} color="#9A9A9A" />
                </TouchableOpacity>
              )}
            </View>

            <FlatList
              data={filtrarClientes}
              keyExtractor={(item, index) => item?.id?.toString() ?? String(index)}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}
              ListEmptyComponent={
                <View style={styles.vazio}>
                  <Text style={styles.vazioTexto}>Nenhum cliente encontrado.</Text>
                </View>
              }
              renderItem={({ item }) => {
                const documento = item.cpf_cnpj || item.cnpj || item.cpf || "";
                return (
                  <TouchableOpacity
                    style={styles.clienteItem}
                    onPress={() => {
                      onSelecionar(item);
                      onClose();
                    }}
                  >
                    <View style={styles.avatarIcone}>
                      <Ionicons name="business" size={20} color="#EF3C28" />
                    </View>
                    <View style={styles.clienteInfo}>
                      <Text style={styles.clienteNome} numberOfLines={1}>
                        {item.nome}
                      </Text>
                      {item.razaoSocial && item.razaoSocial !== item.nome && (
                        <Text style={styles.clienteRazao} numberOfLines={1}>
                          {item.razaoSocial}
                        </Text>
                      )}
                      <Text style={styles.clienteDoc}>
                        {documento ? `Doc: ${documento}` : ""}{" "}
                        {item.cidade ? `• ${item.cidade}` : ""}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#CED4DA" />
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
    height: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#212529",
  },
  fecharBotao: {
    padding: 4,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F3F5",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: "#212529",
  },
  clienteItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F3F5",
  },
  avatarIcone: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFF0EE",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  clienteInfo: {
    flex: 1,
  },
  clienteNome: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#212529",
  },
  clienteRazao: {
    fontSize: 12,
    color: "#6C757D",
    marginTop: 1,
  },
  clienteDoc: {
    fontSize: 11,
    color: "#ADB5BD",
    marginTop: 2,
  },
  vazio: {
    alignItems: "center",
    marginTop: 40,
  },
  vazioTexto: {
    fontSize: 14,
    color: "#6C757D",
  },
});
