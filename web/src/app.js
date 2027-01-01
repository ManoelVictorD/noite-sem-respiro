import {
  bandaSupervisao, classificar, formatarIndice, gerarRelatorioTexto,
  indiceDeCalor, respostasParaCsv, resumirQuartos, rotuloPerfil,
  umidadeDoArPct, validarQuarto, validarResposta,
} from "./core.js";
import { CENARIOS, CONTEXTO_INMET, LEITURA_DO_ALERTA } from "./dados.js";

const $ = (id) => document.getElementById(id);
const CHAVE_PERFIS = "noite-sem-respiro:quartos";
const CHAVE_RESPOSTAS = "noite-sem-respiro:respostas";

function lerLocal(chave, padrao) {
  try {
    const bruto = localStorage.getItem(chave);
    const valor = bruto ? JSON.parse(bruto) : padrao;
    return Array.isArray(valor) ? valor : padrao;
  } catch {
    return padrao;
  }
}
function gravarLocal(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* navegador sem armazenamento: segue em memoria */ }
}

let quartos = lerLocal(CHAVE_PERFIS, [
  { nome: "Quarto da avo", tipo: "quarto-idoso", indice: 66, horasAcima: 9, umidadePct: 78, leituraOk: true },
  { nome: "Placa solar do quarto", tipo: "quarto-crianca", indice: 66, horasAcima: 9, umidadePct: 78, leituraOk: true },
  { nome: "Claraboia da área", tipo: "quarto-interno", indice: 28, horasAcima: 1, umidadePct: 92, leituraOk: true },
]);
let respostas = lerLocal(CHAVE_RESPOSTAS, []);

function quartoEmEdicao() {
  const limiarBruto = $("limiar-forte").value.trim();
  return {
    nome: $("nome").value.trim(),
    tipo: $("tipo").value,
    indice: Number($("indice").value),
    horasAcima: Number($("horas").value),
    umidadePct: Number($("abafada").value),
    leituraOk: $("leitura").checked,
    ...(limiarBruto === "" ? {} : { limiarForte: Number(limiarBruto) }),
  };
}

function mostrarErro(id, mensagens) {
  const el = $(id);
  if (!mensagens || mensagens.length === 0) { el.hidden = true; el.textContent = ""; return; }
  el.hidden = false;
  el.textContent = mensagens.join(" ");
}

function intensidadeDoQuarto(c) {
  if (c.estado === "critica") return "3";
  if (c.estado === "sem-respiro") return "2";
  if (c.estado === "quente") return "1";
  return "0";
}

function atualizarResultado() {
  const quarto = quartoEmEdicao();
  $("indice-saida").textContent = formatarIndice(quarto.indice);
  $("horas-saida").textContent = String(quarto.horasAcima);
  $("abafada-saida").textContent = `${quarto.umidadePct}%`;
  $("numero-indice").textContent = String(Math.round(quarto.indice));
  const c = classificar(quarto);
  $("quarto").dataset.intensidade = intensidadeDoQuarto(c);
  const estado = $("estado");
  estado.textContent = c.rotulo;
  estado.dataset.estado = c.estado;
  $("acao").textContent = c.acao;
  $("margem").textContent = c.margemAteForte === null
    ? "Sem leitura não há margem segura: confira os sensores e trate o quarto como exposto."
    : (c.margemAteForte === 0
      ? `A indice alcançou o limiar forte de ${formatarIndice(c.limiares.forte)} deste quarto, com ${c.horasAcima} horas fortes na janela e confiança ${c.confianca}.`
      : `Faltam ${Math.round(c.margemAteForte)} pontos de indice para o limiar forte de ${formatarIndice(c.limiares.forte)} (quente ${c.limiares.quente}, sem-respiro ${c.limiares.semRespiro}, com pelo menos ${c.limiares.horasMinimas} horas fortes em 10 segundos; confiança ${c.confianca}).`);
  $("marca-quente").textContent = `quente ${c.limiares.quente}`;
  $("marca-sem-respiro").textContent = `sem-respiro ${c.limiares.semRespiro}`;
  $("marca-forte").textContent = `forte ${c.limiares.forte}`;
  const regua = $("regua-preenchida");
  regua.style.width = `${Math.min(100, c.indice)}%`;
  regua.dataset.estado = c.estado;
  $("regua-marca-forte").textContent = `forte ${c.limiares.forte} de 100`;
  const sinal = $("carimbo");
  $("sinal-texto").textContent = c.rotulo;
  sinal.dataset.estado = c.estado;
  sinal.setAttribute("aria-busy", "false");
}

