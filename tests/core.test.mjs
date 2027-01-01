import assert from "node:assert/strict";
import test from "node:test";
import {
  PERFIS, bandaSupervisao, classificar, dadoVencido, estadoComHisterese,
  formatarIndice, gerarRelatorioTexto, indiceDeCalor, limiaresDe,
  mediaMaximaJanela, normalizarIndice, respostasParaCsv, resumirQuartos,
  resumoNoite, rotuloPerfil, umidadeDoArPct, validarQuarto, validarResposta,
} from "../web/src/core.js";
import { CENARIOS, CONTEXTO_INMET, LEITURA_DO_ALERTA } from "../web/src/dados.js";
import { classificarNoite, persistencia } from "../web/src/noite.js";

test("limiares padrao por quarto em ordem crescente", () => {
  assert.deepEqual({ ...PERFIS["quarto-idoso"] }, {
    rotulo: "Quarto de idoso",
    quente: 45, semRespiro: 60, forte: 78, horasMinimas: 3,
  });
  for (const quarto of Object.values(PERFIS)) {
    assert.ok(quarto.quente < quarto.semRespiro);
    assert.ok(quarto.semRespiro < quarto.forte);
    assert.ok(quarto.horasMinimas >= 2);
  }
});

test("respira sem abafada e sem calor", () => {
  const c = classificar({ tipo: "quarto-idoso", indice: 6, horasAcima: 0, umidadePct: 4 });
  assert.equal(c.estado, "respira"); assert.equal(c.severidade, 0);
  assert.equal(c.margemAteForte, 72);
});

test("abafada forte sem calor forte nao vira sem-respiro", () => {
  const c = classificar({ tipo: "quarto-idoso", indice: 28, horasAcima: 1, umidadePct: 92 });
  assert.equal(c.estado, "abafada");
  assert.match(c.rotulo, /sem noite sem respiro/);
  const leve = classificar({ tipo: "quarto-idoso", indice: 10, horasAcima: 0, umidadePct: 40 });
  assert.equal(leve.estado, "abafada"); assert.equal(leve.severidade, 0);
});

test("quente a partir do limiar exato com repeticao", () => {
  assert.equal(classificar({ tipo: "quarto-idoso", indice: 45, horasAcima: 2, umidadePct: 60 }).estado, "quente");
  assert.equal(classificar({ tipo: "quarto-idoso", indice: 59, horasAcima: 5, umidadePct: 60 }).estado, "quente");
});

test("calor forte isolado e quente, nunca sem-respiro", () => {
  const c = classificar({ tipo: "quarto-idoso", indice: 90, horasAcima: 1, umidadePct: 80 });
  assert.equal(c.estado, "quente");
  assert.match(c.rotulo, /isolado/);
  assert.equal(classificar({ tipo: "quarto-idoso", indice: 90, horasAcima: 2, umidadePct: 80 }).estado, "quente");
});

test("sem-respiro a partir do limiar exato com horas minimos", () => {
  const c = classificar({ tipo: "quarto-idoso", indice: 60, horasAcima: 3, umidadePct: 78 });
  assert.equal(c.estado, "sem-respiro"); assert.equal(c.severidade, 2);
  assert.match(c.acao, /ventilar/);
  assert.equal(c.confianca, "alta");
});

test("noite critica a partir do limiar exato e nao volta", () => {
  for (const indice of [78, 88, 100]) {
    const c = classificar({ tipo: "quarto-idoso", indice, horasAcima: 26, umidadePct: 85 });
    assert.equal(c.estado, "critica"); assert.equal(c.margemAteForte, 0);
    assert.equal(c.severidade, 3);
    assert.match(c.acao, /Noite critica/);
  }
});

test("sem-respiro sem sensor de abafada molhado tem confianca media", () => {
  const c = classificar({ tipo: "quarto-crianca", indice: 60, horasAcima: 5, umidadePct: 5 });
  assert.equal(c.estado, "sem-respiro"); assert.equal(c.confianca, "media");
});

