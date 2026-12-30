// Textos das páginas de ajuda. A equipe pode trocar cada um no admin; sem troca, valem estes.

export const PAGINAS = { trocas: "Trocas e devoluções", entrega: "Prazos e entrega", privacidade: "Privacidade" };

const PADRAO = {
  trocas: () => `## Chegou com defeito, quebrada ou diferente
Se a caneca chegar quebrada, com defeito ou diferente da arte que você aprovou, fale com a gente e mande uma foto. Fazemos outra sem custo ou devolvemos o dinheiro, como você preferir.
## Desistência
Em compras pela internet, você pode desistir em até 7 dias depois de receber. A caneca precisa voltar sem uso. Devolvemos o valor pago, com o frete.
## Canecas personalizadas
A caneca com nome, foto ou frase é feita só para você. Por isso, mostramos a arte pronta e pedimos a sua aprovação antes de imprimir. Confira com calma a grafia dos nomes e as datas. Se tiver algum problema depois de receber, fale com a gente.
## Como pedir
Responda ao e-mail do pedido ou chame no contato que aparece no fim desta página, com o número do pedido.`,
  entrega: (prazo) => `## Produção
${prazo ? `Cada caneca é produzida depois da confirmação do pagamento. Prazo de produção: ${prazo}.` : "Cada caneca é produzida depois da confirmação do pagamento."}
## Frete
Enviamos para todo o Brasil. Em Cuiabá e Várzea Grande, nós mesmos entregamos, por R$ 7,00 em qualquer quantidade. Para os outros lugares, o valor e o prazo do frete aparecem na finalização, conforme o seu CEP.
## Acompanhamento
A página do seu pedido mostra cada etapa. Quando a caneca é enviada, o código de rastreio aparece lá.
## Endereço
Confira o endereço antes de finalizar. Se errou algum dado, avise antes do envio.`,
  privacidade: () => `## O que guardamos
Para fazer e entregar o pedido, guardamos nome, CPF, WhatsApp, e-mail, endereço e a arte aprovada. Pedidos de orçamento e avaliações também ficam guardados. Se você entrar na sua conta, guardamos os dados que salvar lá. Não guardamos dados de cartão.
## Fotos e inteligência artificial
A foto que você envia para personalizar vai para a OpenAI, empresa dos Estados Unidos que desenha a arte. Nós não guardamos essa foto. A arte pronta, que pode mostrar o rosto desenhado, fica guardada junto do pedido.
Na caneca para empresas, a OpenAI recebe a área da empresa, o que você escreveu sobre a arte e a foto ou imagem que você enviar, e pode pesquisar o assunto na internet. O nome, a frase ou o texto que você pedir para a arte do lado direito também vai, porque é ela que o desenha. A logo só vai se você tocar em “Refazer com a IA”. Nós não guardamos a foto, a imagem nem a logo enviadas, só a arte pronta. O nome da empresa, o telefone, o site e o Instagram não vão para ela: ficam só no pedido.
## Lembretes
Se você preencher os seus dados e não terminar a compra, podemos mandar um lembrete. Dá para recusar na própria página. Esses dados são apagados em até 30 dias.
## Medição
Contamos quantas vezes cada página é aberta, sem saber quem abriu. Serviços de medição de outras empresas só são ligados se você aceitar.
## Instagram
Se você comentar ou mandar mensagem nos perfis da Caneca Fácil ou do Bendito3D, lojas da mesma empresa, a Meta nos passa o seu nome de usuário e o que você escreveu, para podermos responder. Para apagar esses dados, fale com a gente pelo contato no fim desta página.
## Com quem dividimos
Só com quem é preciso para entregar o seu pedido, como a transportadora e a empresa de pagamento. Não vendemos os seus dados.
## Seus direitos
Você pode pedir para ver, corrigir ou apagar os seus dados pelo contato no fim desta página.`,
};
export const textoDaPagina = (nome, { paginas, prazo } = {}) => paginas?.[nome] || PADRAO[nome](prazo);
/** Linhas com ## viram títulos. */
export const lerPagina = (texto) => texto.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => (l.startsWith("## ") ? ["h2", l.slice(3)] : ["p", l]));
