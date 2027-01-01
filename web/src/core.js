// Noite Sem Respiro - nucleo de regras (puro, testavel, sem DOM).
// O alerta regional cobre milhares de municipios; a noite que nao
// esfria dentro do quarto e o que este nucleo percebe. Separa
// abafado de noite sem respiro com dois sinais cruzados: o indice
// de calor do quarto (0 a 100, do sensor de temperatura) e as horas
// acima do limiar na noite, com a umidade como confirmacao. Pico
// isolado pode ser banho quente: quente, nao sem respiro. Umidade
// alta sem calor persistente e so abafado. Limiares sao parametros
// educativos ajustaveis, nao recomendacao medica. Fontes em dados.js.

// Limiares padrao por perfil de quarto, em indice de calor 0 a 100:
// quente (preparar), semRespiro (agir agora) e forte (noite critica).
// horasMinimas e o numero de horas acima do limiar na noite.
export const PERFIS = Object.freeze({
  "quarto-idoso": Object.freeze({ rotulo: "Quarto de idoso", quente: 45, semRespiro: 60, forte: 78, horasMinimas: 3 }),
  "quarto-crianca": Object.freeze({ rotulo: "Quarto de crianca", quente: 40, semRespiro: 55, forte: 72, horasMinimas: 3 }),
  "quarto-interno": Object.freeze({ rotulo: "Quarto interno sem janela", quente: 42, semRespiro: 58, forte: 75, horasMinimas: 3 }),
  "quarto-cobertura": Object.freeze({ rotulo: "Quarto sob cobertura quente", quente: 38, semRespiro: 52, forte: 68, horasMinimas: 3 }),
  outro: Object.freeze({ rotulo: "Outro quarto da casa", quente: 45, semRespiro: 60, forte: 78, horasMinimas: 3 }),
});

export const TIPOS_PERFIL = Object.freeze(Object.keys(PERFIS));

export function rotuloPerfil(tipo) {
  return (PERFIS[tipo] ?? PERFIS.outro).rotulo;
}

function numeroFinito(valor, padrao) {
  const n = typeof valor === "number" ? valor : Number(valor);
  return Number.isFinite(n) ? n : padrao;
}

export function normalizarIndice(indice) {
  const n = numeroFinito(indice, 0);
  if (n < 0) return 0;
  if (n > 100) return 100;
  return n;
}

export function normalizarHoras(horas) {
  const n = numeroFinito(horas, 0);
  if (n < 0) return 0;
  if (n > 600) return 600;
  return Math.trunc(n);
}

export function normalizarUmidade(umidadePct) {
  const n = numeroFinito(umidadePct, 0);
  if (n < 0) return 0;
  if (n > 100) return 100;
  return n;
}

/**
 * Limiares efetivos: padrao do quarto, ou derivados de um limiar forte
 * proprio informado pelo dono (quente 60%, sem-respiro 80%).
 */
export function limiaresDe(tipo, limiarForte) {
  const padrao = PERFIS[tipo] ?? PERFIS.outro;
  const forte = numeroFinito(limiarForte, Number.NaN);
  if (!Number.isFinite(forte) || forte < 30 || forte > 100) {
    return {
      quente: padrao.quente, semRespiro: padrao.semRespiro,
      forte: padrao.forte, horasMinimas: padrao.horasMinimas,
      proprio: false,
    };
  }
  return {
    quente: Math.round(forte * 0.6),
    semRespiro: Math.round(forte * 0.8),
    forte,
    horasMinimas: padrao.horasMinimas,
    proprio: true,
  };
}

/**
 * Classifica a noite quente atual no quarto para um quarto protegido.
 * @param {{tipo?:string, indice:number, horasAcima?:number,
 *          umidadePct?:number, leituraOk?:boolean,
 *          limiarForte?:number}} entrada
 */