test("mesma noite quente, quartos diferentes, estados diferentes", () => {
  const noiteQuente = { indice: 70, horasAcima: 6, umidadePct: 80 };
  assert.equal(classificar({ tipo: "quarto-cobertura", ...noiteQuente }).estado, "critica");
  assert.equal(classificar({ tipo: "quarto-idoso", ...noiteQuente }).estado, "sem-respiro");
  assert.equal(classificar({ tipo: "desconhecido", indice: 10 }).limiares.forte, 78);
  assert.equal(rotuloPerfil("quarto-crianca"), "Quarto de crianca");
  assert.equal(rotuloPerfil("desconhecido"), "Outro quarto da casa");
});

test("sem leitura vence qualquer noite quente e nunca e respira", () => {
  const c = classificar({ tipo: "quarto-idoso", indice: 0, horasAcima: 0, umidadePct: 0, leituraOk: false });
  assert.equal(c.estado, "sem-leitura"); assert.equal(c.margemAteForte, null);
  assert.match(c.acao, /nao e noite fresca/);
  assert.equal(c.confianca, "nenhuma");
});

test("limiar forte proprio deriva quente e sem-respiro", () => {
  assert.deepEqual(limiaresDe("quarto-idoso", 90), {
    quente: 54, semRespiro: 72, forte: 90, horasMinimas: 3, proprio: true,
  });
  assert.equal(limiaresDe("quarto-idoso", 10).proprio, false);
  assert.equal(limiaresDe("quarto-idoso", "abc").forte, 78);
  assert.equal(classificar({ tipo: "quarto-idoso", indice: 80, horasAcima: 5, umidadePct: 80, limiarForte: 90 }).estado, "sem-respiro");
});

test("entradas hostis nao quebram nem inventam", () => {
  assert.equal(classificar(null).estado, "respira");
  assert.equal(classificar({ tipo: "quarto-idoso", indice: "abc" }).indice, 0);
  assert.equal(classificar({ indice: -4 }).indice, 0);
  assert.equal(normalizarIndice(Number.POSITIVE_INFINITY), 0);
  assert.equal(normalizarIndice(99999), 100);
});

test("histerese segura a descida na borda e solta abaixo da margem", () => {
  const entrada = { tipo: "quarto-idoso", indice: 56, horasAcima: 4, umidadePct: 70 };
  const segurado = estadoComHisterese("sem-respiro", entrada);
  assert.equal(segurado.estado, "sem-respiro");
  assert.equal(segurado.seguradoPorHisterese, true);
  assert.equal(segurado.indice, 56);
  assert.equal(estadoComHisterese("sem-respiro", { ...entrada, indice: 50 }).estado, "quente");
  assert.equal(estadoComHisterese("critica", { ...entrada, indice: 74, horasAcima: 9 }).estado, "critica");
  assert.equal(estadoComHisterese("quente", { ...entrada, indice: 41, horasAcima: 2 }).estado, "quente");
  assert.equal(estadoComHisterese("respira", { ...entrada, indice: 90, horasAcima: 9 }).estado, "critica");
  assert.equal(estadoComHisterese("abafada", { ...entrada, indice: 10, horasAcima: 0, umidadePct: 90 }).estado, "abafada");
  assert.equal(estadoComHisterese("abafada", { ...entrada, indice: 5, horasAcima: 0, umidadePct: 5 }).estado, "respira");
  assert.equal(estadoComHisterese("lixo", entrada).estado, "quente");
  assert.equal(estadoComHisterese("sem-respiro", { ...entrada, leituraOk: false }).estado, "sem-leitura");
});

test("formatar indice", () => {
  assert.equal(formatarIndice(66), "66 de 100");
  assert.equal(formatarIndice(66.25), "66,3 de 100");
});

test("indice de calor a partir do pico do sensor de temperatura", () => {
  assert.equal(indiceDeCalor(200, 200, 3600), 0);
  assert.equal(indiceDeCalor(3600, 200, 3600), 100);
  assert.ok(Math.abs(indiceDeCalor(1900, 200, 3600) - 50) < 1e-9);
  assert.equal(indiceDeCalor(100, 200, 3600), 0);
  assert.equal(indiceDeCalor(4095, 200, 3600), 100);
  assert.equal(indiceDeCalor("x", 200, 3600), null);
  assert.equal(indiceDeCalor(1000, 3500, 3600), null);
  assert.equal(indiceDeCalor(1000, -1, 3600), null);
  assert.equal(indiceDeCalor(1000, 200, 5000), null);
});

