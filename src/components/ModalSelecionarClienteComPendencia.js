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
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { formatarMoeda } from "../utils/formatarMoeda";

export default function ModalSelecionarClienteComPendencia({
  visible,
  onClose,
  clientesComPendencias = [],
  query,
  setQuery,
  onSelecionar,
}) {
  const filtrarClientes = useMemo(() => {
    if (!query || query.trim() === "") return clientesComPendencias;
    const busca = query.trim().toLowerCase();

    return clientesComPendencias.filter((c) => {
      const nome = String(c?.nome ?? "").toLowerCase();
      const fantasia = String(c?.fantasia ?? "").toLowerCase();
      const tel = String(c?.telefone ?? "").toLowerCase();

      return (
        nome.includes(busca) ||
        fantasia.includes(busca) ||
        tel.includes(busca)
      );
    });
  }, [query, clientesComPendencias]);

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
              <View>
                <Text style={styles.modalTitulo}>Clientes com Débito</Text>
                <Text style={styles.modalSubtitulo}>
                  Selecione o cliente que efetuará o pagamento
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.fecharBotao}>
                <Ionicons name="close" size={24} color="#6C757D" />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Ionicons
                name="search"
                size={20}
                color="#9A9A9A"
                style={{ marginRight: 8 }}
              />
              <TextInput
                style={styles.input}
                placeholder="Buscar por cliente ou fantasia..."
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
              keyExtractor={(item) => String(item.id)}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}
              ListEmptyComponent={
                <View style={styles.vazio}>
                  <MaterialIcons name="money-off" size={42} color="#CED4DA" />
                  <Text style={styles.vazioTexto}>
                    {clientesComPendencias.length === 0
                      ? "Nenhum cliente com pendências em aberto no momento."
                      : "Nenhum cliente encontrado com esse termo."}
                  </Text>
                </View>
              }
              renderItem={({ item }) => {
                const qtd = item.quantidadePendencias || item.pendencias?.length || 0;
                const total = item.totalDevedor || 0;

                return (
                  <TouchableOpacity
                    style={styles.clienteItem}
                    onPress={() => {
                      onSelecionar(item);
                      onClose();
                    }}
                  >
                    <View style={styles.avatarIcone}>
                      <Ionicons name="person" size={20} color="#EF3C28" />
                    </View>

                    <View style={styles.clienteInfo}>
                      <Text style={styles.clienteNome} numberOfLines={1}>
                        {item.nome}
                      </Text>
                      {item.fantasia && item.fantasia !== item.nome ? (
                        <Text style={styles.clienteFantasia} numberOfLines={1}>
                          {item.fantasia}
                        </Text>
                      ) : null}

                      <View style={styles.infoRow}>
                        <View style={styles.badgeQtd}>
                          <Text style={styles.textoBadgeQtd}>
                            {qtd} {qtd === 1 ? "pedido pendente" : "pedidos pendentes"}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.colunaValor}>
                      <Text style={styles.labelTotalDevedor}>Total Devido</Text>
                      <Text style={styles.valorTotalDevedor}>
                        {formatarMoeda(total)}
                      </Text>
                    </View>

                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color="#CED4DA"
                      style={{ marginLeft: 6 }}
                    />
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
    height: "85%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#212529",
  },
  modalSubtitulo: {
    fontSize: 12,
    color: "#6C757D",
    marginTop: 2,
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
    marginRight: 10,
  },
  clienteInfo: {
    flex: 1,
  },
  clienteNome: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#212529",
  },
  clienteFantasia: {
    fontSize: 12,
    color: "#6C757D",
    marginTop: 1,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  badgeQtd: {
    backgroundColor: "#FFF3CD",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  textoBadgeQtd: {
    fontSize: 11,
    color: "#856404",
    fontWeight: "600",
  },
  colunaValor: {
    alignItems: "flex-end",
    marginLeft: 8,
  },
  labelTotalDevedor: {
    fontSize: 10,
    color: "#6C757D",
    fontWeight: "500",
  },
  valorTotalDevedor: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#DC3545",
  },
  vazio: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 60,
    paddingHorizontal: 20,
  },
  vazioTexto: {
    fontSize: 14,
    color: "#6C757D",
    textAlign: "center",
    marginTop: 10,
  },
});

