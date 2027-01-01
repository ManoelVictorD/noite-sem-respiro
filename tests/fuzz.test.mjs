import assert from "node:assert/strict";
import test from "node:test";
import { bandaSupervisao, classificar, indiceDeCalor, resumirQuartos, umidadeDoArPct, validarQuarto } from "../web/src/core.js";

// Fuzz deterministico (semente fixa): 10000 entradas hostis.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

test("fuzz: classificar nunca quebra e severidade e coerente", () => {
  const rand = rng(20261222);
  const estados = new Set(["respira", "abafada", "quente", "sem-respiro", "critica", "sem-leitura"]);
  const tipos = ["quarto-idoso", "quarto-crianca", "quarto-interno", "quarto-cobertura", "outro", "lixo"];
  for (let i = 0; i < 10000; i += 1) {
    const c = classificar({
      tipo: tipos[Math.floor(rand() * tipos.length)],
      indice: (rand() - 0.1) * 140,
      horasAcima: Math.floor(rand() * 60) - 2,
      umidadePct: (rand() - 0.1) * 130,
      leituraOk: rand() > 0.1,
      limiarForte: rand() > 0.5 ? 30 + rand() * 70 : undefined,
    });
    assert.ok(estados.has(c.estado));
    assert.ok(c.severidade >= 0 && c.severidade <= 3);
    assert.ok(Number.isFinite(c.indice) && c.indice >= 0 && c.indice <= 100);
    assert.ok(c.limiares.quente < c.limiares.semRespiro);
    assert.ok(c.limiares.semRespiro < c.limiares.forte);
    // Sem respiro exige repeticao: sem horas minimos, nunca sem-respiro.
    if (c.horasAcima < c.limiares.horasMinimas) {
      assert.ok(c.estado !== "sem-respiro" && c.estado !== "critica");
    }
  }
  // Monotonicidade: indice maior nunca reduz a severidade com
  // repeticao e abafada fixas.
  let anterior = -1;
  for (let indice = 0; indice <= 100; indice += 2) {
    const c = classificar({ tipo: "quarto-idoso", indice, horasAcima: 9, umidadePct: 80 });
    assert.ok(c.severidade >= anterior, `indice ${indice}`);
    anterior = c.severidade;
  }
});

test("fuzz: resumo soma o total, bandas e indice nao quebram", () => {
  const rand = rng(42);
  const quartos = Array.from({ length: 500 }, (_, i) => ({
    nome: `Quarto ${i}`, tipo: "quarto-idoso",
    indice: rand() * 110, horasAcima: Math.floor(rand() * 40),
    umidadePct: rand() * 110, leituraOk: rand() > 0.2,
  }));
  const r = resumirQuartos(quartos);
  assert.equal(r.respira + r.abafada + r.quente + r.semRespiro + r.critica + r.semLeitura, 500);
  for (const b of quartos) assert.equal(typeof validarQuarto(b).ok, "boolean");
  for (let i = 0; i < 2000; i += 1) {
    assert.ok(["falha", "molhado", "respira"].includes(bandaSupervisao(rand() * 6000 - 500)));
    const umidade = umidadeDoArPct(rand() * 6000 - 500);
    assert.ok(umidade === null || (umidade >= 0 && umidade <= 100));
    const indice = indiceDeCalor(rand() * 5000, rand() * 500, 3000 + rand() * 1000);
    assert.ok(indice === null || (indice >= 0 && indice <= 100));
  }
});