test("bandas de supervisao do sensor de abafada e umidade", () => {
  assert.equal(bandaSupervisao(0), "falha");
  assert.equal(bandaSupervisao(300), "falha");
  assert.equal(bandaSupervisao(301), "molhado");
  assert.equal(bandaSupervisao(1500), "molhado");
  assert.equal(bandaSupervisao(1501), "respira");
  assert.equal(bandaSupervisao(3300), "respira");
  assert.equal(bandaSupervisao(3301), "falha");
  assert.equal(bandaSupervisao(4095), "falha");
  assert.equal(bandaSupervisao("x"), "falha");
  assert.equal(umidadeDoArPct(3300), 0);
  assert.ok(Math.abs(umidadeDoArPct(1800) - 50) < 1e-9);
  assert.equal(umidadeDoArPct(100), null);
  assert.equal(umidadeDoArPct("x"), null);
});

test("media maxima de janela e resumo da noite quente", () => {
  assert.equal(mediaMaximaJanela([], 10), 0);
  assert.equal(mediaMaximaJanela([10, 20, 60, 60, 60, 10], 3), 60);
  assert.equal(mediaMaximaJanela([30, 60], 10), 45);
  const r = resumoNoite([10, 48, 62, 85, 64, 30], "quarto-idoso");
  assert.equal(r.amostras, 6);
  assert.equal(r.indiceMaxima, 85);
  assert.equal(r.segundosAcimaQuente, 4);
  assert.equal(r.segundosAcimaSemRespiro, 3);
  assert.equal(r.segundosAcimaForte, 1);
  assert.equal(resumoNoite(null, "quarto-idoso").indiceMaxima, 0);
});

test("validar quarto", () => {
  const base = { nome: "Quarto da avo", tipo: "quarto-idoso", indice: 66, horasAcima: 9, umidadePct: 78 };
  assert.equal(validarQuarto(base).ok, true);
  assert.equal(validarQuarto({ ...base, nome: "x" }).ok, false);
  assert.equal(validarQuarto({ ...base, nome: "a".repeat(61) }).ok, false);
  assert.equal(validarQuarto({ ...base, tipo: "castelo" }).ok, false);
  assert.equal(validarQuarto({ ...base, indice: 400 }).ok, false);
  assert.equal(validarQuarto({ ...base, horasAcima: -1 }).ok, false);
  assert.equal(validarQuarto({ ...base, umidadePct: 140 }).ok, false);
  assert.equal(validarQuarto({ ...base, limiarForte: 10 }).ok, false);
  assert.equal(validarQuarto({ ...base, limiarForte: "" }).ok, true);
});

test("resumo conta estados e pior severidade", () => {
  const r = resumirQuartos([
    { tipo: "quarto-idoso", indice: 6, horasAcima: 0, umidadePct: 4 },
    { tipo: "quarto-idoso", indice: 28, horasAcima: 1, umidadePct: 92 },
    { tipo: "quarto-idoso", indice: 52, horasAcima: 4, umidadePct: 64 },
    { tipo: "quarto-idoso", indice: 66, horasAcima: 9, umidadePct: 78 },
    { tipo: "quarto-idoso", indice: 88, horasAcima: 26, umidadePct: 85 },
    { tipo: "quarto-idoso", indice: 30, horasAcima: 0, umidadePct: 40, leituraOk: false },
  ]);
  assert.deepEqual(r, {
    total: 6, respira: 1, abafada: 1, quente: 1, semRespiro: 1,
    critica: 1, semLeitura: 1, piorSeveridade: 3,
  });
  assert.equal(resumirQuartos(null).total, 0);
});

