// Mutacao dirigida do nucleo: cada mutante precisa ser morto pelos
// testes. Restaura o arquivo original sempre, mesmo em falha.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const caminho = new URL("../web/src/core.js", import.meta.url);
const original = readFileSync(caminho, "utf8");
const mutantes = [
  ["quente do carro 45 vira 50", "quente: 45, semRespiro: 60, forte: 78", "quente: 50, semRespiro: 60, forte: 78"],
  ["sem-respiro do carro 60 vira 65", "quente: 45, semRespiro: 60, forte: 78", "quente: 45, semRespiro: 65, forte: 78"],
  ["forte do carro 78 vira 83", "quente: 45, semRespiro: 60, forte: 78", "quente: 45, semRespiro: 60, forte: 83"],
  ["noite critica estrito", "indice >= limiares.forte && repetido", "indice > limiares.forte && repetido"],
  ["repeticao deixa de ser exigida", "const repetido = horas >= limiares.horasMinimas;", "const repetido = true;"],
  ["sem leitura vira respira", 'estado: "sem-leitura"', 'estado: "respira"'],
  ["conferir o quarto deixa de ser obrigatorio", 'if (!acoes.includes("conferiu-idoso"))', "if (false)"],
  ["banda de falha some", 'if (limitado <= 300) return "falha";', 'if (limitado <= 30) return "falha";'],
  ["histerese some", "if (atual.indice >= limiarDoAnterior - margemOk)", "if (false)"],
];

let mortos = 0;
try {
  for (const [nome, de, para] of mutantes) {
    if (!original.includes(de)) {
      console.error(`mutante nao aplicavel (trecho sumiu): ${nome}`);
      process.exitCode = 1;
      continue;
    }
    writeFileSync(caminho, original.replace(de, para));
    try {
      execFileSync(process.execPath, ["--test", "tests/core.test.mjs"], { stdio: "pipe" });
      console.error(`MUTANTE SOBREVIVEU: ${nome}`);
      process.exitCode = 1;
    } catch {
      mortos += 1;
      console.log(`mutante morto: ${nome}`);
    } finally {
      writeFileSync(caminho, original);
    }
  }
} finally {
  writeFileSync(caminho, original);
}
console.log(`mutacao: ${mortos}/${mutantes.length} mortos (break: 100%)`);
if (mortos !== mutantes.length) process.exit(1);