export function classificar(entrada) {
  const limiares = limiaresDe(entrada?.tipo, entrada?.limiarForte);
  const indice = normalizarIndice(entrada?.indice);
  const horas = normalizarHoras(entrada?.horasAcima);
  const umidadePct = normalizarUmidade(entrada?.umidadePct);
  const margemAteForte = Math.max(0, limiares.forte - indice);
  const base = { indice, horasAcima: horas, umidadePct, limiares };
  if (entrada?.leituraOk === false) {
    return {
      ...base,
      estado: "sem-leitura",
      rotulo: "Sem leitura dos sensores do quarto",
      acao: "Confira cabo, alimentacao e a fixacao dos sensores de temperatura e umidade. Sem leitura nao e noite fresca: trate o quarto como exposto ate a leitura voltar.",
      margemAteForte: null,
      confianca: "nenhuma",
      severidade: 2,
    };
  }
  const repetido = horas >= limiares.horasMinimas;
  const confianca = umidadePct >= 20 ? "alta" : "media";
  if (indice >= limiares.forte && repetido) {
    return {
      ...base,
      estado: "critica",
      rotulo: "Noite critica no quarto",
      acao: "Noite critica: ventile o quarto, ofereca agua, refresque o corpo com pano umido e confira o idoso agora. Sinais de mal estar pedem atendimento de saude, nao espera.",
      margemAteForte: 0,
      confianca,
      severidade: 3,
    };
  }
  if (indice >= limiares.semRespiro && repetido) {
    return {
      ...base,
      estado: "sem-respiro",
      rotulo: "Noite sem respiro: aja agora",
      acao: "Abra janela e porta para ventilar, ligue o ventilador, ofereca agua e confira quem dorme ali. A persistencia ja passou do limiar: nao espere a madrugada esfriar sozinha.",
      margemAteForte,
      confianca,
      severidade: 2,
    };
  }
  if (indice >= limiares.quente && horas >= 2) {
    return {
      ...base,
      estado: "quente",
      rotulo: "Quente persistente na noite",
      acao: "Prepare a noite: agua na cabeceira, ventilador a mao e janela entreaberta. Calor repetido sem chegar ao limiar pode ser o comeco de noite sem respiro.",
      margemAteForte,
      confianca,
      severidade: 1,
    };
  }
  if (indice >= limiares.semRespiro && !repetido) {
    return {
      ...base,
      estado: "quente",
      rotulo: "Pico de calor isolado na noite",
      acao: "Um pico sozinho pode ser banho quente ou porta fechada. Ventile e acompanhe: se persistir por horas, vira noite sem respiro.",
      margemAteForte,
      confianca,
      severidade: 1,
    };
  }
  if (umidadePct >= 70) {
    return {
      ...base,
      estado: "abafada",
      rotulo: "Abafado forte, sem noite sem respiro",
      acao: "Umidade alta sem calor persistente: por enquanto e so abafado. Mantenha a vigia ligada, porque a noite pode aquecer depois.",
      margemAteForte,
      confianca: "alta",
      severidade: 1,
    };
  }
  if (umidadePct >= 25) {
    return {
      ...base,
      estado: "abafada",
      rotulo: "Abafado no quarto",
      acao: "Umidade presente sem calor persistente. Nada a fazer alem de ventilar; acompanhe se o indice subir e ficar.",
      margemAteForte,
      confianca: "alta",
      severidade: 0,
    };
  }
  return {
    ...base,
    estado: "respira",
    rotulo: "Noite que respira",
    acao: "Quarto fresco e seco o bastante para recuperar. Mantenha ventilacao e agua perto da cama.",
    margemAteForte,
    confianca: "alta",
    severidade: 0,
  };
}

const ORDEM_ESTADO = Object.freeze({
  respira: 0, abafada: 1, quente: 2, "sem-respiro": 3, "critica": 4,
});

