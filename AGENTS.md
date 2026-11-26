# 🤖 AGENTS.md — Padrões de Projeto & Diretrizes da Aplicação

> **Projeto:** App de Suporte às Vendas Externas — Amigão Distribuidora  
> **Desenvolvedor Principal:** Leonardo Rodrigues  
> **Framework / Stack:** React Native (0.88), Expo SDK (^58), React (19.3), JavaScript (ES6+)

---

## 🎯 1. Visão Geral & Domínio do Negócio

O aplicativo foi desenvolvido sob medida para **vendedores externos (força de vendas)** da **Distribuidora de Bebidas Amigão** (Canoinhas - SC).  
Ele opera no modelo **Offline-First**, permitindo que o vendedor em campo crie pedidos, consulte clientes, verifique estoques e capture coordenadas GPS mesmo com conectividade intermitente, realizando posteriormente a **Descarga** para a API ou a **Carga** para atualização de base.

### Funcionalidades-Chave:
1. **Novo Pedido & Edição:** Seleção de produtos com validação de estoque em tempo real, seleção de cliente/rota, cálculo automático de totais, escolha de forma de pagamento e gravação local + captura de GPS.
2. **Offline-First & Sincronização:**
   - **`@pedidos`:** Fila de pedidos no formato estruturado para envio à API.
   - **`@pedidoParaLista`:** Lista amigável para exibição em tela no app.
   - **`@gps`:** Fila de coordenadas geográficas coletadas no momento da venda.
   - **`@pendencias`:** Cache de contas a receber e débitos pendentes por cliente/pedido.
   - **Descarga:** Envio em lote dos pedidos e GPS pendentes para o backend.
   - **Carga:** Limpeza do cache local e recarga completa da base de clientes e produtos.
3. **Gestão de Rotas e Clientes:**
   - **Minha Rota:** Clientes do dia da semana atual (`SEGUNDA`, `TERÇA`, etc.), indicando clientes positivados (verde) ou pendentes (amarelo) e barra de progresso.
   - **Fora de Rota:** Busca geral de todos os clientes da base do vendedor.
   - **Novo Cliente:** Consulta pública automática via API CNPJ (Receita Federal) ou formulário CPF com validação matemática e envio de solicitação.
4. **Relatórios de Vendas:** Dashboard dinâmico com métricas de faturamento, quantidade de pedidos, divisão por formas de pagamento e gráfico mensal de Janeiro a Dezembro.
5. **Cobrança Pix:** Geração instantânea de QR Code e chave Pix Copia-e-Cola no padrão oficial EMV / Banco Central com cálculo de checksum CRC16.
6. **Comprovantes:** Captura da visualização do pedido (`react-native-view-shot`), salvamento na galeria (`expo-media-library`) e compartilhamento direto via WhatsApp.

---

## 🏛️ 2. Arquitetura do Projeto & Estrutura de Pastas

