-- Hondaisuki — esquema inicial

CREATE TABLE usuarios (
  id        INTEGER PRIMARY KEY,
  email     TEXT NOT NULL UNIQUE,
  apelido   TEXT NOT NULL,
  senha     TEXT NOT NULL,                       -- pbkdf2$iteracoes$sal$hash
  fuso      TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
  admin     INTEGER NOT NULL DEFAULT 0,
  criado_em INTEGER NOT NULL
);

CREATE TABLE sessoes (
  hash       TEXT PRIMARY KEY,                   -- sha256 do cookie
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira_em  INTEGER NOT NULL
);

CREATE TABLE carros (
  id              INTEGER PRIMARY KEY,
  usuario_id      INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome            TEXT NOT NULL,
  modelo          TEXT NOT NULL,                 -- id do catálogo em src/modelos.ts
  ano             INTEGER,
  descricao       TEXT NOT NULL DEFAULT '',
  foto_v          INTEGER NOT NULL DEFAULT 0,    -- 0 = sem foto; muda a cada troca
  publico         INTEGER NOT NULL DEFAULT 1,    -- perfil público e rankings
  mostrar_vmax    INTEGER NOT NULL DEFAULT 1,
  mostrar_viagens INTEGER NOT NULL DEFAULT 0,
  mostrar_uso     INTEGER NOT NULL DEFAULT 0,    -- km rodados e consumo
  criado_em       INTEGER NOT NULL
);
CREATE INDEX carros_usuario ON carros(usuario_id);

CREATE TABLE fotos (
  carro_id INTEGER PRIMARY KEY REFERENCES carros(id) ON DELETE CASCADE,
  dados    BLOB NOT NULL                         -- JPEG já reduzido no navegador
);

-- Painel físico. token_hash NULL = desvinculado.
CREATE TABLE aparelhos (
  id           INTEGER PRIMARY KEY,
  chip         TEXT NOT NULL UNIQUE,
  carro_id     INTEGER REFERENCES carros(id) ON DELETE SET NULL,
  token_hash   TEXT,
  fw           TEXT,
  perfil       TEXT,
  nome         TEXT,
  vinculado_em INTEGER,
  visto_em     INTEGER
);
CREATE INDEX aparelhos_token ON aparelhos(token_hash);
CREATE INDEX aparelhos_carro ON aparelhos(carro_id);

CREATE TABLE codigos (
  codigo    TEXT PRIMARY KEY,
  carro_id  INTEGER NOT NULL REFERENCES carros(id) ON DELETE CASCADE,
  expira_em INTEGER NOT NULL,
  usado_por TEXT                                 -- chip que já trocou este código
);

-- status: ok | suspeita (fora do plausível, aguardando moderação) | invalida
CREATE TABLE viagens (
  id            INTEGER PRIMARY KEY,
  aparelho_id   INTEGER NOT NULL,
  pid           TEXT NOT NULL,                   -- id gerado no painel
  carro_id      INTEGER NOT NULL REFERENCES carros(id) ON DELETE CASCADE,
  inicio_painel TEXT,                            -- hora informada pelo painel
  dur_s         INTEGER,
  z100          REAL,
  vmax          INTEGER,
  rpm_max       INTEGER,
  ect_max       INTEGER,
  dist_km       REAL,
  kml           REAL,
  recebido_em   INTEGER NOT NULL,                -- hora do servidor (epoch s)
  desvio_s      INTEGER,                         -- servidor - relógio do painel
  quando_est    INTEGER NOT NULL,                -- início estimado (epoch s)
  status        TEXT NOT NULL DEFAULT 'ok',
  motivo        TEXT,
  UNIQUE (aparelho_id, pid)
);
CREATE INDEX viagens_carro ON viagens(carro_id, quando_est);

CREATE TABLE arrancadas (
  id            INTEGER PRIMARY KEY,
  aparelho_id   INTEGER NOT NULL,
  pid           TEXT NOT NULL,
  carro_id      INTEGER NOT NULL REFERENCES carros(id) ON DELETE CASCADE,
  viagem_pid    TEXT,
  quando_painel TEXT,
  z100          REAL NOT NULL,
  trecho        TEXT,                            -- JSON {hz,pre,vel,rpm,tps} ou NULL
  recebido_em   INTEGER NOT NULL,
  desvio_s      INTEGER,
  quando_est    INTEGER NOT NULL,
  status        TEXT NOT NULL DEFAULT 'ok',
  motivo        TEXT,
  UNIQUE (aparelho_id, pid)
);
CREATE INDEX arrancadas_carro ON arrancadas(carro_id, z100);

CREATE TABLE denuncias (
  id         INTEGER PRIMARY KEY,
  carro_id   INTEGER NOT NULL REFERENCES carros(id) ON DELETE CASCADE,
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  motivo     TEXT NOT NULL,
  criado_em  INTEGER NOT NULL,
  resolvida  INTEGER NOT NULL DEFAULT 0
);

-- Contador de limite de uso por hora.
CREATE TABLE limites (
  chave  TEXT NOT NULL,
  janela INTEGER NOT NULL,
  n      INTEGER NOT NULL,
  PRIMARY KEY (chave, janela)
);