/**
 * Histerese anti-oscilacao: subir de estado e imediato; descer do
 * sem-respiro exige a indice ficar margem abaixo do limiar do estado
 * atual, para o alarme nao piscar entre uma calor e outra.
 */
export function estadoComHisterese(estadoAnterior, entrada, margem = 6) {
  const atual = classificar(entrada);
  if (atual.estado === "sem-leitura" || !(estadoAnterior in ORDEM_ESTADO)) return atual;
  if (ORDEM_ESTADO[atual.estado] >= ORDEM_ESTADO[estadoAnterior]) return atual;
  if (estadoAnterior !== "sem-respiro" && estadoAnterior !== "critica" && estadoAnterior !== "quente") {
    return atual;
  }
  const limiarDoAnterior = estadoAnterior === "critica"
    ? atual.limiares.forte
    : estadoAnterior === "sem-respiro"
      ? atual.limiares.semRespiro
      : atual.limiares.quente;
  const margemOk = Math.max(0, Math.min(30, numeroFinito(margem, 6)));
  if (atual.indice >= limiarDoAnterior - margemOk) {
    const forcado = classificar({
      ...entrada,
      indice: limiarDoAnterior,
      horasAcima: Math.max(atual.horasAcima, atual.limiares.horasMinimas),
    });
    return { ...forcado, indice: atual.indice, margemAteForte: atual.margemAteForte, seguradoPorHisterese: true };
  }
  return atual;
}

export function formatarIndice(indice) {
  const n = normalizarIndice(indice);
  const texto = Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");
  return `${texto} de 100`;
}

/**
 * Indice de calor a partir do pico do sensor de temperatura no ADC de 12 bits:
 * 0 na linha de base (noite quieta) e 100 no fundo de escala
 * calibrado. Base e fundo sao da instalacao de cada um e se
 * confirmam na bancada e no primeiro temporal.
 */
export function indiceDeCalor(picoAdc, baseAdc = 200, fundoAdc = 3600) {
  const pico = numeroFinito(picoAdc, Number.NaN);
  const base = numeroFinito(baseAdc, Number.NaN);
  const fundo = numeroFinito(fundoAdc, Number.NaN);
  if (!Number.isFinite(pico) || !Number.isFinite(base) || !Number.isFinite(fundo)) return null;
  if (base < 0 || fundo > 4095 || fundo - base < 200) return null;
  return normalizarIndice(((pico - base) / (fundo - base)) * 100);
}

/**
 * Supervisao do sensor de abafada no ADC de 12 bits, na ligacao
 * documentada: banda baixa e placa molhada, banda media e placa
 * seca com circuito integro, fora das bandas e curto ou cabo
 * rompido. Fora de banda e sem leitura, nunca quarto respira.
 */
export function bandaSupervisao(leituraAdc) {
  const l = numeroFinito(leituraAdc, Number.NaN);
  if (!Number.isFinite(l)) return "falha";
  const limitado = Math.max(0, Math.min(4095, l));
  if (limitado <= 300) return "falha";
  if (limitado <= 1500) return "molhado";
  if (limitado <= 3300) return "respira";
  return "falha";
}

/** Umidade da placa de abafada em %: 3300 respira (0%), 300 encharcado. */
export function umidadeDoArPct(leituraAdc) {
  const l = numeroFinito(leituraAdc, Number.NaN);
  if (!Number.isFinite(l)) return null;
  if (bandaSupervisao(l) === "falha") return null;
  return normalizarUmidade(((3300 - l) / 3000) * 100);
}

/** Maior media movel da janela (amostras de 1 segundo). */
export function mediaMaximaJanela(amostras, janelaSegundos = 10) {
  const lista = (Array.isArray(amostras) ? amostras : []).map(normalizarIndice);
  if (lista.length === 0) return 0;
  const janela = Math.max(1, Math.min(120, Math.trunc(numeroFinito(janelaSegundos, 10))));
  const largura = Math.min(janela, lista.length);
  let maior = 0;
  for (let i = 0; i + largura <= lista.length; i += 1) {
    const trecho = lista.slice(i, i + largura);
    const media = trecho.reduce((soma, v) => soma + v, 0) / largura;
    if (media > maior) maior = media;
  }
  return maior;
}

