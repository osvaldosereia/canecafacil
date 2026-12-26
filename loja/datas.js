// Datas comemorativas e lembretes. As móveis são calculadas.

/** O n-ésimo domingo do mês (mês de 1 a 12). */
const domingo = (ano, mes, n) => 1 + ((7 - new Date(ano, mes - 1, 1).getDay()) % 7) + (n - 1) * 7;
export const COMEMORATIVAS = [
  { nome: "Dia da Mulher", dia: 8, mes: 3 }, { nome: "Dia das Mães", mes: 5, domingo: 2 }, { nome: "Dia dos Namorados", dia: 12, mes: 6 },
  { nome: "Dia dos Avós", dia: 26, mes: 7 }, { nome: "Dia do Amigo", dia: 20, mes: 7 }, { nome: "Dia dos Pais", mes: 8, domingo: 2 },
  { nome: "Dia das Crianças", dia: 12, mes: 10 }, { nome: "Dia dos Professores", dia: 15, mes: 10 }, { nome: "Natal", dia: 25, mes: 12 },
];
const noAno = (d, ano) => new Date(ano, d.mes - 1, d.domingo ? domingo(ano, d.mes, d.domingo) : d.dia);
export function dataValida(dia, mes) {
  const d = new Date(2024, mes - 1, dia); // ano bissexto: 29/02 vale
  return Number.isInteger(dia) && Number.isInteger(mes) && d.getMonth() === mes - 1 && d.getDate() === dia;
}
const comeco = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
/** A próxima vez que a data cai, e em quantos dias. */
export function quandoCai(d, hoje = new Date()) {
  const agora = comeco(hoje);
  let em = noAno(d, agora.getFullYear());
  if (em < agora) em = noAno(d, agora.getFullYear() + 1);
  return { em, dias: Math.round((em - agora) / 864e5) };
}
/** Quem comprou nos 45 dias antes desta data, em anos passados. `clientes` vem de juntarClientes. */
export function comprouNaData(clientes, d, hoje = new Date()) {
  const { em } = quandoCai(d, hoje);
  return clientes.filter((c) => c.pedidos.some((p) => p.situacao !== "cancelado" && [1, 2, 3].some((atras) => {
    const dias = (noAno(d, em.getFullYear() - atras) - comeco(new Date(p.criado_em))) / 864e5;
    return dias >= 0 && dias <= 45;
  })));
}
