# Hondaisuki — Contrato da API do painel (v1)

Estado: **aprovado e implementado** na plataforma (`src/api.ts`). O teste
`scripts/teste.mjs` confere este contrato contra o servidor.

Este documento descreve tudo o que o firmware do painel (ESP32) precisa saber para
falar com a plataforma. As páginas do site (login, garagem, rankings) usam outras rotas
e não fazem parte deste contrato.

`hondaisuki.example` é um nome provisório: o domínio real ainda não foi escolhido.

---

## 1. Regras gerais

| Item | Regra |
|---|---|
| Endereço base | `https://hondaisuki.example/api/v1` |
| Transporte | Só HTTPS. A API nunca responde com redirecionamento (3xx) e nunca usa cookies. |
| Formato | JSON em UTF-8, nos dois sentidos. Enviar `Content-Type: application/json`. |
| Tamanho | Requisição: até **8 KB**. Resposta: sempre menor que **1 KB**. |
| Autenticação | `Authorization: Bearer <token>` em todas as rotas, menos `POST /vinculo`. |
| Identificação | Enviar `User-Agent: Hondaisuki/<versão do firmware>` (ex.: `Hondaisuki/0.4`). |
| Tempo de espera | Sugestão para o painel: 15 s por requisição. |
| Campos desconhecidos | Os dois lados **ignoram** campos que não conhecem. É assim que a v1 cresce sem quebrar firmware antigo. |

**Certificado TLS.** O painel deve validar o servidor por certificado **raiz** (ou pelo
pacote de raízes do ESP32). Não fixe o certificado do site em si: ele é trocado
automaticamente a cada poucos meses e o painel pararia de enviar.

**Horas.** O painel não tem fuso nem relógio confiável. Todas as horas que ele envia são
a "hora de parede" do relógio dele, sem fuso, no formato `AAAA-MM-DDTHH:MM:SS`
(ex.: `2026-11-16T20:30:15`). Toda requisição com corpo leva o campo `agora` com a hora
do painel no momento do envio. O servidor guarda a hora informada, a hora em que recebeu
e a diferença entre as duas, e usa essa diferença para estimar quando a viagem realmente
aconteceu, mesmo que o relógio do painel esteja errado.

**Identificador de registro (`id`).** Cada viagem e cada arrancada leva um `id` gerado no
painel: texto de 8 a 16 caracteres `[0-9a-f]`. Sugestão: 12 caracteres hexadecimais
sorteados com `esp_random()` quando o registro é criado, guardados junto com ele. O `id`
só precisa ser único dentro do mesmo aparelho. É ele que permite reenviar sem duplicar.

---

## 2. Vínculo do painel com um carro

1. No site, o dono abre o carro na garagem e pede **"Vincular painel"**. O site mostra um
   código de **6 caracteres** (letras maiúsculas e números, sem `0 O 1 I L`), válido por
   **60 minutos** e de uso único.
2. O dono digita o código na página de configuração do painel. O painel guarda o código
   e, na primeira vez que tiver internet, chama `POST /vinculo`.
3. O servidor devolve um **token**. O painel grava o token na memória (NVS), apaga o
   código e passa a usar o token em todas as outras rotas.
4. O token não expira. Ele deixa de valer quando o dono desvincula pelo site, quando o
   painel chama `DELETE /aparelho`, ou quando o mesmo aparelho é vinculado de novo.

Regras:

- Um aparelho fica vinculado a um carro por vez. Vincular de novo troca o carro e
  cancela o token anterior.
- Se a resposta do `POST /vinculo` se perder, o painel pode repetir a chamada com o
  mesmo código e o mesmo `aparelho` enquanto o código não vencer: recebe um token novo
  e o anterior é cancelado.
- O token é segredo. A página de configuração do painel não deve mostrá-lo.
- O painel aceita o código em maiúsculas ou minúsculas; o servidor não diferencia.

### POST /vinculo

Sem cabeçalho `Authorization`.

```json
{
  "codigo": "K7MQ4X",
  "aparelho": "a4cf12bd9e30",
  "fw": "0.4",
  "perfil": "civic98_p2e",
  "nome": "Civic 98 do Fe",
  "agora": "2026-11-16T20:30:15"
}
```

| Campo | Tipo | Regra |
|---|---|---|
| `codigo` | texto | 6 caracteres |
| `aparelho` | texto | identificador único do chip, 12 a 16 caracteres `[0-9a-f]` (ex.: o MAC do eFuse) |
| `fw` | texto | versão do firmware, até 12 caracteres |
| `perfil` | texto | perfil do veículo, até 24 caracteres `[a-z0-9_]` |
| `nome` | texto | nome do carro no painel, até 20 caracteres |
| `agora` | hora | hora do painel no envio |

Resposta `200`:

```json
{
  "token": "hdk_Zt8Qw3LmN0pXvB7cRy2KdF6hJs1UaE4g",
  "carro": { "id": 42, "nome": "Civic 98 do Fe" }
}
```