```
├── App.js                          # Root do App (GestureHandlerRootView + AuthProvider + AppNavigator)
├── app.config.js                   # Configurações do Expo (permissões, splash, plugins, updates)
├── src/
│   ├── API/                        # Funções de chamada HTTP direta com Axios
│   │   ├── buscarClientes.js
│   │   ├── buscarFormasPagamento.js
│   │   ├── buscarPedidos.js
│   │   ├── buscarPendencias.js
│   │   ├── buscarProdutos.js
│   │   ├── cancelarPedido.js
│   │   ├── criarClienteExterno.js
│   │   ├── criarLocalizacao.js
│   │   ├── criarPedidoExterno.js
│   │   ├── editarPedidoAPI.js
│   │   ├── pagamentosAPI.js
│   │   └── vendasAPI.js
│   ├── assets/                     # Imagens estáticas e logos da empresa
│   ├── components/                 # Componentes reutilizáveis de UI
│   │   ├── BotaoPaginaInicio.js    # Card estilizado do menu principal
│   │   ├── Cabecalho.js            # Header padrão com botão Voltar, Logo e Ação
│   │   ├── ModalSelecionarCliente.js # Modal com busca e FlatList de clientes
│   │   ├── ModalSelecionarClienteComPendencia.js # Modal filtrando clientes com débitos
│   │   ├── ModalSelecionarProduto.js # Modal com busca e FlatList de produtos
│   │   ├── PedidoCard.js           # Card do pedido em formato "nota fiscal" com ações
│   │   ├── PedidoCardDescarregado.js # Card do pedido já sincronizado
│   │   └── VendaCard.js            # Card expansível de histórico de vendas
│   ├── context/                    # Provedores de estado global (React Context API)
│   │   ├── AuthContext.js          # Sessão, token JWT, dados do usuário e logout
│   │   ├── ClientesContext.js      # Cache e sincronização de clientes
│   │   ├── FormasPagamentosContext.js # Formas de pagamento ativas
│   │   └── ProdutosContext.js      # Cache e atualização do catálogo/estoque
│   ├── navigation/                 # Navegação (@react-navigation/native-stack)
│   │   ├── AppNavigator.js         # Alterna entre AuthStack e PrivateStack
│   │   ├── AuthStack.js            # Rotas públicas (Login)
│   │   └── PrivateStack.js         # Rotas autenticadas e providers
│   ├── screens/                    # Telas da aplicação
│   │   ├── CadastroCliente.js
│   │   ├── EditarPedido.js
│   │   ├── GerarQRCode.js
│   │   ├── Informativo.js
│   │   ├── ListaCadastrados.js
│   │   ├── ListaCliente.js
│   │   ├── ListaClienteMinhaRota.js
│   │   ├── ListaPagamentos.js
│   │   ├── ListaPedido.js
│   │   ├── ListaPedidoDescarregados.js
│   │   ├── ListaProduto.js
│   │   ├── LoginPage.js
│   │   ├── Logout.js
│   │   ├── Menu.js
│   │   ├── NovoPagamento.js
│   │   ├── NovoPedido.js
│   │   ├── Sincronizacao.js
│   │   └── Vendas.js
│   ├── services/                   # Regras de negócio, rotinas de sync e integrações nativas
│   │   ├── CalcularCRC.js
│   │   ├── CapturarSalvarImagem.js
│   │   ├── ClientesService.js
│   │   ├── DescargaGPS.js
│   │   ├── DescargaPedido.js
│   │   ├── DescargaPedidosApagados.js
│   │   ├── EnviarPedidoGateway.js
│   │   ├── GerarPayloadPix.js
│   │   ├── LimparStorageComCarga.js
│   │   ├── Login.js
│   │   ├── ObterLocalizacaoAtual.js
│   │   ├── PagamentosService.js
│   │   ├── PendenciasService.js
│   │   ├── PermissaoAcessoGaleria.js
│   │   ├── ProdutosService.js
│   │   ├── TesteConexao.js
│   │   ├── ValidarAdmin.js
│   │   ├── VendasService.js
│   │   └── buscarCNPJ.js
│   ├── storage/                    # Persistência local (AsyncStorage)
│   │   └── ControladorStorage.js   # Funções centralizadas de get/set/remove/update
│   └── utils/                      # Funções utilitárias puras
│       ├── conexaoAxios.js         # Instância Axios com Interceptors e Refresh Token
│       ├── Data.js                 # Formatação de datas e dia da semana (date-fns)
│       ├── formatarMoeda.js        # Formatação BRL (R$ 0,00)
│       ├── GeradorGPSCliente.js    # Coleta de coordenadas vinculada ao pedido
│       ├── permissoes.js           # Funções eAdministrador e obterFiltroVendedor
│       ├── Uid.js                  # Geradores de UUID v4, v5, nanoid e IDs numéricos
│       ├── ValidarCNPJ.js          # Validador de dígitos verificadores de CNPJ
│       └── ValidarCPF.js           # Validador de dígitos verificadores de CPF
```

---

## 💻 3. Padrões de Código & Estilo de Escrita do Desenvolvedor

### 3.1. Linguagem e Paradigma
- **JavaScript (ES6+)** com JSX (arquivos `.js`).
- Componentes funcionais com **React Hooks** (`useState`, `useEffect`, `useCallback`, `useMemo`, `useRef`).
- Uso de Custom Hooks para consumo de contextos: `useAuth()`, `usarClientes()`, `usarProdutos()`, `usarFormasPagamento()`.

### 3.2. Nomenclatura & Convenções
- **Arquivos de Componentes/Telas/Contexts:** PascalCase (ex: `NovoPedido.js`, `PedidoCard.js`, `AuthContext.js`).
- **Arquivos de Utilitários/API:** camelCase ou PascalCase conforme o propósito (ex: `conexaoAxios.js`, `formatarMoeda.js`, `buscarClientes.js`, `DescargaPedido.js`).
- **Variáveis e Funções:** camelCase em português claro (ex: `itensPedido`, `salvarPedido`, `buscarPedidosSalvos`, `totalGeral`).
- **Nomes de Constantes Globais:** UPPER_SNAKE_CASE (ex: `MENU_ITENS`, `VALOR_MAXIMO`, `DADOS_EMPRESA`).
- **Chaves do AsyncStorage:** Prefixo com `@` (ex: `@pedidos`, `@pedidoParaLista`, `@clientes`, `@produtos`, `@gps`, `@cadastro`, `@pagamentos`, `@pendencias`).