function renderizarQuartos() {
  const lista = $("lista-quartos");
  lista.replaceChildren();
  const resumo = resumirQuartos(quartos);
  $("resumo").textContent = quartos.length === 0
    ? "Nenhum quarto ainda."
    : `${resumo.total} quarto(ns): ${resumo.respira} em respira, ${resumo.abafada} em abafada, ${resumo.quente} em quente, ${resumo.semRespiro} em sem-respiro, ${resumo.critica} em noite critica, ${resumo.semLeitura} sem leitura.`;
  $("vazio-quartos").hidden = quartos.length > 0;
  quartos.forEach((quarto, indice) => {
    const c = classificar(quarto);
    const li = document.createElement("li");
    const nome = document.createElement("strong");
    nome.textContent = quarto.nome;
    const detalhe = document.createElement("span");
    detalhe.textContent = `${rotuloPerfil(quarto.tipo)} - indice de ${formatarIndice(c.indice)}, ${c.horasAcima} horas fortes, abafada em ${Math.round(c.umidadePct)}%`;
    const etiqueta = document.createElement("span");
    etiqueta.className = "etiqueta";
    etiqueta.dataset.estado = c.estado;
    etiqueta.textContent = c.rotulo;
    const remover = document.createElement("button");
    remover.type = "button";
    remover.className = "secundario";
    remover.textContent = "Remover";
    remover.setAttribute("aria-label", `Remover ${quarto.nome}`);
    remover.addEventListener("click", () => {
      quartos = quartos.filter((_, i) => i !== indice);
      gravarLocal(CHAVE_PERFIS, quartos);
      renderizarQuartos();
    });
    li.append(nome, detalhe, etiqueta, remover);
    lista.append(li);
  });
  const select = $("resp-quarto");
  select.replaceChildren();
  quartos.forEach((quarto, indice) => {
    const opcao = document.createElement("option");
    opcao.value = String(indice);
    opcao.textContent = quarto.nome;
    select.append(opcao);
  });
  $("form-resposta").querySelector("button[type=submit]").disabled = quartos.length === 0;
}

function renderizarRespostas() {
  const lista = $("lista-respostas");
  lista.replaceChildren();
  $("vazio-resp").hidden = respostas.length > 0;
  for (const registro of [...respostas].reverse()) {
    const li = document.createElement("li");
    const quando = new Date(registro.quando);
    const texto = document.createElement("span");
    texto.textContent = `${quando.toLocaleString("pt-BR")} - ${registro.quartoNome} (${rotuloPerfil(registro.tipo)}): ${(registro.acoes ?? []).join(", ")}; pico de ${formatarIndice(registro.indicePico)}, ${registro.horasAcima ?? 0} horas fortes`;
    li.append(texto);
    lista.append(li);
  }
}

function baixar(nomeArquivo, conteudo, tipo) {
  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  a.click();
  URL.revokeObjectURL(url);
}

function atualizarCalibracao() {
  const pico = Number($("pico-adc").value);
  const base = Number($("base-adc").value);
  const fundo = Number($("fundo-adc").value);
  $("pico-saida").textContent = String(pico);
  const indice = indiceDeCalor(pico, base, fundo);
  $("resultado-calibracao").textContent = indice === null
    ? "Calibração inválida: confira pico, linha de base e fundo de escala."
    : `Pico de ${pico} no ADC, com base ${base} e fundo ${fundo}, dá indice de ${formatarIndice(indice)}.`;
  const leitura = Number($("leitura-adc").value);
  $("leitura-saida").textContent = String(leitura);
  const banda = bandaSupervisao(leitura);
  const umidade = umidadeDoArPct(leitura);
  $("resultado-supervisao").textContent = banda === "falha"
    ? `Leitura ${leitura} fora das bandas: curto ou cabo rompido. Isso é sem leitura, nunca quarto respira.`
    : `Leitura ${leitura} na banda de placa ${banda}: circuito íntegro, umidade de ${Math.round(umidade)}%.`;
}

