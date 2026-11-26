import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import FontAwesome6 from "@expo/vector-icons/FontAwesome6";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import Cabecalho from "../components/Cabecalho";
import { useAuth } from "../context/AuthContext";
import { formatarMoeda } from "../utils/formatarMoeda";
import { eAdministrador, obterFiltroVendedor } from "../utils/permissoes";
import {
  buscarTotalVendasPeriodo,
  buscarTotalPorFormaPagamento,
  buscarVendasMesAMes,
} from "../API/vendasAPI";

// Helper para formatar data objeto em YYYY-MM-DD
const dataParaISO = (data) => {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
};

// Helper para formatar YYYY-MM-DD para DD/MM/AAAA
const formatarParaExibicao = (dataISO) => {
  if (!dataISO) return "";
  const partes = dataISO.split("-");
  if (partes.length !== 3) return dataISO;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
};

// Formatação do nome amigável da forma de pagamento
const formatarNomeFormaPagamento = (chave) => {
  const mapaNomes = {
    pix: "PIX",
    a_vista: "À VISTA",
    cartao: "CARTÃO",
    cartao_credito: "CARTÃO DE CRÉDITO",
    cartao_debito: "CARTÃO DE DÉBITO",
    dinheiro: "DINHEIRO",
    cheque: "CHEQUE",
    boleto: "BOLETO",
    boleto_30_dias: "BOLETO 30 DIAS",
    vale: "VALE",
    duplicata: "DUPLICATA",
    prazo: "A PRAZO",
    nao_informado: "NÃO INFORMADO",
  };

  const chaveLimpa = (chave || "").toLowerCase().trim();
  if (mapaNomes[chaveLimpa]) {
    return mapaNomes[chaveLimpa];
  }
  return chave ? chave.replace(/_/g, " ").toUpperCase() : "FORMA NÃO INFORMADA";
};

// Cor e ícone por forma de pagamento
const obterEstiloFormaPagamento = (chave) => {
  const c = (chave || "").toLowerCase();
  if (c.includes("pix")) {
    return { cor: "#00BD9D", icone: "pix", tipoIcone: "fa6" };
  }
  if (c.includes("cartao") || c.includes("crédito") || c.includes("debito")) {
    return { cor: "#0D6EFD", icone: "card", tipoIcone: "ionicons" };
  }
  if (c.includes("vista") || c.includes("dinheiro")) {
    return { cor: "#198754", icone: "cash", tipoIcone: "ionicons" };
  }
  if (c.includes("boleto") || c.includes("duplicata")) {
    return { cor: "#FD7E14", icone: "barcode", tipoIcone: "ionicons" };
  }
  if (c.includes("cheque")) {
    return { cor: "#6610F2", icone: "document-text", tipoIcone: "ionicons" };
  }
  if (c.includes("vale") || c.includes("prazo")) {
    return { cor: "#FFC107", icone: "time", tipoIcone: "ionicons" };
  }
  return { cor: "#6C757D", icone: "wallet", tipoIcone: "ionicons" };
};