test("resposta exige conferir o quarto", () => {
  const base = { quando: "2026-12-22T10:00:00-03:00", indicePico: 88, horasAcima: 26 };
  assert.equal(validarResposta({ ...base, acoes: ["ventilou-quarto", "conferiu-idoso"] }).ok, true);
  const semConferir = validarResposta({ ...base, acoes: ["ventilou-quarto"] });
  assert.equal(semConferir.ok, false); assert.match(semConferir.erros.join(" "), /quarto/);
  assert.equal(validarResposta({ ...base, acoes: [] }).ok, false);
  assert.equal(validarResposta({ quando: "nunca", acoes: ["conferiu-idoso"], indicePico: 10, horasAcima: 3 }).ok, false);
  assert.equal(validarResposta({ ...base, acoes: ["rezou", "conferiu-idoso"] }).ok, false);
  assert.equal(validarResposta({ ...base, acoes: ["conferiu-idoso"], indicePico: 999 }).ok, false);
  assert.equal(validarResposta({ ...base, acoes: ["conferiu-idoso"], horasAcima: 9999 }).ok, false);
});

test("csv escapa separador e aspas", () => {
  const csv = respostasParaCsv([{ quando: "2026-12-22", quartoNome: 'Carro; "fundo"', tipo: "quarto-idoso", acoes: ["ventilou-quarto", "conferiu-idoso"], indicePico: 88, horasAcima: 26 }]);
  assert.match(csv, /"Carro; ""fundo"""/);
  assert.match(csv, /ventilou-quarto\+conferiu-idoso/);
  assert.equal(respostasParaCsv(null).trim().split("\n").length, 1);
});

test("relatorio declara simulador e limiar sem fingir garantia", () => {
  const txt = gerarRelatorioTexto(
    [{ nome: "Quarto da crianca", tipo: "quarto-crianca", indice: 88, horasAcima: 26, umidadePct: 85 }],
    [{ quando: "2026-12-22T09:00:00-03:00", quartoNome: "Quarto da avo", tipo: "quarto-idoso", acoes: ["conferiu-idoso"], indicePico: 88, horasAcima: 26 }],
    "2026-12-22T12:00:00-03:00");
  assert.match(txt, /Noite critica/);
  assert.match(txt, /não medição em tempo real/);
  assert.match(txt, /não garantia de detecção/);
});

test("frescor vence depois da validade", () => {
  assert.equal(dadoVencido("2027-01-31", "2027-01-31T12:00:00Z"), false);
  assert.equal(dadoVencido("2027-01-31", "2027-02-01T00:00:00Z"), true);
  assert.equal(dadoVencido("lixo", "2027-01-01"), true);
});

test("dados datados com fonte e cenario completo", () => {
  assert.equal(CONTEXTO_INMET.dataPublicacao, "2026-12-30");
  assert.match(CONTEXTO_INMET.fatos.join(" "), /2\.387 municipios em 15 estados/);
  assert.match(CONTEXTO_INMET.fatos.join(" "), /5 graus acima da media/);
  assert.match(LEITURA_DO_ALERTA.texto, /dispositivo medico/);
  assert.equal(CENARIOS.length, 6);
  const estados = CENARIOS.map((c) => classificar(c).estado);
  assert.deepEqual(estados, ["respira", "abafada", "quente", "sem-respiro", "critica", "sem-leitura"]);
});


test("noite sem respiro: minima alta alerta e persistencia conta sequencia", () => {
  const critica = classificarNoite([
    { hora: 22, temperatura: 30, umidade: 70 },
    { hora: 2, temperatura: 28.5, umidade: 74 },
    { hora: 5, temperatura: 29, umidade: 72 },
  ]);
  assert.equal(critica.nivel, "critica");
  assert.equal(critica.alerta, true);
  assert.equal(critica.horasAcimaDe28, 3);
  const fresca = classificarNoite([{ hora: 3, temperatura: 21, umidade: 60 }]);
  assert.equal(fresca.nivel, "respira");
  assert.equal(fresca.alerta, false);
  assert.throws(() => classificarNoite([]), /leituras_invalidas/);
  const seq = persistencia([critica, critica, critica, fresca]);
  assert.deepEqual(seq, { noites: 4, quentes: 3, sequencia: true });
});