/** Resumo de uma noite quente a partir de indices de 1 segundo. */
export function resumoNoite(amostras, tipo, limiarForte) {
  const lista = (Array.isArray(amostras) ? amostras : []).map(normalizarIndice);
  const limiares = limiaresDe(tipo, limiarForte);
  const indiceMaxima = lista.length ? Math.max(...lista) : 0;
  return {
    amostras: lista.length,
    indiceMaxima,
    media10sMaxima: mediaMaximaJanela(lista, 10),
    segundosAcimaQuente: lista.filter((v) => v >= limiares.quente).length,
    segundosAcimaSemRespiro: lista.filter((v) => v >= limiares.semRespiro).length,
    segundosAcimaForte: lista.filter((v) => v >= limiares.forte).length,
    limiares,
  };
}

export function validarQuarto(quarto) {
  const erros = [];
  const nome = typeof quarto?.nome === "string" ? quarto.nome.trim() : "";
  if (nome.length < 2) erros.push("Dê um nome ao quarto protegido (pelo menos 2 letras).");
  if (nome.length > 60) erros.push("Nome do quarto com no máximo 60 caracteres.");
  if (!TIPOS_PERFIL.includes(quarto?.tipo)) erros.push("Escolha um tipo de quarto válido.");
  const indice = numeroFinito(quarto?.indice, Number.NaN);
  if (!Number.isFinite(indice) || indice < 0 || indice > 100) {
    erros.push("Indice de calor entre 0 e 100.");
  }
  const horas = numeroFinito(quarto?.horasAcima, Number.NaN);
  if (!Number.isFinite(horas) || horas < 0 || horas > 600) {
    erros.push("Horas fortes na janela de 10 segundos entre 0 e 600.");
  }
  const abafada = numeroFinito(quarto?.umidadePct, Number.NaN);
  if (!Number.isFinite(abafada) || abafada < 0 || abafada > 100) {
    erros.push("Umidade do ar no quarto entre 0% e 100%.");
  }
  const forte = quarto?.limiarForte;
  if (forte !== undefined && forte !== null && forte !== "") {
    const f = numeroFinito(forte, Number.NaN);
    if (!Number.isFinite(f) || f < 30 || f > 100) {
      erros.push("Limiar forte próprio entre 30 e 100, ou deixe vazio para usar o padrão.");
    }
  }
  return { ok: erros.length === 0, erros, nome };
}

export function resumirQuartos(quartos) {
  const lista = Array.isArray(quartos) ? quartos : [];
  const resumo = {
    total: lista.length, respira: 0, abafada: 0, quente: 0,
    semRespiro: 0, critica: 0, semLeitura: 0, piorSeveridade: 0,
  };
  for (const quarto of lista) {
    const c = classificar(quarto);
    if (c.estado === "respira") resumo.respira += 1;
    else if (c.estado === "abafada") resumo.abafada += 1;
    else if (c.estado === "quente") resumo.quente += 1;
    else if (c.estado === "sem-respiro") resumo.semRespiro += 1;
    else if (c.estado === "critica") resumo.critica += 1;
    else resumo.semLeitura += 1;
    resumo.piorSeveridade = Math.max(resumo.piorSeveridade, c.severidade);
  }
  return resumo;
}

export const ACOES_RESPOSTA = Object.freeze([
  "ventilou-quarto",
  "ofereceu-agua",
  "fechou-janelas",
  "conferiu-idoso",
]);