export default function Vendas() {
  const { user } = useAuth();
  const image = require("../assets/logo.png");

  // Vendedor autenticado (caso seja ADMIN, passa undefined para ver todos)
  const vendedor = obterFiltroVendedor(user);

  // Ano fixado para o gráfico
  const anoAtual = new Date().getFullYear();

  // Estados de filtros de data (padrão: Este Mês)
  const [tipoFiltro, setTipoFiltro] = useState("mes"); // "hoje" | "7dias" | "mes" | "personalizado"
  const [dataInicio, setDataInicio] = useState(() => {
    const d = new Date();
    return dataParaISO(new Date(d.getFullYear(), d.getMonth(), 1));
  });
  const [dataFim, setDataFim] = useState(() => {
    const d = new Date();
    return dataParaISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  });

  // Estados do Modal de Filtro Personalizado
  const [modalFiltroVisivel, setModalFiltroVisivel] = useState(false);
  const [tempDataInicio, setTempDataInicio] = useState("");
  const [tempDataFim, setTempDataFim] = useState("");

  // Estados de dados da API
  const [totalVendas, setTotalVendas] = useState(0);
  const [quantidadePedidos, setQuantidadePedidos] = useState(0);
  const [formasPagamentoDados, setFormasPagamentoDados] = useState({
    resultado: {},
    total: 0,
    interno: 0,
  });
  const [dadosGraficoAnual, setDadosGraficoAnual] = useState([]);
  const [mesSelecionadoGrafico, setMesSelecionadoGrafico] = useState(null);

  // Estados de carregamento e erro
  const [loading, setLoading] = useState(true);
  const [loadingGrafico, setLoadingGrafico] = useState(true);
  const [erro, setErro] = useState(null);
  const [recarregar, setRecarregar] = useState(false);

  // Manipulação de Presets de Período
  const aplicarPreset = (preset) => {
    const hoje = new Date();
    setTipoFiltro(preset);

    if (preset === "hoje") {
      const hojeISO = dataParaISO(hoje);
      setDataInicio(hojeISO);
      setDataFim(hojeISO);
    } else if (preset === "mes") {
      const primeiroDia = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      const ultimoDia = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
      setDataInicio(dataParaISO(primeiroDia));
      setDataFim(dataParaISO(ultimoDia));
    } else if (preset === "personalizado") {
      setTempDataInicio(formatarParaExibicao(dataInicio));
      setTempDataFim(formatarParaExibicao(dataFim));
      setModalFiltroVisivel(true);
    }
  };

  // Aplica máscara DD/MM/AAAA nos inputs
  const aplicarMascaraData = (texto) => {
    const limpo = texto.replace(/\D/g, "").slice(0, 8);
    if (limpo.length <= 2) return limpo;
    if (limpo.length <= 4) return `${limpo.slice(0, 2)}/${limpo.slice(2)}`;
    return `${limpo.slice(0, 2)}/${limpo.slice(2, 4)}/${limpo.slice(4)}`;
  };

  // Converte DD/MM/AAAA para YYYY-MM-DD
  const converterBRparaISO = (dataBR) => {
    const limpo = dataBR.replace(/\D/g, "");
    if (limpo.length !== 8) return null;
    const dia = limpo.slice(0, 2);
    const mes = limpo.slice(2, 4);
    const ano = limpo.slice(4, 8);

    const diaNum = Number(dia);
    const mesNum = Number(mes);
    const anoNum = Number(ano);

    if (diaNum < 1 || diaNum > 31 || mesNum < 1 || mesNum > 12 || anoNum < 2000) {
      return null;
    }

    return `${ano}-${mes}-${dia}`;
  };

  // Confirmar filtro personalizado
  const confirmarFiltroPersonalizado = () => {
    const isoInicio = converterBRparaISO(tempDataInicio);
    const isoFim = converterBRparaISO(tempDataFim);

    if (!isoInicio || !isoFim) {
      Alert.alert(
        "Data Inválida",
        "Por favor, insira as datas no formato válido DD/MM/AAAA."
      );
      return;
    }

    if (isoInicio > isoFim) {
      Alert.alert(
        "Período Inválido",
        "A Data Inicial não pode ser maior que a Data Final."
      );
      return;
    }

    setDataInicio(isoInicio);
    setDataFim(isoFim);
    setTipoFiltro("personalizado");
    setModalFiltroVisivel(false);
  };

  // Carregar dados de Total de Vendas e Forma de Pagamento por período
  const carregarDadosPeriodo = useCallback(async () => {
    setLoading(true);
    setErro(null);

    try {
      // 1. Buscar Total de Vendas e Quantidade de Pedidos
      const resultadoVendas = await buscarTotalVendasPeriodo({
        setor: "externo",
        dataInicio,
        dataFim,
        vendedor,
      });

      setTotalVendas(Number(resultadoVendas?.totalVendas) || 0);
      setQuantidadePedidos(Number(resultadoVendas?.quantidadePedidos) || 0);

      // 2. Buscar Total por Forma de Pagamento
      const resultadoPagamentos = await buscarTotalPorFormaPagamento({
        setor: "externo",
        dataInicio,
        dataFim,
        vendedor,
      });

      setFormasPagamentoDados({
        resultado: resultadoPagamentos?.resultado || {},
        total: Number(resultadoPagamentos?.total) || 0,
        interno: Number(resultadoPagamentos?.interno) || 0,
      });
    } catch (error) {
      console.error("Erro ao buscar dados de vendas:", error);
      setErro(error?.message || "Erro ao carregar dados de vendas");
    } finally {
      setLoading(false);
    }
  }, [dataInicio, dataFim, vendedor]);

  // Carregar dados do gráfico anual (Janeiro a Dezembro fixados)
  const carregarGraficoAnual = useCallback(async () => {
    setLoadingGrafico(true);
    try {
      const dadosMeses = await buscarVendasMesAMes({
        setor: "externo",
        ano: anoAtual,
        vendedor,
      });
      setDadosGraficoAnual(dadosMeses);
    } catch (error) {
      console.error("Erro ao carregar gráfico anual:", error);
    } finally {
      setLoadingGrafico(false);
    }
  }, [anoAtual, vendedor]);

  // Efeito para recarregar ao mudar datas, vendedor ou acionar recarregar
  useEffect(() => {
    carregarDadosPeriodo();
  }, [carregarDadosPeriodo, recarregar]);

  // Efeito para carregar o gráfico anual
  useEffect(() => {
    carregarGraficoAnual();
  }, [carregarGraficoAnual, recarregar]);

  // Cálculo para a altura máxima das barras do gráfico
  const maxVendasAno = Math.max(
    ...dadosGraficoAnual.map((d) => d.totalVendas),
    1
  );
  const mesAtualIndex = new Date().getMonth();

  // Total anual acumulado
  const totalVendasAnoAcumulado = dadosGraficoAnual.reduce(
    (acc, cur) => acc + (cur.totalVendas || 0),
    0
  );
  const totalPedidosAnoAcumulado = dadosGraficoAnual.reduce(
    (acc, cur) => acc + (cur.quantidadePedidos || 0),
    0
  );

  // Lista ordenada de formas de pagamento com porcentagem e valor
  const totalGeralPagamentos = formasPagamentoDados.total || totalVendas || 0;
  const listaFormasPagamento = Object.entries(
    formasPagamentoDados.resultado || {}
  )
    .map(([chave, valor]) => {
      const valorNum = Number(valor) || 0;
      const porcentagem =
        totalGeralPagamentos > 0 ? (valorNum / totalGeralPagamentos) * 100 : 0;
      return {
        chave,
        nome: formatarNomeFormaPagamento(chave),
        valor: valorNum,
        porcentagem,
        estilo: obterEstiloFormaPagamento(chave),
      };
    })
    .sort((a, b) => b.valor - a.valor);

  return (
    <View style={styles.container}>
      {/* Cabeçalho */}
      <Cabecalho
        onPress={() => setRecarregar((prev) => !prev)}
        icone="reload"
        descriptionIcone="Atualizar"
        image={image}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Barra de Título e Vendedor */}
        <View style={styles.headerTitleContainer}>
          <View>
            <Text style={styles.pageTitle}>Minhas Vendas</Text>
            <Text style={styles.vendedorSubtitle}>
              {eAdministrador(user)
                ? "Visão Geral (Todos os Vendedores)"
                : `Vendedor: ${(user?.nome || "").toUpperCase()}`}
            </Text>
          </View>
        </View>

        {/* Presets de Filtro de Período */}
        <View style={styles.filtrosContainer}>
          <TouchableOpacity
            style={[
              styles.filtroBotao,
              tipoFiltro === "hoje" && styles.filtroBotaoAtivo,
            ]}
            onPress={() => aplicarPreset("hoje")}
          >
            <Text
              style={[
                styles.filtroTexto,
                tipoFiltro === "hoje" && styles.filtroTextoAtivo,
              ]}
            >
              Hoje
            </Text>
          </TouchableOpacity>


          <TouchableOpacity
            style={[
              styles.filtroBotao,
              tipoFiltro === "mes" && styles.filtroBotaoAtivo,
            ]}
            onPress={() => aplicarPreset("mes")}
          >
            <Text
              style={[
                styles.filtroTexto,
                tipoFiltro === "mes" && styles.filtroTextoAtivo,
              ]}
            >
              Este Mês
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filtroBotao,
              tipoFiltro === "personalizado" && styles.filtroBotaoAtivo,
            ]}
            onPress={() => aplicarPreset("personalizado")}
          >
            <Ionicons
              name="calendar"
              size={14}
              color={tipoFiltro === "personalizado" ? "#FFF" : "#495057"}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.filtroTexto,
                tipoFiltro === "personalizado" && styles.filtroTextoAtivo,
              ]}
            >
              Personalizado
            </Text>
          </TouchableOpacity>
        </View>

        {/* Indicador do período atualmente ativo */}
        <View style={styles.periodoAtivoBadge}>
          <Ionicons name="time-outline" size={16} color="#6C757D" />
          <Text style={styles.periodoAtivoTexto}>
            Período: {formatarParaExibicao(dataInicio)} até{" "}
            {formatarParaExibicao(dataFim)}
          </Text>
        </View>

        {/* Exibição de Loading ou Erro para os cards principais */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#EF3C28" />
            <Text style={styles.loadingTexto}>
              Buscando vendas e formas de pagamento...
            </Text>
          </View>
        ) : erro ? (
          <View style={styles.erroContainer}>
            <Ionicons name="alert-circle" size={36} color="#DC3545" />
            <Text style={styles.erroTexto}>{erro}</Text>
            <TouchableOpacity
              style={styles.botaoTentarNovamente}
              onPress={carregarDadosPeriodo}
            >
              <Text style={styles.botaoTentarNovamenteTexto}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* 1. CARDS DE RESUMO: TOTAL DE VENDAS E QUANTIDADE DE PEDIDOS */}
            <View style={styles.cardsRow}>
              {/* Card 1: Total Vendido */}
              <View style={[styles.cardKpi, styles.cardKpiVendas]}>
                <View style={styles.cardKpiHeader}>
                  <Text style={styles.cardKpiLabel}>TOTAL VENDIDO</Text>
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: "rgba(239, 60, 40, 0.12)" },
                    ]}
                  >
                    <Ionicons name="cash" size={20} color="#EF3C28" />
                  </View>
                </View>
                <Text style={styles.cardKpiValor}>
                  {formatarMoeda(totalVendas)}
                </Text>
                <Text style={styles.cardKpiInfo}>No período selecionado</Text>
              </View>

              {/* Card 2: Quantidade de Pedidos */}
              <View style={[styles.cardKpi, styles.cardKpiPedidos]}>
                <View style={styles.cardKpiHeader}>
                  <Text style={styles.cardKpiLabel}>PEDIDOS</Text>
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: "rgba(13, 110, 253, 0.12)" },
                    ]}
                  >
                    <Ionicons name="receipt" size={20} color="#0D6EFD" />
                  </View>
                </View>
                <Text style={styles.cardKpiValor}>{quantidadePedidos}</Text>
                <Text style={styles.cardKpiInfo}>
                  {quantidadePedidos > 0
                    ? `Ticket Médio: ${formatarMoeda(
                        totalVendas / quantidadePedidos
                      )}`
                    : "0 pedidos no período"}
                </Text>
              </View>
            </View>

            {/* 2. TOTAIS POR FORMA DE PAGAMENTO */}
            <View style={styles.secaoContainer}>
              <View style={styles.secaoHeader}>
                <View style={styles.secaoTituloLinha}>
                  <Ionicons name="pie-chart" size={20} color="#EF3C28" />
                  <Text style={styles.secaoTitulo}>Formas de Pagamento</Text>
                </View>
                <Text style={styles.secaoSubtitulo}>
                  Total: {formatarMoeda(totalGeralPagamentos)}
                </Text>
              </View>

              {listaFormasPagamento.length === 0 ? (
                <View style={styles.vazioContainer}>
                  <Ionicons name="wallet-outline" size={32} color="#ADB5BD" />
                  <Text style={styles.vazioTexto}>
                    Nenhuma venda registrada no período selecionado.
                  </Text>
                </View>
              ) : (
                <View style={styles.listaFormasContainer}>
                  {listaFormasPagamento.map((item) => (
                    <View key={item.chave} style={styles.itemFormaContainer}>
                      <View style={styles.itemFormaLinhaSuperior}>
                        {/* Ícone e Nome da Forma */}
                        <View style={styles.itemFormaNomeContainer}>
                          <View
                            style={[
                              styles.miniIconeForma,
                              { backgroundColor: `${item.estilo.cor}1F` },
                            ]}
                          >
                            {item.estilo.tipoIcone === "fa6" ? (
                              <FontAwesome6
                                name={item.estilo.icone}
                                size={14}
                                color={item.estilo.cor}
                              />
                            ) : (
                              <Ionicons
                                name={item.estilo.icone}
                                size={16}
                                color={item.estilo.cor}
                              />
                            )}
                          </View>
                          <Text style={styles.itemFormaNome}>{item.nome}</Text>
                        </View>

                        {/* IMPORTANTE: FORMATO PORCENTUAL SEGUIDO DE VALOR R$ */}
                        <View style={styles.itemFormaValorContainer}>
                          <Text style={styles.itemFormaTextoFormatado}>
                            <Text style={styles.itemFormaPorcentagem}>
                              {item.porcentagem.toFixed(1).replace(".", ",")}%
                            </Text>
                            <Text style={styles.itemFormaSeparador}> - </Text>
                            <Text style={styles.itemFormaValor}>
                              {formatarMoeda(item.valor)}
                            </Text>
                          </Text>
                        </View>
                      </View>

                      {/* Barra de progresso visual */}
                      <View style={styles.barraProgressoFundo}>
                        <View
                          style={[
                            styles.barraProgressoPreenchimento,
                            {
                              width: `${Math.min(
                                Math.max(item.porcentagem, 1),
                                100
                              )}%`,
                              backgroundColor: item.estilo.cor,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}

                  {/* Detalhe se houver venda interna/prazo */}
                  {formasPagamentoDados.interno > 0 && (
                    <View style={styles.internoCard}>
                      <Ionicons
                        name="information-circle-outline"
                        size={18}
                        color="#6C757D"
                      />
                      <Text style={styles.internoTexto}>
                        Total em Vendas a Prazo/Interno:{" "}
                        <Text style={{ fontWeight: "700" }}>
                          {formatarMoeda(formasPagamentoDados.interno)}
                        </Text>
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          </>
        )}

        {/* 1.1 GRÁFICO FIXADO DO ANO (JANEIRO À DEZEMBRO) */}
        <View style={styles.secaoContainer}>
          <View style={styles.secaoHeader}>
            <View style={styles.secaoTituloLinha}>
              <FontAwesome name="bar-chart" size={18} color="#EF3C28" />
              <Text style={styles.secaoTitulo}>Vendas no Ano ({anoAtual})</Text>
            </View>
            <Text style={styles.secaoSubtitulo}>Janeiro à Dezembro</Text>
          </View>

          {loadingGrafico ? (
            <View style={styles.graficoLoadingContainer}>
              <ActivityIndicator size="small" color="#EF3C28" />
              <Text style={styles.graficoLoadingTexto}>
                Carregando evolução mensal...
              </Text>
            </View>
          ) : (
            <View style={styles.graficoWrapper}>
              {/* Tooltip interativo caso o usuário toque em um mês */}
              {mesSelecionadoGrafico !== null && (
                <View style={styles.tooltipMesContainer}>
                  <Text style={styles.tooltipMesTitulo}>
                    {dadosGraficoAnual[mesSelecionadoGrafico]?.mesCompleto} /{" "}
                    {anoAtual}
                  </Text>
                  <Text style={styles.tooltipMesValor}>
                    {formatarMoeda(
                      dadosGraficoAnual[mesSelecionadoGrafico]?.totalVendas || 0
                    )}{" "}
                    (
                    {dadosGraficoAnual[mesSelecionadoGrafico]
                      ?.quantidadePedidos || 0}{" "}
                    pedidos)
                  </Text>
                </View>
              )}

              {/* Colunas do gráfico de Janeiro a Dezembro */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.graficoColunasContainer}
              >
                {dadosGraficoAnual.map((item, index) => {
                  const ehMesAtual = index === mesAtualIndex;
                  const temVendas = item.totalVendas > 0;
                  const alturaBarra =
                    maxVendasAno > 0
                      ? Math.max(
                          (item.totalVendas / maxVendasAno) * 110,
                          temVendas ? 10 : 4
                        )
                      : 4;

                  const selecionado = mesSelecionadoGrafico === index;

                  return (
                    <TouchableOpacity
                      key={item.mes}
                      activeOpacity={0.7}
                      style={[
                        styles.colunaItem,
                        selecionado && styles.colunaItemSelecionada,
                      ]}
                      onPress={() =>
                        setMesSelecionadoGrafico(
                          mesSelecionadoGrafico === index ? null : index
                        )
                      }
                    >
                      {/* Valor acima da barra para meses com venda */}
                      <Text
                        style={[
                          styles.colunaValorTexto,
                          ehMesAtual && styles.colunaValorTextoDestaque,
                        ]}
                        numberOfLines={1}
                      >
                        {temVendas
                          ? item.totalVendas >= 1000
                            ? `${(item.totalVendas / 1000).toFixed(0)}k`
                            : item.totalVendas.toFixed(0)
                          : "-"}
                      </Text>

                      {/* Área da Barra */}
                      <View style={styles.barraEixo}>
                        <View
                          style={[
                            styles.barraGrafico,
                            {
                              height: alturaBarra,
                              backgroundColor: ehMesAtual
                                ? "#EF3C28"
                                : temVendas
                                ? "#FFA500"
                                : "#DEE2E6",
                            },
                          ]}
                        />
                      </View>

                      {/* Rótulo do Mês */}
                      <View
                        style={[
                          styles.mesLabelBadge,
                          ehMesAtual && styles.mesLabelBadgeAtual,
                        ]}
                      >
                        <Text
                          style={[
                            styles.colunaMesTexto,
                            ehMesAtual && styles.colunaMesTextoAtual,
                          ]}
                        >
                          {item.mes}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Rodapé do Gráfico com Totais do Ano */}
              <View style={styles.graficoRodape}>
                <View style={styles.graficoRodapeItem}>
                  <Text style={styles.graficoRodapeLabel}>Total Anual:</Text>
                  <Text style={styles.graficoRodapeValor}>
                    {formatarMoeda(totalVendasAnoAcumulado)}
                  </Text>
                </View>
                <View style={styles.graficoRodapeItem}>
                  <Text style={styles.graficoRodapeLabel}>Pedidos no Ano:</Text>
                  <Text style={styles.graficoRodapeValor}>
                    {totalPedidosAnoAcumulado}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* MODAL DE FILTRO PERSONALIZADO */}
      <Modal
        visible={modalFiltroVisivel}
        transparent
        animationType="fade"
        onRequestClose={() => setModalFiltroVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Ionicons name="calendar-outline" size={24} color="#EF3C28" />
              <Text style={styles.modalTitulo}>Selecionar Período</Text>
            </View>

            <Text style={styles.modalSubtitulo}>
              Informe o período inicial e final para filtrar as vendas:
            </Text>

            <View style={styles.modalInputGrupo}>
              <Text style={styles.modalInputLabel}>Data Inicial (DD/MM/AAAA)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Ex: 01/09/2026"
                placeholderTextColor="#ADB5BD"
                keyboardType="numeric"
                maxLength={10}
                value={tempDataInicio}
                onChangeText={(texto) =>
                  setTempDataInicio(aplicarMascaraData(texto))
                }
              />
            </View>

            <View style={styles.modalInputGrupo}>
              <Text style={styles.modalInputLabel}>Data Final (DD/MM/AAAA)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Ex: 30/09/2026"
                placeholderTextColor="#ADB5BD"
                keyboardType="numeric"
                maxLength={10}
                value={tempDataFim}
                onChangeText={(texto) =>
                  setTempDataFim(aplicarMascaraData(texto))
                }
              />
            </View>

            <View style={styles.modalAcoes}>
              <TouchableOpacity
                style={styles.modalBotaoCancelar}
                onPress={() => setModalFiltroVisivel(false)}
              >
                <Text style={styles.modalBotaoCancelarTexto}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalBotaoConfirmar}
                onPress={confirmarFiltroPersonalizado}
              >
                <Text style={styles.modalBotaoConfirmarTexto}>Aplicar Filtro</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F6FA",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  headerTitleContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#212529",
  },
  vendedorSubtitle: {
    fontSize: 13,
    color: "#6C757D",
    marginTop: 2,
  },

  // Filtros
  filtrosContainer: {
    flexDirection: "row",
    backgroundColor: "#E9ECEF",
    borderRadius: 10,
    padding: 4,
    marginBottom: 10,
    justifyContent: "space-between",
  },
  filtroBotao: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 8,
  },
  filtroBotaoAtivo: {
    backgroundColor: "#EF3C28",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  filtroTexto: {
    fontSize: 12,
    fontWeight: "600",
    color: "#495057",
  },
  filtroTextoAtivo: {
    color: "#FFFFFF",
    fontWeight: "700",
  },

  // Período Ativo
  periodoAtivoBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginBottom: 16,
    borderColor: "#DEE2E6",
    borderWidth: 1,
    gap: 6,
    alignSelf: "center",
  },
  periodoAtivoTexto: {
    fontSize: 12,
    color: "#495057",
    fontWeight: "500",
  },

  // KPI Cards
  cardsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  cardKpi: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderColor: "#E9ECEF",
    borderWidth: 1,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardKpiVendas: {
    borderLeftWidth: 4,
    borderLeftColor: "#EF3C28",
  },
  cardKpiPedidos: {
    borderLeftWidth: 4,
    borderLeftColor: "#0D6EFD",
  },
  cardKpiHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  cardKpiLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6C757D",
    letterSpacing: 0.5,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cardKpiValor: {
    fontSize: 18,
    fontWeight: "700",
    color: "#212529",
    marginBottom: 4,
  },
  cardKpiInfo: {
    fontSize: 11,
    color: "#6C757D",
  },

  // Seções (Formas de Pagamento e Gráfico)
  secaoContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderColor: "#E9ECEF",
    borderWidth: 1,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  secaoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F3F5",
  },
  secaoTituloLinha: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  secaoTitulo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#212529",
  },
  secaoSubtitulo: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6C757D",
  },

  // Lista de Formas de Pagamento
  listaFormasContainer: {
    gap: 12,
  },
  itemFormaContainer: {
    paddingVertical: 4,
  },
  itemFormaLinhaSuperior: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  itemFormaNomeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  miniIconeForma: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  itemFormaNome: {
    fontSize: 13,
    fontWeight: "600",
    color: "#343A40",
  },
  itemFormaValorContainer: {
    alignItems: "flex-end",
  },
  itemFormaTextoFormatado: {
    fontSize: 13,
  },
  itemFormaPorcentagem: {
    fontWeight: "700",
    color: "#212529",
  },
  itemFormaSeparador: {
    color: "#6C757D",
  },
  itemFormaValor: {
    fontWeight: "600",
    color: "#495057",
  },
  barraProgressoFundo: {
    height: 6,
    backgroundColor: "#E9ECEF",
    borderRadius: 3,
    overflow: "hidden",
  },
  barraProgressoPreenchimento: {
    height: "100%",
    borderRadius: 3,
  },
  internoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    padding: 10,
    borderRadius: 8,
    gap: 8,
    marginTop: 6,
  },
  internoTexto: {
    fontSize: 12,
    color: "#495057",
  },

  // Gráfico Anual
  graficoWrapper: {
    paddingTop: 8,
  },
  tooltipMesContainer: {
    backgroundColor: "#212529",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignSelf: "center",
    marginBottom: 12,
    alignItems: "center",
  },
  tooltipMesTitulo: {
    color: "#ADB5BD",
    fontSize: 11,
  },
  tooltipMesValor: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  graficoColunasContainer: {
    paddingVertical: 10,
    paddingHorizontal: 4,
    gap: 10,
    alignItems: "flex-end",
  },
  colunaItem: {
    alignItems: "center",
    width: 32,
  },
  colunaItemSelecionada: {
    opacity: 0.85,
  },
  colunaValorTexto: {
    fontSize: 9,
    color: "#6C757D",
    marginBottom: 4,
    textAlign: "center",
  },
  colunaValorTextoDestaque: {
    color: "#EF3C28",
    fontWeight: "700",
  },
  barraEixo: {
    height: 120,
    justifyContent: "flex-end",
    alignItems: "center",
    width: 14,
  },
  barraGrafico: {
    width: 12,
    borderRadius: 6,
    minHeight: 4,
  },
  mesLabelBadge: {
    marginTop: 6,
    paddingVertical: 2,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  mesLabelBadgeAtual: {
    backgroundColor: "#EF3C28",
  },
  colunaMesTexto: {
    fontSize: 11,
    color: "#495057",
    fontWeight: "500",
  },
  colunaMesTextoAtual: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  graficoRodape: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F3F5",
  },
  graficoRodapeItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  graficoRodapeLabel: {
    fontSize: 12,
    color: "#6C757D",
  },
  graficoRodapeValor: {
    fontSize: 13,
    fontWeight: "700",
    color: "#212529",
  },
  graficoLoadingContainer: {
    paddingVertical: 30,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  graficoLoadingTexto: {
    fontSize: 12,
    color: "#6C757D",
  },

  // Estados de Carregamento e Vazio
  loadingContainer: {
    paddingVertical: 40,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingTexto: {
    fontSize: 14,
    color: "#6C757D",
    textAlign: "center",
  },
  erroContainer: {
    paddingVertical: 30,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  erroTexto: {
    fontSize: 14,
    color: "#DC3545",
    textAlign: "center",
    paddingHorizontal: 20,
  },
  botaoTentarNovamente: {
    backgroundColor: "#EF3C28",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginTop: 6,
  },
  botaoTentarNovamenteTexto: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  vazioContainer: {
    paddingVertical: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  vazioTexto: {
    fontSize: 13,
    color: "#ADB5BD",
    textAlign: "center",
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    width: "100%",
    maxWidth: 360,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 6,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: "700",
    color: "#212529",
  },
  modalSubtitulo: {
    fontSize: 13,
    color: "#6C757D",
    marginBottom: 16,
    lineHeight: 18,
  },
  modalInputGrupo: {
    marginBottom: 14,
  },
  modalInputLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#495057",
    marginBottom: 6,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: "#CED4DA",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#212529",
    backgroundColor: "#F8F9FA",
  },
  modalAcoes: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 10,
  },
  modalBotaoCancelar: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  modalBotaoCancelarTexto: {
    color: "#6C757D",
    fontSize: 14,
    fontWeight: "600",
  },
  modalBotaoConfirmar: {
    backgroundColor: "#EF3C28",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  modalBotaoConfirmarTexto: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
