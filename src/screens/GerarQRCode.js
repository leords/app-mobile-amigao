import { useState } from "react";
import {
  TextInput,
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
  Keyboard,
  ScrollView,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import QRCode from "react-native-qrcode-svg";
import { Ionicons } from "@expo/vector-icons";
import Cabecalho from "../components/Cabecalho";
import { GerarPayloadPix } from "../services/GerarPayloadPix";
import { dataFormatada } from "../utils/Data";

const VALOR_MAXIMO = 10000;

export default function GerarQRCode() {
  const [valorComFormatacao, setValorComFormatacao] = useState("");
  const [valor, setValor] = useState("");
  const [novoQRCode, setNovoQRCode] = useState(null);

  const imagem = require("../assets/logo.png");

  const gerarTixd = () => {
    const data = dataFormatada();
    const dataLimpa = data.replaceAll("/", "");
    const valorLimpo = parseFloat(valor).toFixed(2).replace(".", "");
    return `PIX${valorLimpo}${dataLimpa}`.slice(0, 35);
  };

  const gerarNovoQRCode = () => {
    const valorNumerico = parseFloat(valor);

    if (!valor || isNaN(valorNumerico)) {
      Alert.alert("Atenção", "Informe um valor válido.");
      return;
    }

    if (valorNumerico <= 0) {
      Alert.alert("Atenção", "O valor deve ser maior que zero.");
      return;
    }

    if (valorNumerico > VALOR_MAXIMO) {
      Alert.alert(
        "Valor muito alto",
        `O valor máximo permitido é ${VALOR_MAXIMO.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })}.`
      );
      return;
    }

    Keyboard.dismiss();
    const novoTxid = gerarTixd();
    setNovoQRCode(GerarPayloadPix(valor, novoTxid));
  };

  const formatarMoeda = (texto) => {
    const numero = texto.replace(/\D/g, "");

    if (!numero) {
      setValor("");
      setValorComFormatacao("");
      setNovoQRCode(null);
      return;
    }

    const valorNumerico = (Number(numero) / 100).toFixed(2);
    setValor(valorNumerico);

    const valorFormatado = Number(valorNumerico).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
    setValorComFormatacao(valorFormatado);
    setNovoQRCode(null);
  };

  const copiarPayload = async (texto) => {
    await Clipboard.setStringAsync(texto);
    Alert.alert("Sucesso", "Payload copiado para a área de transferência!");
  };

  const limparTudo = () => {
    setValor("");
    setValorComFormatacao("");
    setNovoQRCode(null);
  };

  return (
    <View style={styles.container}>
      <Cabecalho icone={""} image={imagem} onPress={""} descriptionIcone={""} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Card principal */}
        <View style={styles.card}>
          <Text style={styles.titulo}>Gerar cobrança Pix</Text>
          <Text style={styles.subtitulo}>
            Informe o valor para gerar o QRCode de pagamento
          </Text>

          <View style={styles.inputWrapper}>
            <Text style={styles.prefixo}>R$</Text>
            <TextInput
              keyboardType="decimal-pad"
              style={styles.valor}
              placeholder="0,00"
              placeholderTextColor="#B0B0B0"
              value={valorComFormatacao.replace("R$", "").trim()}
              onChangeText={formatarMoeda}
              accessibilityLabel="Campo de valor do Pix"
              returnKeyType="done"
            />
          </View>

          <TouchableOpacity
            style={styles.botaoPrimario}
            onPress={gerarNovoQRCode}
            activeOpacity={0.8}
            accessibilityLabel="Gerar QRCode Pix"
          >
            <Ionicons name="qr-code-outline" size={16} color="#FFF" />
            <Text style={styles.textoBotaoPrimario}>Gerar QRCode</Text>
          </TouchableOpacity>

          <Text style={styles.textoDescricao}>
            O valor pago por este QRCode será destinado à conta da empresa{" "}
            <Text style={{ fontWeight: "600" }}>Distribuidora de Bebidas Amigão</Text>.
          </Text>
        </View>

        {/* Card do QRCode */}
        {novoQRCode && (
          <View style={styles.cardQR}>
            <View style={styles.qrWrapper}>
              <QRCode value={novoQRCode} size={180} />
            </View>

            <Text style={styles.valorDestacado}>{valorComFormatacao}</Text>

            <View style={styles.linhaBotoes}>
              <TouchableOpacity
                style={styles.botaoSecundario}
                onPress={() => copiarPayload(novoQRCode)}
                activeOpacity={0.8}
                accessibilityLabel="Copiar link Pix"
              >
                <Ionicons name="copy-outline" size={14} color="#FFF" />
                <Text style={styles.textoBotaoSecundario}>Copiar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.botaoOutline}
                onPress={limparTudo}
                activeOpacity={0.8}
                accessibilityLabel="Limpar e gerar novo QRCode"
              >
                <Ionicons name="refresh-outline" size={14} color="#3A5AFF" />
                <Text style={styles.textoBotaoOutline}>Novo</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F6FA",
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 30,
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },

  titulo: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: 2,
  },

  subtitulo: {
    fontSize: 12,
    color: "#8A8A8A",
    marginBottom: 14,
    textAlign: "center",
  },

  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    borderWidth: 1.5,
    borderColor: "#E4E4E4",
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: "#FAFAFA",
  },

  prefixo: {
    fontSize: 18,
    fontWeight: "600",
    color: "#9A9A9A",
    marginRight: 6,
  },

  valor: {
    flex: 1,
    textAlign: "left",
    fontSize: 20,
    fontWeight: "700",
    paddingVertical: 12,
    color: "#1A1A1A",
  },

  botaoPrimario: {
    flexDirection: "row",
    gap: 8,
    width: "100%",
    height: 44,
    marginTop: 14,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#31b647",
  },

  textoBotaoPrimario: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },

  textoDescricao: {
    marginTop: 12,
    textAlign: "center",
    fontSize: 10,
    lineHeight: 14,
    color: "#A0A0A0",
  },

  cardQR: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
    marginTop: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },

  qrWrapper: {
    padding: 12,
    borderRadius: 14,
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#EFEFEF",
  },

  valorDestacado: {
    marginTop: 12,
    fontSize: 18,
    fontWeight: "700",
    color: "#1A1A1A",
  },

  linhaBotoes: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
    width: "100%",
  },

  botaoSecundario: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "#3A5AFF",
  },

  textoBotaoSecundario: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFF",
  },

  botaoOutline: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#3A5AFF",
  },

  textoBotaoOutline: {
    fontSize: 13,
    fontWeight: "600",
    color: "#3A5AFF",
  },
});