function renderizarContexto() {
  const caixa = $("contexto-inmet");
  const titulo = document.createElement("h3");
  titulo.textContent = CONTEXTO_INMET.titulo;
  const ul = document.createElement("ul");
  for (const fato of CONTEXTO_INMET.fatos) {
    const li = document.createElement("li");
    li.textContent = fato;
    ul.append(li);
  }
  const fonte = document.createElement("p");
  fonte.className = "fonte";
  const link = document.createElement("a");
  link.href = CONTEXTO_INMET.url;
  link.textContent = "Alertas do INMET";
  fonte.append(
    document.createTextNode(`Fonte: ${CONTEXTO_INMET.fonte}, publicado em 20/12/2026. Contexto datado, válido até 31/01/2027, não é dado em tempo real. `),
    link,
  );
  caixa.append(titulo, ul, fonte);

  const alerta = $("contexto-alerta");
  const tituloAlerta = document.createElement("h3");
  tituloAlerta.textContent = "O que o alerta oficial pede";
  const texto = document.createElement("p");
  texto.textContent = LEITURA_DO_ALERTA.texto;
  const fonteAlerta = document.createElement("p");
  fonteAlerta.className = "fonte";
  const linkInmet = document.createElement("a");
  linkInmet.href = LEITURA_DO_ALERTA.url;
  linkInmet.textContent = "INMET";
  fonteAlerta.append(document.createTextNode("Fonte conferida em 22/12/2026: "), linkInmet, document.createTextNode("."));
  alerta.append(tituloAlerta, texto, fonteAlerta);
}

for (const botao of document.querySelectorAll("[data-cenario]")) {
  botao.addEventListener("click", () => {
    const cenario = CENARIOS.find((c) => c.id === botao.dataset.cenario);
    if (!cenario) return;
    for (const b of document.querySelectorAll("[data-cenario]")) b.setAttribute("aria-pressed", String(b === botao));
    $("tipo").value = cenario.tipo;
    $("indice").value = String(cenario.indice);
    $("horas").value = String(cenario.horasAcima);
    $("abafada").value = String(cenario.umidadePct);
    $("leitura").checked = cenario.leituraOk;
    $("resp-pico").value = String(cenario.indice);
    $("resp-horas").value = String(cenario.horasAcima);
    atualizarResultado();
  });
}
for (const id of ["nome", "tipo", "indice", "horas", "abafada", "limiar-forte", "leitura"]) {
  $(id).addEventListener("input", atualizarResultado);
  $(id).addEventListener("change", atualizarResultado);
}

$("form-quarto").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const quarto = quartoEmEdicao();
  const validacao = validarQuarto(quarto);
  mostrarErro("erro-form", validacao.erros);
  if (!validacao.ok) return;
  quartos = [...quartos, { ...quarto, nome: validacao.nome }];
  gravarLocal(CHAVE_PERFIS, quartos);
  renderizarQuartos();
});

$("limpar-quartos").addEventListener("click", () => {
  quartos = [];
  gravarLocal(CHAVE_PERFIS, quartos);
  renderizarQuartos();
});

$("form-resposta").addEventListener("submit", (evento) => {
  evento.preventDefault();
  $("sucesso-resp").hidden = true;
  const indice = Number($("resp-quarto").value);
  const quarto = quartos[indice];
  if (!quarto) { mostrarErro("erro-resp", ["Adicione um quarto antes de registrar a resposta."]); return; }
  const acoes = [...document.querySelectorAll("input[name=acao-resp]:checked")].map((i) => i.value);
  const registro = {
    quando: new Date().toISOString(),
    quartoNome: quarto.nome,
    tipo: quarto.tipo,
    acoes,
    indicePico: Number($("resp-pico").value),
    horasAcima: Number($("resp-horas").value),
  };
  const validacao = validarResposta(registro);
  mostrarErro("erro-resp", validacao.erros);
  if (!validacao.ok) return;
  respostas = [...respostas, registro];
  gravarLocal(CHAVE_RESPOSTAS, respostas);
  renderizarRespostas();
  const sucesso = $("sucesso-resp");
  sucesso.hidden = false;
  sucesso.textContent = `Resposta de ${quarto.nome} registrada com pico de ${formatarIndice(registro.indicePico)}. Idoso conferido: a proxima noite encontra agua e ventilacao prontas.`;
});

$("exportar-csv").addEventListener("click", () => baixar("noite-sem-respiro-respostas.csv", respostasParaCsv(respostas), "text/csv;charset=utf-8"));
$("exportar-json").addEventListener("click", () => baixar("noite-sem-respiro.json", JSON.stringify({ quartos, respostas }, null, 2) + "\n", "application/json"));
$("exportar-txt").addEventListener("click", () => baixar("noite-sem-respiro-relatorio.txt", gerarRelatorioTexto(quartos, respostas, new Date().toISOString()), "text/plain;charset=utf-8"));
$("limpar-historico").addEventListener("click", () => {
  respostas = [];
  gravarLocal(CHAVE_RESPOSTAS, respostas);
  renderizarRespostas();
});
for (const id of ["pico-adc", "base-adc", "fundo-adc", "leitura-adc"]) $(id).addEventListener("input", atualizarCalibracao);

atualizarResultado();
renderizarQuartos();
renderizarRespostas();
atualizarCalibracao();
renderizarContexto();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => { /* offline e opcional */ });
}
