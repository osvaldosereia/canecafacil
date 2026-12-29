// As áreas de quem compra a caneca com a marca, com o registro no conselho, e os símbolos do contato.
// Símbolos: Phosphor Icons (licença MIT), num quadro de 256 × 256.

export const AREAS = [
  { id: "empresa", nome: "Empresa em geral", registro: "", exemplo: "Ex.: Materiais de escritório", aviso: "" },
  { id: "loja", nome: "Loja e comércio", registro: "", exemplo: "Ex.: Moda feminina", aviso: "" },
  { id: "alimentacao", nome: "Restaurante, lanche e doces", registro: "", exemplo: "Ex.: Confeitaria artesanal", aviso: "" },
  { id: "advocacia", nome: "Advocacia", registro: "OAB", exemplo: "Ex.: Direito de Família", aviso: "A OAB restringe a distribuição de brindes com o nome do advogado (Provimento 205/2021) e não deixa usar o símbolo dela. Confira com a sua seccional antes de dar a caneca a clientes." },
  { id: "odontologia", nome: "Odontologia", registro: "CRO", exemplo: "Ex.: Ortodontia e implantes", aviso: "" },
  { id: "medicina", nome: "Medicina", registro: "CRM", exemplo: "Ex.: Médica pediatra, RQE 0000", aviso: "Na divulgação, o CFM pede o nome, o CRM e a palavra médico ou médica. Quem é especialista põe também o RQE." },
  { id: "enfermagem", nome: "Enfermagem e cuidados", registro: "COREN", exemplo: "Ex.: Enfermagem em casa", aviso: "" },
  { id: "psicologia", nome: "Psicologia", registro: "CRP", exemplo: "Ex.: Psicóloga clínica", aviso: "Na divulgação, o CRP pede o nome, a palavra psicóloga ou psicólogo e o número de inscrição." },
  { id: "fisioterapia", nome: "Fisioterapia e fitness", registro: "CREFITO ou CREF", exemplo: "Ex.: Pilates e reabilitação", aviso: "" },
  { id: "nutricao", nome: "Nutrição", registro: "CRN", exemplo: "Ex.: Nutrição esportiva", aviso: "" },
  { id: "veterinaria", nome: "Veterinária e pet shop", registro: "CRMV", exemplo: "Ex.: Banho, tosa e consultas", aviso: "" },
  { id: "beleza", nome: "Beleza e estética", registro: "", exemplo: "Ex.: Cabelo, unhas e maquiagem", aviso: "" },
  { id: "barbearia", nome: "Barbearia", registro: "", exemplo: "Ex.: Corte e barba", aviso: "" },
  { id: "contabilidade", nome: "Contabilidade", registro: "CRC", exemplo: "Ex.: Abertura de empresas", aviso: "" },
  { id: "financas", nome: "Seguros e finanças", registro: "", exemplo: "Ex.: Corretora de seguros", aviso: "" },
  { id: "imoveis", nome: "Corretor de imóveis", registro: "CRECI", exemplo: "Ex.: Compra, venda e aluguel", aviso: "" },
  { id: "engenharia", nome: "Engenharia e arquitetura", registro: "CREA ou CAU", exemplo: "Ex.: Projetos e obras", aviso: "" },
  { id: "obras", nome: "Reformas e serviços", registro: "", exemplo: "Ex.: Elétrica, hidráulica e pintura", aviso: "" },
  { id: "oficina", nome: "Oficina e transporte", registro: "", exemplo: "Ex.: Mecânica e elétrica", aviso: "" },
  { id: "educacao", nome: "Escola e professores", registro: "", exemplo: "Ex.: Reforço escolar", aviso: "" },
  { id: "tecnologia", nome: "Tecnologia", registro: "", exemplo: "Ex.: Suporte e sistemas", aviso: "" },
  { id: "fotografia", nome: "Fotografia, arte e música", registro: "", exemplo: "Ex.: Casamentos e famílias", aviso: "" },
  { id: "igreja", nome: "Igreja e projetos sociais", registro: "", exemplo: "Ex.: Grupo de jovens", aviso: "" },
];

export const DESENHOS = {
  "whatsapp-logo": "M152.58,145.23l23,11.48A24,24,0,0,1,152,176a72.08,72.08,0,0,1-72-72A24,24,0,0,1,99.29,80.46l11.48,23L101,118a8,8,0,0,0-.73,7.51,56.47,56.47,0,0,0,30.15,30.15A8,8,0,0,0,138,155ZM232,128A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Zm-40,24a8,8,0,0,0-4.42-7.16l-32-16a8,8,0,0,0-8,.5l-14.69,9.8a40.55,40.55,0,0,1-16-16l9.8-14.69a8,8,0,0,0,.5-8l-16-32A8,8,0,0,0,104,64a40,40,0,0,0-40,40,88.1,88.1,0,0,0,88,88A40,40,0,0,0,192,152Z",
  "globe": "M128,24h0A104,104,0,1,0,232,128,104.12,104.12,0,0,0,128,24Zm78.36,64H170.71a135.28,135.28,0,0,0-22.3-45.6A88.29,88.29,0,0,1,206.37,88ZM216,128a87.61,87.61,0,0,1-3.33,24H174.16a157.44,157.44,0,0,0,0-48h38.51A87.61,87.61,0,0,1,216,128ZM128,43a115.27,115.27,0,0,1,26,45H102A115.11,115.11,0,0,1,128,43ZM102,168H154a115.11,115.11,0,0,1-26,45A115.27,115.27,0,0,1,102,168Zm-3.9-16a140.84,140.84,0,0,1,0-48h59.88a140.84,140.84,0,0,1,0,48Zm50.35,61.6a135.28,135.28,0,0,0,22.3-45.6h35.66A88.29,88.29,0,0,1,148.41,213.6Z",
  "instagram-logo": "M176,24H80A56.06,56.06,0,0,0,24,80v96a56.06,56.06,0,0,0,56,56h96a56.06,56.06,0,0,0,56-56V80A56.06,56.06,0,0,0,176,24ZM128,176a48,48,0,1,1,48-48A48.05,48.05,0,0,1,128,176Zm60-96a12,12,0,1,1,12-12A12,12,0,0,1,188,80Zm-28,48a32,32,0,1,1-32-32A32,32,0,0,1,160,128Z",
};
