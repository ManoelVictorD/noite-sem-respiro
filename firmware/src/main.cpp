// Noite Sem Respiro - firmware ESP32.
// Sensor de calor de temperatura sob a noite (pico no ADC vira
// indice de 0 a 100) e placa sensora de abafada ao lado (banda fora do
// esperado e cabo rompido ou curto: sem leitura, nunca quarto
// respira). A indice do ultimo segundo e os horas fortes da
// janela de 10 s sao cruzados com o limiar do quarto protegido: LED por
// estado, buzzer em semRespiro, noite critica e sem leitura, botao
// reconhece e silencia, pagina na rede local com token para
// reconhecer/silenciar e avisar no celular. Sem secrets.h: modo
// offline, sem credencial padrao. OTA desligado (docs/FIRMWARE.md).
// Watchdog ligado.
#include <Arduino.h>
#include "esp09_guard.h"
#include "esp09_ota.h"
#include <Preferences.h>
#include <esp_system.h>
#include <esp_task_wdt.h>

#include "noite.h"

#if __has_include("secrets.h")
#include "secrets.h"
#define NOITE_TEM_REDE 1
#include <HTTPClient.h>
#include <WebServer.h>
#include <WiFi.h>
#else
#define NOITE_TEM_REDE 0
#endif

#ifndef NOITE_PERFIL
#define NOITE_PERFIL 0  // 0 = quarto de idoso (ver noite.h)
#endif
#ifndef NOITE_FORTE
#define NOITE_FORTE 0  // 0 = limiar padrao do quarto
#endif
#ifndef NOITE_BASE_ADC
#define NOITE_BASE_ADC 200  // linha de base da noite quieta, calibrar
#endif
#ifndef NOITE_FUNDO_ADC
#define NOITE_FUNDO_ADC 3600  // fundo de escala do sensor de temperatura, calibrar
#endif