export function validarResposta(registro) {
  const erros = [];
  const acoes = Array.isArray(registro?.acoes) ? registro.acoes : [];
  if (acoes.length === 0) erros.push("Marque pelo menos uma ação feita na resposta à noite quente.");
  for (const acao of acoes) {
    if (!ACOES_RESPOSTA.includes(acao)) erros.push(`Ação desconhecida: ${String(acao)}`);
  }
  if (!acoes.includes("conferiu-idoso")) {
    erros.push("Conferir quem dormiu no quarto de manha e obrigatorio: noite quente repetida cobra do corpo no dia seguinte.");
  }
  const quando = new Date(registro?.quando ?? "");
  if (Number.isNaN(quando.getTime())) erros.push("Data e hora da resposta inválidas.");
  const pico = numeroFinito(registro?.indicePico, Number.NaN);
  if (!Number.isFinite(pico) || pico < 0 || pico > 100) erros.push("Indice de pico entre 0 e 100.");
  const horas = numeroFinito(registro?.horasAcima, Number.NaN);
  if (!Number.isFinite(horas) || horas < 0 || horas > 600) {
    erros.push("Horas fortes do pico entre 0 e 600.");
  }
  return { ok: erros.length === 0, erros };
}

function escaparCsv(valor) {
  const texto = String(valor ?? "");
  if (/[",\n;]/.test(texto)) return `"${texto.replaceAll('"', '""')}"`;
  return texto;
}

export function respostasParaCsv(registros) {
  const linhas = ["quando;quarto;tipo;acoes;indice_pico;horas_fortes_janela"];
  for (const r of Array.isArray(registros) ? registros : []) {
    linhas.push([
      escaparCsv(r.quando),
      escaparCsv(r.quartoNome),
      escaparCsv(rotuloPerfil(r.tipo)),
      escaparCsv((r.acoes ?? []).join("+")),
      escaparCsv(normalizarIndice(r.indicePico)),
      escaparCsv(normalizarHoras(r.horasAcima)),
    ].join(";"));
  }
  return linhas.join("\n") + "\n";
}

export function gerarRelatorioTexto(quartos, registros, geradoEmIso) {
  const resumo = resumirQuartos(quartos);
  const linhas = [
    "Noite Sem Respiro - relatório dos quartos protegidos",
    `Gerado em: ${geradoEmIso}`,
    `Quartos monitorados: ${resumo.total} (respira ${resumo.respira}, abafada ${resumo.abafada}, quente ${resumo.quente}, sem-respiro ${resumo.semRespiro}, noite critica ${resumo.critica}, sem leitura ${resumo.semLeitura})`,
    "",
    "Quartos:",
  ];
  for (const quarto of Array.isArray(quartos) ? quartos : []) {
    const c = classificar(quarto);
    linhas.push(`- ${quarto.nome} (${rotuloPerfil(quarto.tipo)}): ${c.rotulo}; indice de ${formatarIndice(c.indice)}, ${c.horasAcima} horas acima do limiar na noite, umidade em ${Math.round(c.umidadePct)}%. ${c.acao}`);
  }
  linhas.push("", `Respostas registradas: ${(registros ?? []).length}`);
  for (const r of registros ?? []) {
    linhas.push(`- ${r.quando} ${r.quartoNome}: ${(r.acoes ?? []).join(", ")} (pico de ${formatarIndice(r.indicePico)}, ${normalizarHoras(r.horasAcima)} horas fortes)`);
  }
  linhas.push("", "Simulador sem hardware: os valores acima são os informados na tela, não medição em tempo real. Limiares padrão são valores de projeto ajustáveis na calibração, não garantia de detecção.");
  return linhas.join("\n") + "\n";
}

/** Frescor: dado datado vence; vencido nao pode parecer atual. */
export function dadoVencido(validoAteIso, hojeIso) {
  const validade = Date.parse(`${validoAteIso}T23:59:59Z`);
  const hoje = Date.parse(hojeIso);
  if (!Number.isFinite(validade) || !Number.isFinite(hoje)) return true;
  return hoje > validade;
}
