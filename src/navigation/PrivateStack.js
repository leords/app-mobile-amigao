import { createNativeStackNavigator } from "@react-navigation/native-stack";
import Vendas from "../screens/Vendas";
import Menu from "../screens/Menu";
import Informativo from "../screens/Informativo";
import ListaProduto from "../screens/ListaProduto";
import ListaCliente from "../screens/ListaCliente";
import ListaPedido from "../screens/ListaPedido";
import Sincronizacao from "../screens/Sincronizacao";
import Pedido from "../screens/NovoPedido";
import Logout from "../screens/Logout";
import GerarQRCode from "../screens/GerarQRCode";
import CadastroCliente from "../screens/CadastroCliente";
import ListaCadastro from "../screens/ListaCadastrados";
import { ProdutosProvider } from "../context/ProdutosContext";
import { ClientesProvider } from "../context/ClientesContext";
import { FormaPagamentosProvider } from "../context/FormasPagamentosContext";
import ListaClienteMinhaRota from "../screens/ListaClienteMinhaRota";
import ListaPedidoDescarregados from "../screens/ListaPedidoDescarregados";
import EditarPedido from "../screens/EditarPedido";
import ListaPagamentos from "../screens/ListaPagamentos";
import NovoPagamento from "../screens/NovoPagamento";

export const PrivateStack = () => {
  const Stack = createNativeStackNavigator();

  return (
    <ProdutosProvider>
      <ClientesProvider>
        <FormaPagamentosProvider>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Home" component={Menu} />
            <Stack.Screen name="SalesDay" component={Vendas} />
            <Stack.Screen name="Info" component={Informativo} />
            <Stack.Screen name="Product" component={ListaProduto} />
            <Stack.Screen name="Order" component={Pedido} />
            <Stack.Screen name="Client" component={ListaCliente} />
            <Stack.Screen name="ClientRoute" component={ListaClienteMinhaRota} />
            <Stack.Screen name="ListOrder" component={ListaPedido} />
            <Stack.Screen name="Communication" component={Sincronizacao} />
            <Stack.Screen name="Logout" component={Logout} />
            <Stack.Screen name="GerarQRCode" component={GerarQRCode} />
            <Stack.Screen name="NovoCliente" component={CadastroCliente} />
            <Stack.Screen name="ListaCadastros" component={ListaCadastro} />
            <Stack.Screen name="ListaPedidoDescarregados" component={ListaPedidoDescarregados} />
            <Stack.Screen name="EditarPedido" component={EditarPedido} />
            <Stack.Screen name="ListaPagamentos" component={ListaPagamentos} />
            <Stack.Screen name="NovoPagamento" component={NovoPagamento} />
          </Stack.Navigator>
        </FormaPagamentosProvider>
      </ClientesProvider>
    </ProdutosProvider>

  );
};