namespace {

constexpr int kPinoCalorAdc = 34;  // sensor de temperatura sob a noite (somente entrada)
constexpr int kPinoAbafadaAdc = 35;    // placa de abafada (somente entrada)
constexpr int kPinoBotao = 26;       // botao de reconhecimento, INPUT_PULLUP
constexpr int kPinoLedVerde = 25;
constexpr int kPinoLedAmarelo = 33;
constexpr int kPinoLedVermelho = 32;
constexpr int kPinoBuzzer = 14;
constexpr uint32_t kBaldeMs = 500;   // 20 baldes = janela de 10 s
constexpr uint8_t kBaldes = 20;
constexpr uint32_t kSilencioMs = 30UL * 60UL * 1000UL;
constexpr uint32_t kFalhaSustentadaMs = 2000;
constexpr uint32_t kRefratarioMs = 80;  // um calor, uma contagem

Preferences prefs;
noite::Persistido persistido;
noite::Estado estadoAtual = noite::Estado::SemLeitura;
noite::Limiares limiares = noite::limiaresComForteProprio(
    static_cast<noite::Quarto>(NOITE_PERFIL), NOITE_FORTE);
uint8_t indiceAtual = 0;
uint16_t horasJanela = 0;
uint8_t umidadePctAtual = 0;
uint16_t baldes[kBaldes] = {};
uint8_t baldeAtual = 0;
uint8_t picoBaldeAtual = 0;
uint8_t picoBaldeAnterior = 0;
uint32_t ultimoBaldeMs = 0;
uint32_t ultimoBipMs = 0;
uint32_t ultimoCalorMs = 0;
bool acimaDoLimiar = false;
uint32_t silencioAteMs = 0;
uint32_t falhaDesdeMs = 0;
bool emFalha = true;
bool botaoAnterior = true;
uint32_t botaoDesdeMs = 0;

#if NOITE_TEM_REDE
WebServer servidor(80);
bool redeNoAr = false;
#endif

void salvar() {
  prefs.putUChar("maior", persistido.maiorIndice);
  prefs.putUInt("alertas", persistido.alertas);
  prefs.putUInt("reconh", persistido.reconhecimentos);
  prefs.putUInt("estado", persistido.ultimoEstado);
}

void reconhecer(uint32_t agora) {
  persistido.reconhecimentos++;
  silencioAteMs = agora + kSilencioMs;
  salvar();
  Serial.println("alerta reconhecido: buzzer silenciado por 30 min");
}

void aplicarSaidas(uint32_t agora) {
  const uint8_t sev = noite::severidade(estadoAtual);
  digitalWrite(kPinoLedVerde, sev == 0 ? HIGH : LOW);
  digitalWrite(kPinoLedAmarelo, sev == 1 ? HIGH : LOW);
  digitalWrite(kPinoLedVermelho, sev >= 2 ? HIGH : LOW);
  const bool silenciado = silencioAteMs != 0 &&
      static_cast<int32_t>(silencioAteMs - agora) > 0;
  if (sev >= 2 && !silenciado &&
      noite::decorridoMs(ultimoBipMs, agora) >= 5000) {
    ultimoBipMs = agora;
    const int frequencia = estadoAtual == noite::Estado::Critica
        ? 2200
        : (estadoAtual == noite::Estado::SemLeitura ? 1200 : 1600);
    tone(kPinoBuzzer, frequencia, 180);
  }
}

#if NOITE_TEM_REDE
bool autorizado() {
  const String token = servidor.header("X-Noite-Token");
  return noite::tokenConfere(NOITE_TOKEN, token.c_str());
}

String jsonStatus(uint32_t agora) {
  String json = "{";
  json += "\"estado\":\""; json += noite::nomeEstado(estadoAtual); json += "\",";
  json += "\"indice\":"; json += String(indiceAtual); json += ",";
  json += "\"horas_fortes_janela\":"; json += String(horasJanela); json += ",";
  json += "\"abafada_pct\":"; json += String(umidadePctAtual); json += ",";
  json += "\"maior_indice\":"; json += String(persistido.maiorIndice); json += ",";
  json += "\"limiar_forte\":"; json += String(limiares.forte); json += ",";
  json += "\"alertas\":"; json += String(persistido.alertas); json += ",";
  json += "\"reconhecimentos\":"; json += String(persistido.reconhecimentos);
  json += ",\"uptime_ms\":"; json += String(agora);
  json += "}";
  return json;
}

void enviarWebhookSeConfigurado() {
#ifdef NOITE_WEBHOOK_URL
  if (!noite::urlLocalSegura(NOITE_WEBHOOK_URL)) {
    Serial.println("webhook recusado: endereco nao e privado/local");
    return;
  }
  HTTPClient http;
  http.setTimeout(3000);
  if (http.begin(NOITE_WEBHOOK_URL)) {
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Noite-Token", NOITE_TOKEN);
    http.POST(jsonStatus(millis()));
    http.end();
  }
#endif
}

void iniciarRede() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(NOITE_WIFI_SSID, NOITE_WIFI_SENHA);
  const uint32_t limite = millis() + 20000;
  while (WiFi.status() != WL_CONNECTED &&
         static_cast<int32_t>(limite - millis()) > 0) {
    delay(250);
    esp_task_wdt_reset();
  }
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("sem Wi-Fi: seguindo offline (LED, buzzer, botao)");
    return;
  }
  redeNoAr = true;
  const char* cabecalhos[] = {"X-Noite-Token"};
  servidor.collectHeaders(cabecalhos, 1);
  servidor.on("/status", HTTP_GET, []() {
    servidor.send(200, "application/json", jsonStatus(millis()));
  });
  servidor.on("/", HTTP_GET, []() {
    String html = "<!doctype html><html lang=\"pt-BR\"><meta charset=\"utf-8\">"
                  "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
                  "<title>Noite Sem Respiro</title><h1>Noite Sem Respiro</h1><p>Estado: ";
    html += noite::nomeEstado(estadoAtual);
    html += "</p><p>Indice: ";
    html += String(indiceAtual);
    html += " de 100. Horas fortes em 10 s: ";
    html += String(horasJanela);
    html += ". Maior indice: ";
    html += String(persistido.maiorIndice);
    html += " de 100.</p><p>Para reconhecer ou silenciar, use POST com o cabecalho X-Noite-Token.</p></html>";
    servidor.send(200, "text/html; charset=utf-8", html);
  });
  servidor.on("/reconhecer", HTTP_POST, []() {
    if (!autorizado()) { servidor.send(401, "application/json", "{\"erro\":\"token\"}"); return; }
    reconhecer(millis());
    servidor.send(200, "application/json", jsonStatus(millis()));
  });
  servidor.on("/silenciar", HTTP_POST, []() {
    if (!autorizado()) { servidor.send(401, "application/json", "{\"erro\":\"token\"}"); return; }
    silencioAteMs = millis() + kSilencioMs;
    servidor.send(200, "application/json", "{\"silenciado_minutos\":30}");
  });
  servidor.onNotFound([]() { servidor.send(404, "application/json", "{\"erro\":\"nao-encontrado\"}"); });
  servidor.begin();
  Serial.print("rede local no ar: http://");
  Serial.println(WiFi.localIP());
}
#endif  // NOITE_TEM_REDE