### 3.3. Estilização (StyleSheet)
- Estilos sempre centralizados no fim do arquivo via `StyleSheet.create({ ... })`.
- Nomes do objeto de estilo: comumente `styles` ou `estilos`.
- Uso prioritário de `flexbox`, dimensões relativas/porcentagens e espaçamentos consistentes (`padding: 16`, `borderRadius: 8 | 10 | 12 | 16`, `elevation: 1..4`).
- **Paleta de Cores Oficial do App:**
  - 🔴 **Vermelho Amigão / Destaque / Perigo:** `#EF3C28`, `#E63946`, `#DC3545`
  - 🟠 **Laranja / Primário / Alerta:** `#F26B1D`, `#FFA500`, `#FD7E14`
  - 🟢 **Verde / Sucesso / Positivado / Salvar:** `#198754`, `#4caf50`, `#5dc770`, `#2e7d32`
  - ⚫ **Cinza Escuro / Texto / Botões Neutros:** `#4A4A4A`, `#212529`, `#222222`
  - ⚪ **Backgrounds:** `#F5F6FA`, `#f2f2f2`, `#FFFFFF`
  - 🔘 **Bordas e Textos Secundários:** `#DEE2E6`, `#cccbcb`, `#9A9A9A`, `#6C757D`

---

## 🔄 4. Gerenciamento de Estado, Offline-First & Sincronização

### 4.1. Duplo Armazenamento e Envio Seguro de Pedidos (Store-and-Forward)
Ao criar um pedido na tela `NovoPedido.js`:
1. **UUID Único Unificado:** O mesmo `uuid` gerado no celular é atribuído ao payload técnico e visual.
2. **Gravação Local Prévia (Offline-First):**
   - Grava no `@pedidos`: payload técnico contendo `{ uuid, data, clienteId, formaPagamentoId, vendedor, usuarioId, itens: [{ produtoId, quantidade, valorUnit }] }`.
   - Grava no `@pedidoParaLista`: payload visual para renderização offline imediata na tela `ListaPedido.js`.
   - Dispara a coleta de GPS em background com `GpsCliente(pedido).catch(...)` (não bloqueia o fluxo de UI).
3. **Envio Imediato com Fallback para Descarga:**
   - Se houver internet (`testeConexao()`), tenta enviar imediatamente para a rota `/novo-pedido-app`.
   - Confirmado o envio pela API: remove o pedido do `@pedidos` (evitando reenvio na Descarga) e marca como `status: 'enviado'` no `@pedidoParaLista`.
   - Sem internet ou com oscilação: o pedido permanece seguro no `@pedidos` com status de pendente para envio em lote na **Descarga**.

### 4.2. Rotina de Descarga (`DescargaPedido.js` & `DescargaGPS.js`)
- Proteção contra concorrência com flag global `let isProcessing = false`.
- Envia os pedidos para a rota `/novo-pedido-app`.
- Ao receber a lista de UUIDs confirmados pela API (`retornoAPI.enviados`), filtra o `@pedidos` e `@pedidoParaLista`, mantendo **apenas os não enviados** em caso de falha parcial.
- Envia as coordenadas acumuladas em `@gps` para a rota `/criar-localizacao-pedido` e limpa o storage após sucesso.
- Chama `atualizarProdutos()` para sincronizar saldos de estoque após vendas.

### 4.3. Rotina de Carga (`LimparStorageComCarga.js` & `Sincronizacao.js`)
- Realiza a limpeza de todas as chaves de trabalho (`@pedidoParaLista`, `@pedidos`, `@clientes`, `@gps`, `@pedidosDeletados`, `@cadastro`, `@pagamentos`, `@pendencias`).
- Valida que as chaves foram esvaziadas com `Promise.all` e verificação estrita.
- Recarrega produtos da API e clientes filtrados de acordo com o nível de acesso do vendedor autenticado.

---

## 🌐 5. Camada de Rede & Autenticação (Axios)

