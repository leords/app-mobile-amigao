import React, { useState } from "react";
import {
  Alert,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  TextInput,
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { BuscarCNPJ } from "../services/buscarCNPJ";
import { validarCNPJ } from "../utils/ValidarCNPJ";
import { validarCPF } from "../utils/ValidarCPF";
import { gerarNumeroUID } from "../utils/Uid";
import { useAuth } from "../context/AuthContext";
import { usarClientes } from "../context/ClientesContext";
import { criarClienteExterno } from "../API/criarClienteExterno";
import { dataHoraFormatada } from "../utils/Data";
import { adicionarStorage } from "../storage/ControladorStorage";

export default function CadastroCliente() {
  const navegacao = useNavigation();
  const { user } = useAuth();
  const { atualizarClientes } = usarClientes();

  // Estados do formulário
  const [identificadorUnico, setIdentificadorUnico] = useState("");
  const [nome, setNome] = useState("");
  const [cidade, setCidade] = useState("");
  const [endereco, setEndereco] = useState("");
  const [telefone, setTelefone] = useState("");
  const [frequencia, setFrequencia] = useState("SEMANAL");
  const [atendimento, setAtendimento] = useState("");

  // Estados de validação e feedback
  const [feedbackErro, setFeedbackErro] = useState("");
  const [retornoValidacao, setRetornoValidacao] = useState("");
  const [validandoCNPJ, setValidandoCNPJ] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const somenteDigitos = (valor) => (valor || "").replace(/\D/g, "");

  const handleIdentificador = (valor) => {
    setIdentificadorUnico(somenteDigitos(valor));
    setFeedbackErro("");
    setRetornoValidacao("");
  };

  const processarCNPJ = async () => {
    if (validandoCNPJ) return;

    if (!validarCNPJ(identificadorUnico)) {
      setFeedbackErro("CNPJ inválido. Verifique os dígitos informados.");
      setRetornoValidacao("");
      return;
    }

    setFeedbackErro("");
    setValidandoCNPJ(true);

    try {
      const dados = await BuscarCNPJ(identificadorUnico);

      // Preenche com o nome fantasia ou razão social
      const nomeEncontrado =
        dados.nome_fantasia || dados.razao_social || "";
      setNome(nomeEncontrado);

      setCidade(dados.municipio || "");

      const enderecoMontado = [
        dados.logradouro,
        dados.numero,
        dados.bairro ? `- ${dados.bairro}` : "",
      ]
        .filter(Boolean)
        .join(" ");

      setEndereco(enderecoMontado);
      setTelefone(dados.ddd_telefone_1 || "");

      setRetornoValidacao(
        dados.opcao_pelo_mei
          ? "CNPJ MEI válido. Revise o nome se necessário."
          : "CNPJ válido! Dados carregados da Receita Federal."
      );
    } catch (error) {
      console.log("Erro ao buscar CNPJ:", error);
      setRetornoValidacao("");
      setFeedbackErro(
        "Não foi possível consultar a Receita no momento. Preencha os dados manualmente."
      );
    } finally {
      setValidandoCNPJ(false);
    }
  };

  const processarCPF = () => {
    if (!validarCPF(identificadorUnico)) {
      setFeedbackErro("CPF inválido. Verifique os 11 dígitos informados.");
      setRetornoValidacao("");
      return;
    }

    setFeedbackErro("");
    setRetornoValidacao("CPF válido! Preencha os dados cadastrais abaixo.");
  };

  const validarDocumento = () => {
    const limpo = somenteDigitos(identificadorUnico);
    if (limpo.length === 14) return processarCNPJ();
    if (limpo.length === 11) return processarCPF();

    Alert.alert(
      "Identificador Incompleto",
      "Digite 14 dígitos para CNPJ ou 11 dígitos para CPF."
    );
  };

  const limparFormulario = () => {
    setIdentificadorUnico("");
    setNome("");
    setCidade("");
    setEndereco("");
    setTelefone("");
    setFrequencia("SEMANAL");
    setAtendimento("");
    setFeedbackErro("");
    setRetornoValidacao("");
  };

  const enviarCadastro = async () => {
    if (!nome || !nome.trim()) {
      Alert.alert(
        "Campo obrigatório",
        "O Nome / Razão Social do cliente é obrigatório!"
      );
      return;
    }

    if (!atendimento) {
      Alert.alert(
        "Dia de Atendimento",
        "Selecione o dia da semana da rota de atendimento!"
      );
      return;
    }

    if (!frequencia) {
      Alert.alert(
        "Frequência de Visita",
        "Selecione a frequência de atendimento (ex: SEMANAL)!"
      );
      return;
    }

    setSalvando(true);
    try {
      const vendedorNome = user?.nome
        ? String(user.nome).trim().toUpperCase()
        : "";

      const payload = {
        nome: nome.trim(),
        cnpj: identificadorUnico ? identificadorUnico.trim() : "",
        cidade: cidade ? cidade.trim() : "",
        endereco: endereco ? endereco.trim() : "",
        telefone: telefone ? telefone.trim() : "",
        vendedor: vendedorNome,
        atendimento: atendimento || "SEGUNDA",
        frequencia: frequencia || "SEMANAL",
        status: "ativo",
      };

      // 1. Envia diretamente para o banco de dados via API
      const resposta = await criarClienteExterno(payload);
      const clienteCriado = resposta?.resultado;

      // 2. Grava no storage local (@cadastro) para histórico na tela ListaCadastros
      const novoCadastroLista = {
        id: clienteCriado?.id || gerarNumeroUID(),
        data: dataHoraFormatada(),
        nome: clienteCriado?.nome || payload.nome,
        identificadorUnico: clienteCriado?.cnpj || payload.cnpj,
        cidade: clienteCriado?.cidade || payload.cidade,
        endereco: clienteCriado?.endereco || payload.endereco,
        telefone: clienteCriado?.telefone || payload.telefone,
        user: vendedorNome,
        atendimento: clienteCriado?.atendimento || payload.atendimento,
        frequencia: clienteCriado?.frequencia || payload.frequencia,
        status: clienteCriado?.status || "ativo",
      };

      await adicionarStorage("@cadastro", novoCadastroLista);

      // 3. Atualiza a lista global de clientes no contexto
      try {
        await atualizarClientes();
      } catch (errAtualizar) {
        console.log(
          "Aviso: Falha ao recarregar lista local de clientes:",
          errAtualizar.message
        );
      }

      Alert.alert(
        "Cadastro Realizado",
        `Cliente "${clienteCriado?.nome || payload.nome}" cadastrado com sucesso no banco de dados!`,
        [
          {
            text: "OK",
            onPress: () => {
              limparFormulario();
              navegacao.navigate("ListaCadastros");
            },
          },
        ]
      );
    } catch (error) {
      console.log("Erro ao cadastrar cliente:", error);
      Alert.alert(
        "Falha ao Cadastrar",
        error.message ||
          "Não foi possível cadastrar o cliente. Verifique sua conexão."
      );
    } finally {
      setSalvando(false);
    }
  };

  const confirmarEnvio = () => {
    if (!nome.trim()) {
      Alert.alert("Atenção", "Preencha o Nome do cliente antes de confirmar.");
      return;
    }

    Alert.alert(
      "Confirmar Cadastro",
      `Deseja cadastrar "${nome.trim()}" no banco de dados da distribuidora?`,
      [
        { text: "Revisar", style: "cancel" },
        { text: "Confirmar", onPress: enviarCadastro },
      ]
    );
  };

  const diasAtendimento = [
    "SEGUNDA",
    "TERÇA",
    "QUARTA",
    "QUINTA",
    "SEXTA",
    "SÁBADO",
  ];

  const opcoesFrequencia = ["SEMANAL", "QUINZENAL", "MENSAL"];

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* CABEÇALHO PADRÃO */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.botaoVoltar}
          onPress={() => navegacao.navigate("Home")}
        >
          <Ionicons name="arrow-back" size={24} color="#212529" />
          <Text style={styles.textoVoltar}>Menu</Text>
        </TouchableOpacity>

        <Text style={styles.tituloHeader}>Novo Cliente</Text>

        <TouchableOpacity
          style={styles.botaoCadastrosHeader}
          onPress={() => navegacao.navigate("ListaCadastros")}
        >
          <Ionicons name="people-outline" size={18} color="#198754" />
          <Text style={styles.textoCadastrosHeader}>Cadastros</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* BANNER DE INFORMAÇÃO */}
        <View style={styles.cardBanner}>
          <Ionicons name="business" size={22} color="#198754" />
          <View style={{ marginLeft: 10, flex: 1 }}>
            <Text style={styles.bannerTitulo}>
              Cadastro Centralizado no Banco
            </Text>
            <Text style={styles.bannerDescricao}>
              O cliente é salvo diretamente no servidor e fica disponível para
              pedidos imediatamente.
            </Text>
          </View>
        </View>

        {/* SEÇÃO 1: CONSULTA DE CNPJ / CPF */}
        <View style={styles.secaoCard}>
          <View style={styles.secaoTituloLinha}>
            <Ionicons name="finger-print-outline" size={18} color="#198754" />
            <Text style={styles.secaoTitulo}>1. Identificação Fiscal</Text>
          </View>
          <Text style={styles.secaoSubtitulo}>
            Digite o CNPJ ou CPF para buscar os dados automaticamente na Receita
          </Text>

          <View style={styles.linhaValidacaoDoc}>
            <TextInput
              style={styles.inputDoc}
              keyboardType="number-pad"
              placeholder="Digite CNPJ ou CPF (somente números)"
              placeholderTextColor="#ADB5BD"
              value={identificadorUnico}
              onChangeText={handleIdentificador}
              maxLength={14}
              returnKeyType="done"
            />

            <TouchableOpacity
              style={[
                styles.botaoValidar,
                validandoCNPJ && styles.botaoDesabilitado,
              ]}
              onPress={validarDocumento}
              disabled={validandoCNPJ}
              activeOpacity={0.8}
            >
              {validandoCNPJ ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons
                    name="search"
                    size={16}
                    color="#FFFFFF"
                    style={{ marginRight: 4 }}
                  />
                  <Text style={styles.textoBotaoValidar}>VALIDAR</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Feedback de Validação */}
          {!!retornoValidacao && (
            <View style={styles.boxFeedbackOk}>
              <Ionicons name="checkmark-circle" size={16} color="#198754" />
              <Text style={styles.textoFeedbackOk}>{retornoValidacao}</Text>
            </View>
          )}

          {!!feedbackErro && (
            <View style={styles.boxFeedbackErro}>
              <Ionicons name="alert-circle" size={16} color="#DC3545" />
              <Text style={styles.textoFeedbackErro}>{feedbackErro}</Text>
            </View>
          )}
        </View>

        {/* SEÇÃO 2: DADOS CADASTRAIS */}
        <View style={styles.secaoCard}>
          <View style={styles.secaoTituloLinha}>
            <Ionicons name="document-text-outline" size={18} color="#198754" />
            <Text style={styles.secaoTitulo}>2. Dados da Empresa / Cliente</Text>
          </View>

          <CampoFormulario
            label="Nome ou Razão Social"
            obrigatorio
            valor={nome}
            onChangeText={setNome}
            placeholder="Ex: Mercado Central Ltda"
            autoCapitalize="characters"
          />

          <CampoFormulario
            label="Cidade"
            obrigatorio
            valor={cidade}
            onChangeText={setCidade}
            placeholder="Ex: Canoinhas"
            autoCapitalize="characters"
          />

          <CampoFormulario
            label="Endereço Completo"
            obrigatorio
            valor={endereco}
            onChangeText={setEndereco}
            placeholder="Rua, número, bairro ou referência"
            autoCapitalize="characters"
          />

          <CampoFormulario
            label="Telefone / WhatsApp"
            obrigatorio
            valor={telefone}
            onChangeText={setTelefone}
            placeholder="(47) 99999-9999"
            keyboardType="phone-pad"
            maxLength={16}
          />
        </View>

        {/* SEÇÃO 3: ROTA E ATENDIMENTO */}
        <View style={styles.secaoCard}>
          <View style={styles.secaoTituloLinha}>
            <Ionicons name="map-outline" size={18} color="#198754" />
            <Text style={styles.secaoTitulo}>3. Rota e Atendimento</Text>
          </View>

          {/* Vendedor Vinculado */}
          <View style={styles.boxVendedor}>
            <Text style={styles.labelVendedor}>Vendedor Responsável:</Text>
            <View style={styles.badgeVendedor}>
              <Ionicons name="person" size={14} color="#198754" />
              <Text style={styles.textoNomeVendedor}>
                {user?.nome ? user.nome.toUpperCase() : "VENDEDOR LOGADO"}
              </Text>
            </View>
          </View>

          {/* Dia de Atendimento */}
          <View style={styles.grupoSelecao}>
            <Text style={styles.labelCampo}>
              Dia de Atendimento (Rota) <Text style={styles.asterisco}>*</Text>
            </Text>
            <FlatList
              data={diasAtendimento}
              keyExtractor={(item) => item}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.listaChips}
              renderItem={({ item }) => {
                const selecionado = atendimento === item;
                return (
                  <TouchableOpacity
                    style={[
                      styles.chip,
                      selecionado && styles.chipSelecionado,
                    ]}
                    onPress={() => setAtendimento(item)}
                    activeOpacity={0.7}
                  >
                    {selecionado && (
                      <Ionicons
                        name="checkmark"
                        size={14}
                        color="#FFFFFF"
                        style={{ marginRight: 4 }}
                      />
                    )}
                    <Text
                      style={[
                        styles.textoChip,
                        selecionado && styles.textoChipSelecionado,
                      ]}
                    >
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>

          {/* Frequência de Atendimento */}
          <View style={styles.grupoSelecao}>
            <Text style={styles.labelCampo}>
              Frequência de Visita <Text style={styles.asterisco}>*</Text>
            </Text>
            <View style={styles.linhaFrequencia}>
              {opcoesFrequencia.map((item) => {
                const selecionado = frequencia === item;
                return (
                  <TouchableOpacity
                    key={item}
                    style={[
                      styles.chipFrequencia,
                      selecionado && styles.chipFrequenciaSelecionado,
                    ]}
                    onPress={() => setFrequencia(item)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.textoChipFrequencia,
                        selecionado && styles.textoChipFrequenciaSelecionado,
                      ]}
                    >
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* BOTÃO PRINCIPAL DE CADASTRO */}
        <TouchableOpacity
          style={[styles.botaoSalvar, salvando && styles.botaoDesabilitado]}
          onPress={confirmarEnvio}
          disabled={salvando}
          activeOpacity={0.8}
        >
          {salvando ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Ionicons
                name="checkmark-circle"
                size={22}
                color="#FFFFFF"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.textoBotaoSalvar}>CADASTRAR CLIENTE</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Subcomponente de Campo de Texto Padronizado
function CampoFormulario({
  label,
  valor,
  onChangeText,
  placeholder,
  obrigatorio = false,
  keyboardType = "default",
  maxLength,
  autoCapitalize = "none",
}) {
  return (
    <View style={styles.campoContainer}>
      <Text style={styles.labelCampo}>
        {label} {obrigatorio && <Text style={styles.asterisco}>*</Text>}
      </Text>
      <TextInput
        style={styles.inputPadrao}
        value={valor}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#ADB5BD"
        keyboardType={keyboardType}
        maxLength={maxLength}
        autoCapitalize={autoCapitalize}
        returnKeyType="next"
      />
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
  botaoCadastrosHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  textoCadastrosHeader: {
    fontSize: 12,
    fontWeight: "600",
    color: "#198754",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  cardBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    borderLeftWidth: 4,
    borderLeftColor: "#198754",
    borderRadius: 10,
    padding: 14,
    marginBottom: 16,
  },
  bannerTitulo: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#198754",
  },
  bannerDescricao: {
    fontSize: 12,
    color: "#2E7D32",
    marginTop: 2,
    lineHeight: 16,
  },
  secaoCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  secaoTituloLinha: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  secaoTitulo: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#212529",
  },
  secaoSubtitulo: {
    fontSize: 12,
    color: "#6C757D",
    marginBottom: 14,
  },
  linhaValidacaoDoc: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  inputDoc: {
    flex: 1,
    height: 48,
    backgroundColor: "#F8F9FA",
    borderWidth: 1,
    borderColor: "#CED4DA",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    color: "#212529",
  },
  botaoValidar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#198754",
    paddingHorizontal: 14,
    height: 48,
    borderRadius: 8,
  },
  textoBotaoValidar: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 13,
  },
  boxFeedbackOk: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    borderRadius: 6,
    padding: 10,
    marginTop: 10,
    gap: 6,
  },
  textoFeedbackOk: {
    fontSize: 12,
    color: "#198754",
    fontWeight: "500",
    flex: 1,
  },
  boxFeedbackErro: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFEBEE",
    borderRadius: 6,
    padding: 10,
    marginTop: 10,
    gap: 6,
  },
  textoFeedbackErro: {
    fontSize: 12,
    color: "#DC3545",
    fontWeight: "500",
    flex: 1,
  },
  campoContainer: {
    marginBottom: 12,
  },
  labelCampo: {
    fontSize: 13,
    fontWeight: "600",
    color: "#495057",
    marginBottom: 6,
  },
  asterisco: {
    color: "#DC3545",
  },
  inputPadrao: {
    height: 46,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CED4DA",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    color: "#212529",
  },
  boxVendedor: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
  },
  labelVendedor: {
    fontSize: 12,
    color: "#6C757D",
    fontWeight: "500",
  },
  badgeVendedor: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  textoNomeVendedor: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#198754",
  },
  grupoSelecao: {
    marginTop: 10,
  },
  listaChips: {
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#F1F3F5",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  chipSelecionado: {
    backgroundColor: "#198754",
    borderColor: "#198754",
  },
  textoChip: {
    fontSize: 12,
    fontWeight: "600",
    color: "#495057",
  },
  textoChipSelecionado: {
    color: "#FFFFFF",
  },
  linhaFrequencia: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  chipFrequencia: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    backgroundColor: "#F1F3F5",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  chipFrequenciaSelecionado: {
    backgroundColor: "#198754",
    borderColor: "#198754",
  },
  textoChipFrequencia: {
    fontSize: 12,
    fontWeight: "600",
    color: "#495057",
  },
  textoChipFrequenciaSelecionado: {
    color: "#FFFFFF",
  },
  botaoSalvar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#198754",
    height: 52,
    borderRadius: 10,
    marginTop: 8,
    marginBottom: 20,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  textoBotaoSalvar: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },
  botaoDesabilitado: {
    opacity: 0.6,
  },
});