// Le o sensor de temperatura e a placa de abafada: pico do balde, contagem de calor
// forte na subida do limiar quente com refratario, e falha
// sustentada fora das bandas de supervisao da abafada.
void amostrarSensores(uint32_t agora) {
  const int indice = noite::indiceDeCalor(
      analogRead(kPinoCalorAdc), NOITE_BASE_ADC, NOITE_FUNDO_ADC);
  if (indice >= 0) {
    if (indice > picoBaldeAtual) picoBaldeAtual = static_cast<uint8_t>(indice);
    const bool acima = indice >= limiares.quente;
    if (acima && !acimaDoLimiar &&
        noite::decorridoMs(ultimoCalorMs, agora) >= kRefratarioMs) {
      baldes[baldeAtual]++;
      ultimoCalorMs = agora;
    }
    acimaDoLimiar = acima;
  }
  const int leituraAbafada = analogRead(kPinoAbafadaAdc);
  if (noite::bandaSupervisao(leituraAbafada) == noite::Banda::Falha) {
    if (!emFalha) {
      emFalha = true;
      falhaDesdeMs = agora;
    }
  } else {
    emFalha = false;
    const int umidade = noite::umidadeDoArPct(leituraAbafada);
    umidadePctAtual = umidade < 0 ? 0 : static_cast<uint8_t>(umidade);
  }
}

// A cada balde de 500 ms: gira a janela de 10 s, soma os horas
// fortes, toma a indice do ultimo segundo e classifica com
// histerese. Falha sustentada vira sem leitura.
void avaliar(uint32_t agora) {
  baldeAtual = static_cast<uint8_t>((baldeAtual + 1) % kBaldes);
  baldes[baldeAtual] = 0;
  uint32_t horas = 0;
  for (uint8_t i = 0; i < kBaldes; i++) horas += baldes[i];
  horasJanela = static_cast<uint16_t>(horas > 600 ? 600 : horas);
  indiceAtual = picoBaldeAtual > picoBaldeAnterior
      ? picoBaldeAtual : picoBaldeAnterior;
  picoBaldeAnterior = picoBaldeAtual;
  picoBaldeAtual = 0;
  const bool leituraOk =
      !(emFalha && noite::decorridoMs(falhaDesdeMs, agora) >= kFalhaSustentadaMs);
  if (leituraOk && indiceAtual > persistido.maiorIndice) {
    persistido.maiorIndice = indiceAtual;
    salvar();
  }
  const noite::Leitura leitura{indiceAtual, horasJanela,
                               umidadePctAtual, leituraOk};
  const noite::Estado novo =
      noite::estadoComHisterese(estadoAtual, limiares, leitura);
  if (novo != estadoAtual) {
    estadoAtual = novo;
    persistido.ultimoEstado = static_cast<uint32_t>(novo);
    if (noite::severidade(novo) >= 2) persistido.alertas++;
    salvar();
    Serial.print("estado: ");
    Serial.print(noite::nomeEstado(novo));
    Serial.print(" indice=");
    Serial.print(indiceAtual);
    Serial.print(" horas_10s=");
    Serial.print(horasJanela);
    Serial.print(" abafada_pct=");
    Serial.println(umidadePctAtual);
#if NOITE_TEM_REDE
    if (redeNoAr && noite::severidade(novo) >= 2) enviarWebhookSeConfigurado();
#endif
  }
  aplicarSaidas(agora);
}

}  // namespace