A configuração central reside em `src/utils/conexaoAxios.js`:
- **Instância Axios:** `baseURL` obtida via `process.env.EXPO_PUBLIC_API_URL` com fallback para a URL de produção. Timeout configurado em 15 segundos.
- **Resiliência (Axios Retry):** Até 2 tentativas com backoff exponencial para falhas transitórias de rede.
- **Interceptor de Requisição:** Injeta automaticamente o cabeçalho `Authorization: Bearer <token>` recuperado do `AsyncStorage`.
- **Interceptor de Resposta & Refresh Token:**
  - Trata status HTTP `401 Unauthorized`.
  - Enfileira requisições concorrentes durante o refresh para evitar múltiplos disparos.
  - Chama `/refresh-token` com o `refreshToken` salvo.
  - Atualiza o novo `token` no storage, reprocessa a fila e repete a chamada original.
  - Se o refresh falhar em definitivo, dispara `definirCallbackSessaoExpirada`, limpa o storage e redireciona para o login.

---

## 🛡️ 6. Controle de Acesso & Regras por Perfil

O controle de acesso é estritamente centralizado via funções utilitárias em `src/utils/permissoes.js`:
- `eAdministrador(user)`: valida se o usuário autenticado possui perfil administrativo (`ADMIN` ou `ADMINISTRADOR`, case-insensitive).
- `obterFiltroVendedor(user)`: retorna `undefined` para administradores e o nome do vendedor em minúsculo (`user.nome.toLowerCase()`) para vendedores externos.

### 6.1. Comportamento do Perfil ADMIN / ADMINISTRADOR:
- **Busca Geral Obrigatória:** Sempre que qualquer requisição de API (clientes, rotas, pedidos, vendas, pendências, faturamento) aceitar o parâmetro `vendedor`, para o Administrador o valor DEVE SER `undefined` (omitido).
- **Visão Global:** O backend e a interface devem exibir todos os registros da distribuidora (todos os clientes e todos os vendedores).
- **Legendas em Telas:** Relatórios de vendas e listagens devem sinalizar visualmente *"Visão Geral (Todos os Vendedores)"*.

### 6.2. Comportamento do Perfil Vendedor Externo:
- Parâmetro `vendedor = user.nome.toLowerCase()` obrigatoriamente enviado para as rotas da API.
- Visualiza apenas seus próprios clientes, sua rota do dia, seus pedidos e suas pendências.

---

## 📋 7. Regras e Boas Práticas para Novos Agentes / Desenvolvedores

Ao implementar novas features, refatorações ou correções de bugs neste repositório, **sempre siga estas regras**:

1. **Preservar a Filosofia Offline-First:**
   - Nunca bloqueie uma operação essencial do vendedor se não houver internet.
   - Salve no `AsyncStorage` via `ControladorStorage.js` antes de tentar sincronizar quando aplicável.
2. **Respeitar o Tratamento de Erros e Feedbacks:**
   - Use `Alert.alert("Título", "Mensagem")` para feedbacks rápidos ao usuário, confirmações destrutivas e alertas de erro.
   - Use `ActivityIndicator` ou loaders animados ao processar requisições.
3. **Validação de Estoque:**
   - No fluxo de pedidos, valide a quantidade digitada contra `produto.estoque` antes de permitir a adição do item.
4. **Captura Não-Bloqueante de GPS:**
   - Coletas de geolocalização devem ser assíncronas com tratamento `.catch(...)` para nunca travar a conclusão de uma venda.
5. **Formatação de Moeda e Datas:**
   - Sempre utilize `formatarMoeda` de `src/utils/formatarMoeda.js` para valores em Reais.
   - Sempre utilize as funções de `src/utils/Data.js` (`dataFormatada`, `dataHoraFormatada`, `pegarDiaSemanaHoje`) para manter o padrão visual pt-BR.
6. **Integridade de Documentação:**
   - Mantenha comentários explicativos em português claro no código, preservando os existentes.
   - Não remova logs que auxiliam no rastreamento de problemas de sincronização em campo.
7. **Regra do Administrador Global (Filtro por Vendedor):**
   - NUNCA realize verificações isoladas como `user.nivelAcesso === "ADMIN"` ou envie `user.nome` diretamente sem passar por `obterFiltroVendedor(user)` ou `eAdministrador(user)` de `src/utils/permissoes.js`.
   - Se o usuário for administrador, as consultas devem ser obrigatoriamente gerais (sem vincular vendedor específico).
8. **Status Inicial Obrigatório de Pagamentos:**
   - Todo e qualquer pagamento criado (seja por Administrador ou Vendedor Externo, tanto localmente no AsyncStorage quanto no backend via `POST /pagamentos`) DEVE OBRIGATORIAMENTE ser registrado com o status `'coletado'`. Nunca registrar diretamente como `'baixado'`.
