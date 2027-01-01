#pragma once
#include <cstdint>
#include <cstddef>

// Nucleo puro do Noite Sem Respiro (sem Arduino): testavel no host.
// A noite quente na noite e classificada por dois sinais cruzados: a
// indice do calor (indice de 0 a 100 do sensor de temperatura) e a repeticao
// dos horas fortes na janela de 10 s, com a umidade do sensor de
// abafada como confirmacao. Abafada forte sem calor forte e so abafada;
// calor forte isolado e quente, nunca semRespiro. Limiares padrao
// sao valores de projeto ajustaveis na calibracao, nao garantia de
// deteccao. Sem leitura nunca vira quarto respira.
namespace noite {

enum class Estado : uint8_t {
  Respira = 0,
  Abafada = 1,
  Quente = 2,
  SemRespiro = 3,
  Critica = 4,
  SemLeitura = 5,
};

enum class Quarto : uint8_t {
  QuartoIdoso = 0,
  QuartoCrianca = 1,
  QuartoInterno = 2,
  QuartoCobertura = 3,
  Outro = 4,
};

struct Limiares {
  uint8_t quente;
  uint8_t semRespiro;
  uint8_t forte;
  uint8_t horasMinimas;
};

Limiares limiaresDe(Quarto quarto);
// Limiar forte proprio do dono (30 a 100): quente 60%, semRespiro
// 80%. Fora da faixa, devolve o padrao do quarto.
Limiares limiaresComForteProprio(Quarto quarto, uint8_t forte);

struct Leitura {
  uint8_t indice;        // indice de calor de 0 a 100
  uint16_t horasAcima;  // horas fortes na janela de 10 s
  uint8_t umidadePct;         // umidade do sensor de abafada, 0 a 100
  bool leituraOk;
};

Estado classificar(Quarto quarto, const Leitura& leitura);
Estado classificarComLimiares(const Limiares& limiares, const Leitura& leitura);
const char* nomeEstado(Estado estado);
uint8_t severidade(Estado estado);

// Histerese anti-oscilacao: descer do semRespiro exige a indice
// ficar margem abaixo do limiar do estado atual. Subir e imediato.
Estado estadoComHisterese(Estado anterior, const Limiares& limiares,
                          const Leitura& leitura, uint8_t margem = 6);

// Indice de calor de 0 a 100 a partir do pico do sensor de temperatura no ADC de
// 12 bits, entre a linha de base e o fundo de escala calibrados.
// Retorna -1 com calibracao invalida.
int indiceDeCalor(int picoAdc, int baseAdc = 200, int fundoAdc = 3600);

// Supervisao do sensor de abafada no ADC de 12 bits.
enum class Banda : uint8_t { Falha = 0, Umido = 1, Respira = 2 };
Banda bandaSupervisao(int leituraAdc);
// Umidade da placa de abafada em %; -1 fora das bandas.
int umidadeDoArPct(int leituraAdc);

// Relogio monotonico com volta de 32 bits (millis do ESP32).
uint32_t decorridoMs(uint32_t inicioMs, uint32_t agoraMs);

// Validacao de entrada de rede (ESP-09, ETSI EN 303 645, provisao
// 5.13): token recebido so e aceito para comparacao com tamanho entre
// 16 e 128 e alfabeto fechado imprimivel sem espaco. Entrada fora
// disso e recusada antes de qualquer comparacao, sem laco do tamanho
// que o atacante mandar.
bool entradaTokenValida(const char* recebido);

// Comparacao de token em tempo constante (sem vazamento por prefixo).
bool tokenConfere(const char* esperado, const char* recebido);

// Webhook so para endereco privado/local (anti-SSRF na rede de casa).
bool ipv4Privado(uint8_t a, uint8_t b, uint8_t c, uint8_t d);
bool urlLocalSegura(const char* url);

// Estado persistido minimo (NVS): maior indice, alertas, estado.
struct Persistido {
  uint8_t maiorIndice = 0;
  uint32_t alertas = 0;
  uint32_t reconhecimentos = 0;
  uint32_t ultimoEstado = 5;
};

}  // namespace noite
