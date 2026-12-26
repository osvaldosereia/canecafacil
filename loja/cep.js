// Preenche rua, bairro, cidade e estado de um formulário a partir do CEP.
import { digitos } from "./pedido.js";

export async function buscarCep(form) {
  const cep = digitos(form.cep.value);
  if (cep.length !== 8 || form.dataset.cep === cep) return;
  form.dataset.cep = cep;
  try {
    const r = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json();
    if (r.erro || form.dataset.cep !== cep) return;
    for (const [nome, valor] of [["rua", r.logradouro], ["bairro", r.bairro], ["cidade", r.localidade], ["uf", r.uf]]) if (valor) form[nome].value = valor;
    if (!form.numero.value && r.logradouro) form.numero.focus();
  } catch { /* sem a busca, a pessoa digita */ }
}