O token tem até 48 caracteres. `carro.nome` é o nome do carro no site (até 40
caracteres), para o painel mostrar "Vinculado a ...".

Erros próprios desta rota: `404 codigo_invalido` (código errado, vencido ou já usado por
outro aparelho). Nesse caso o painel apaga o código e pede um novo ao dono.

---

## 3. Rotas autenticadas

### PUT /aparelho — apresentar-se

Primeira chamada de toda sessão de envio. Atualiza a identidade do painel no site e
confirma que o token ainda vale.

```json
{
  "fw": "0.4",
  "perfil": "civic98_p2e",
  "nome": "Civic 98 do Fe",
  "agora": "2026-11-16T20:30:15"
}
```

Resposta `200`:

```json
{
  "carro": { "id": 42, "nome": "Civic 98 do Fe" },
  "hora": "2026-11-16T20:31:02"
}
```

`hora` é a hora certa no fuso da conta do dono. Uso opcional: o painel pode oferecer
"acertar relógio" com ela.

### POST /viagens — resumo de viagens

Uma viagem vai do ligar ao desligar do painel. Envie só viagens **encerradas**: o mesmo
`id` enviado de novo é ignorado, então uma viagem em andamento não seria atualizada
depois. Até **10 viagens** por requisição.

```json
{
  "agora": "2026-11-16T20:30:15",
  "itens": [
    {
      "id": "3fa9c2e17b04",
      "inicio": "2026-11-14T18:02:40",
      "dur_s": 2710,
      "z100": 11.4,
      "vmax": 118,
      "rpm_max": 6900,
      "ect_max": 94,
      "dist_km": 31.6,
      "kml": 12.3
    }
  ]
}
```

| Campo | Tipo | Faixa aceita | Observação |
|---|---|---|---|
| `id` | texto | 8 a 16 hex | obrigatório |
| `inicio` | hora | — | hora do painel quando a viagem começou |
| `dur_s` | inteiro | 0 a 172800 | duração em segundos |
| `z100` | número ou `null` | 2.0 a 60.0 | melhor 0 a 100 da viagem, uma casa decimal; `null` se não houve |
| `vmax` | inteiro | 0 a 250 | km/h |
| `rpm_max` | inteiro | 0 a 12000 | |
| `ect_max` | inteiro | -40 a 150 | °C |
| `dist_km` | número | 0 a 2000 | uma casa decimal |
| `kml` | número ou `null` | 0.1 a 40 | consumo médio estimado; `null` se não calculado |

Resposta `200`: ver "Resposta de lote" abaixo.

### POST /arrancadas — tentativas de 0 a 100

Cada tentativa concluída de 0 a 100, com o trecho gravado quando houver. Até **3
arrancadas** por requisição, respeitando o limite de 8 KB (com trecho longo, envie uma
por vez).

```json
{
  "agora": "2026-11-16T20:30:15",
  "itens": [
    {
      "id": "9b1d44a0c7e2",
      "viagem": "3fa9c2e17b04",
      "quando": "2026-11-14T18:20:05",
      "z100": 11.4,
      "trecho": {
        "hz": 5,
        "pre": 10,
        "vel": [0,0,0,0,0,0,0,0,0,0,2,5,9,14,18,23,27,31],
        "rpm": [850,860,850,900,1800,2600,3100,3300,3200,3400,3900,4300,4800,5200,5600,6000,6400,6800],
        "tps": [0,0,0,0,35,80,100,100,100,100,100,100,100,100,100,100,100,100]
      }
    }
  ]
}
```

(Os vetores do exemplo estão cortados; um trecho real vai até depois dos 100 km/h.)

| Campo | Tipo | Regra |
|---|---|---|
| `id` | texto | 8 a 16 hex, obrigatório |
| `viagem` | texto | `id` da viagem em que aconteceu. O servidor aceita mesmo que essa viagem ainda não tenha sido enviada. |
| `quando` | hora | hora do painel no instante em que o carro chegou a 100 km/h |
| `z100` | número | 2.0 a 60.0, uma casa decimal |
| `trecho` | objeto | **opcional**. Serve só para o site desenhar a curva; a marca vale no ranking com ou sem ele. |

Campos do `trecho`:

| Campo | Tipo | Regra |
|---|---|---|
| `hz` | inteiro | amostras por segundo, de 1 a 10. Recomendado: **5**. Com 1 (direto do log CSV) a curva fica pobre. |
| `pre` | inteiro | quantas amostras do começo do vetor são **anteriores à largada**. A amostra de índice `pre` é a primeira com o carro em movimento. Recomendado: 2 s de amostras antes. |
| `vel` | inteiros | km/h, uma amostra por posição |
| `rpm` | inteiros | mesma quantidade de posições de `vel` |
| `tps` | inteiros | borboleta em %, 0 a 100, mesma quantidade de posições |