// ESP-09 (2026-12-21): sequencia monotonica de versao persistida em
// NVS (anti-rollback). Downgrade detectado na partida fica registrado
// e sinalizado; a recusa na instalacao exige OTA assinado A/B e
// secure boot em hardware, aberto nomeado em docs/ESPECIALISTAS.md.
// O alerta local nunca e desligado por isto: aparelho de seguranca
// mudo e pior que aparelho em versao antiga sinalizada.
static constexpr uint32_t kFirmwareSeqEsp09 = 2;
static bool g_downgrade_detectado_esp09 = false;
static void VerificarAntiRollbackEsp09() {
  Preferences prefs_esp09;
  prefs_esp09.begin("esp09", false);
  const uint32_t persistida = prefs_esp09.getUInt("fw_seq", 0);
  if (noite::DecidirVersao(kFirmwareSeqEsp09, persistida) ==
      noite::DecisaoVersao::kDowngradeRecusado) {
    g_downgrade_detectado_esp09 = true;
    Serial.println("ESP-09: downgrade recusado, sequencia persistida maior");
  }
  // A sequencia persistida so avanca na confirmacao de saude da
  // imagem (Esp09OtaSaudeTick no loop): imagem nova que nao
  // confirma retorna a anterior sem virar downgrade.
  prefs_esp09.end();
  Serial.printf("ESP-09: sequencia %u, downgrade detectado: %s\n",
                static_cast<unsigned>(kFirmwareSeqEsp09),
                g_downgrade_detectado_esp09 ? "sim" : "nao");
}

void setup() {
  VerificarAntiRollbackEsp09();
  Serial.begin(115200);
  // Motivo do ultimo reinicio (ESP-09): brownout, watchdog e panico
  // ficam visiveis no serial, nunca reinicio silencioso sem causa.
  Serial.print("motivo do reinicio (esp_reset_reason): ");
  Serial.println(static_cast<int>(esp_reset_reason()));
  pinMode(kPinoBotao, INPUT_PULLUP);
  pinMode(kPinoLedVerde, OUTPUT);
  pinMode(kPinoLedAmarelo, OUTPUT);
  pinMode(kPinoLedVermelho, OUTPUT);
  pinMode(kPinoBuzzer, OUTPUT);
  analogReadResolution(12);

  prefs.begin("noite", false);
  persistido.maiorIndice = prefs.getUChar("maior", 0);
  persistido.alertas = prefs.getUInt("alertas", 0);
  persistido.reconhecimentos = prefs.getUInt("reconh", 0);
  persistido.ultimoEstado = prefs.getUInt("estado", 5);
  Serial.print("maior indice gravada (0 a 100): ");
  Serial.println(persistido.maiorIndice);

  esp_task_wdt_config_t wdt = {};
  wdt.timeout_ms = 30000;
  wdt.trigger_panic = true;
  esp_task_wdt_init(&wdt);
  esp_task_wdt_add(nullptr);

#if NOITE_TEM_REDE
  iniciarRede();
#else
  Serial.println("modo offline (sem secrets.h): LED, buzzer e botao");
#endif
  ultimoBaldeMs = millis();
  falhaDesdeMs = millis();
}

void loop() {
  noite::ota_aparelho::Esp09OtaSaudeTick(kFirmwareSeqEsp09);
  esp_task_wdt_reset();
  const uint32_t agora = millis();
  amostrarSensores(agora);
  if (noite::decorridoMs(ultimoBaldeMs, agora) >= kBaldeMs) {
    ultimoBaldeMs = agora;
    avaliar(agora);
  }
  const bool botao = digitalRead(kPinoBotao) == LOW;
  if (botao && !botaoAnterior) botaoDesdeMs = agora;
  if (!botao && botaoAnterior && noite::decorridoMs(botaoDesdeMs, agora) >= 800) {
    reconhecer(agora);  // segurar 0,8 s: evita toque acidental
  }
  botaoAnterior = botao;
#if NOITE_TEM_REDE
  if (redeNoAr) servidor.handleClient();
#endif
  delay(2);
}