O trecho deve ir de uns 2 s antes da largada até uns 2 s depois de passar de 100 km/h.
Máximo de **400 amostras** por vetor (mínimo 2). Limites por amostra: `vel` 0 a 300,
`rpm` 0 a 12000, `tps` 0 a 100. O servidor confere só a forma do trecho, não o conteúdo.

Resposta `200`: ver "Resposta de lote".

### DELETE /aparelho — desvincular pelo painel

Sem corpo. Resposta `200` com `{"ok":true}`. O token deixa de valer; o painel apaga o
token. As viagens e marcas já enviadas continuam no carro.

---

## 4. Resposta de lote (viagens e arrancadas)

```json
{
  "aceitos": ["3fa9c2e17b04", "77c01e5ab9d3"],
  "rejeitados": [ { "id": "0d4e9a11f2c8", "erro": "valor_invalido" } ]
}
```

Regra única para o painel: **todo `id` que aparecer em `aceitos` ou em `rejeitados` está
resolvido e pode sair da fila.** O que não aparecer em nenhuma das duas listas continua
na fila.

- `aceitos`: gravado agora **ou já gravado antes** (reenvio). Reenviar nunca duplica.
- `rejeitados`: o registro tem defeito e reenviar não adianta. Valores de `erro`:
  `valor_invalido` (campo fora da faixa ou faltando), `trecho_invalido` (vetores de
  tamanhos diferentes, `hz`/`pre` fora da faixa, mais de 400 amostras).
- Se a requisição inteira falhar (qualquer status diferente de `200`), **nada** foi
  gravado e o painel reenvia tudo depois.

"Aceito" quer dizer só "recebido e guardado". O site ainda aplica um filtro de absurdo
por modelo (por exemplo, 0 a 100 abaixo de 4 s num Civic): a marca é aceita, mas fica
fora dos rankings até a moderação olhar. Isso não volta para o painel.

Um registro **sem `id` válido** não aparece em nenhuma das duas listas, porque não há
como responder por ele. Isso é defeito do firmware, não do dado.

---

## 5. Erros

Toda resposta de erro tem o mesmo formato:

```json
{ "erro": "token_invalido", "msg": "Painel desvinculado" }
```

`erro` é fixo e serve para o código; `msg` é um texto curto em português (até 60
caracteres) só para registro.

| Status | `erro` | Quando | O que o painel faz |
|---|---|---|---|
| 400 | `json_invalido` | corpo não é um objeto JSON, `itens` vazio ou acima do máximo, ou `fw`/`perfil`/`nome`/`aparelho` inválido | mostra "erro 400"; não reenvia igual (é defeito do firmware) |
| 401 | `token_invalido` | token ausente, desconhecido ou cancelado | apaga o token, mostra "desvinculado" e mantém a fila |
| 404 | `codigo_invalido` | só no `POST /vinculo` | apaga o código, pede outro |
| 404 | `rota_desconhecida` | endereço errado | mostra "erro 404" |
| 410 | `versao_encerrada` | a v1 foi desligada | mostra "atualize o painel"; para de tentar |
| 413 | `grande_demais` | corpo acima de 8 KB | reenvia em lotes menores |
| 429 | `muitas_requisicoes` | limite de uso estourado | espera os segundos do cabeçalho `Retry-After` e tenta de novo |
| 5xx | `erro_servidor` (pode vir sem corpo) | falha do servidor | mantém a fila, tenta na próxima conexão |

Limites de uso: 120 requisições por hora por token; 10 tentativas de `POST /vinculo` por
hora por endereço de rede.

---

## 6. Sessão de envio, do ponto de vista do painel

```
conectou no Wi-Fi
  ├─ tem código guardado e não tem token?  → POST /vinculo
  ├─ PUT /aparelho
  ├─ POST /viagens      (lotes de até 10, até esvaziar a fila)
  └─ POST /arrancadas   (uma por vez se tiver trecho)
```

O que mostrar na telinha:

| Situação | Texto |
|---|---|
| Wi-Fi não conecta, DNS, TLS ou tempo de espera estourado | "sem internet" |
| Todas as respostas `200` e fila vazia | "enviado" |
| `401` | "desvinculado" |
| Qualquer outro status | "erro NNN" |

Se a sessão cair no meio, o que já voltou em `aceitos`/`rejeitados` está resolvido e o
resto fica para a próxima. Não há estado de sessão no servidor.

---

## 7. Sugestões para o firmware (fora do contrato)

- Fila em memória persistente (NVS ou SD) com as últimas ~20 viagens e ~10 arrancadas
  ainda não resolvidas; quando encher, descartar as mais antigas.
- Fechar e gravar o resumo da viagem antes do deep sleep.
- Não enfileirar viagens com menos de 0,1 km (painel ligado na garagem).
- Guardar o trecho da arrancada num buffer circular em RAM a 5 Hz
  (60 s × 5 Hz × 3 valores ≈ 2 KB), em vez de reler o CSV de 1 Hz.

## 8. Pontos em aberto

- Domínio definitivo (entra gravado no firmware).
- Taxa real de atualização da velocidade vinda da ECU: define se `hz` 5 é viável.
