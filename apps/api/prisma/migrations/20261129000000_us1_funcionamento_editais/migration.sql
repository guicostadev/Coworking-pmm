-- CreateTable
CREATE TABLE `configuracao_funcionamento` (
    `id` VARCHAR(36) NOT NULL,
    `vigente_desde` DATE NOT NULL,
    `observacao` VARCHAR(255) NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    UNIQUE INDEX `configuracao_funcionamento_vigente_desde_key`(`vigente_desde`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `turno` (
    `id` VARCHAR(36) NOT NULL,
    `configuracao_id` VARCHAR(36) NOT NULL,
    `dia_semana` SMALLINT NOT NULL,
    `nome` VARCHAR(40) NOT NULL,
    `inicio` VARCHAR(5) NOT NULL,
    `fim` VARCHAR(5) NOT NULL,
    `exige_reserva` BOOLEAN NOT NULL DEFAULT false,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,

    INDEX `turno_configuracao_id_dia_semana_idx`(`configuracao_id`, `dia_semana`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `espaco_trabalho` (
    `id` VARCHAR(36) NOT NULL,
    `nome` VARCHAR(80) NOT NULL,
    `capacidade` SMALLINT NOT NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    UNIQUE INDEX `espaco_trabalho_nome_key`(`nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `excecao_data` (
    `id` VARCHAR(36) NOT NULL,
    `data` DATE NOT NULL,
    `espaco_id` VARCHAR(36) NULL,
    `tipo` ENUM('FECHADO', 'HORARIO_ESPECIAL') NOT NULL,
    `inicio` VARCHAR(5) NULL,
    `fim` VARCHAR(5) NULL,
    `motivo` VARCHAR(255) NOT NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    INDEX `excecao_data_data_idx`(`data`),
    INDEX `excecao_data_espaco_id_idx`(`espaco_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `programa` (
    `id` VARCHAR(36) NOT NULL,
    `nome` VARCHAR(120) NOT NULL,
    `descricao` TEXT NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    UNIQUE INDEX `programa_nome_key`(`nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `edital` (
    `id` VARCHAR(36) NOT NULL,
    `programa_id` VARCHAR(36) NOT NULL,
    `numero` VARCHAR(20) NOT NULL,
    `ano` SMALLINT NOT NULL,
    `link_publicacao` VARCHAR(500) NULL,
    `vigencia_inicio` DATE NOT NULL,
    `vigencia_fim` DATE NOT NULL,
    `vagas_total` SMALLINT NOT NULL,
    `vigencia_padrao_meses` SMALLINT NOT NULL DEFAULT 6,
    `permite_renovacao` BOOLEAN NOT NULL DEFAULT true,
    `exige_pj_renovacao_pf` BOOLEAN NOT NULL DEFAULT false,
    `idade_minima` SMALLINT NOT NULL DEFAULT 0,
    `aceita_menores` BOOLEAN NOT NULL DEFAULT false,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    UNIQUE INDEX `edital_programa_id_numero_ano_key`(`programa_id`, `numero`, `ano`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `modalidade` (
    `id` VARCHAR(36) NOT NULL,
    `edital_id` VARCHAR(36) NOT NULL,
    `nome` VARCHAR(80) NOT NULL,
    `frequencia_min_dias_semana` SMALLINT NOT NULL,
    `carga_horaria_semanal_min` SMALLINT NOT NULL,
    `vagas` SMALLINT NOT NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    UNIQUE INDEX `modalidade_edital_id_nome_key`(`edital_id`, `nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `modalidade_turno` (
    `modalidade_id` VARCHAR(36) NOT NULL,
    `nome_turno` VARCHAR(40) NOT NULL,

    PRIMARY KEY (`modalidade_id`, `nome_turno`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `organizacao` (
    `id` VARCHAR(36) NOT NULL,
    `tipo` ENUM('EMPRESA', 'STARTUP', 'INSTITUICAO') NOT NULL,
    `cnpj` VARCHAR(14) NOT NULL,
    `razao_social` VARCHAR(150) NOT NULL,
    `nome_fantasia` VARCHAR(150) NULL,
    `email` VARCHAR(254) NULL,
    `telefone` VARCHAR(30) NULL,
    `projeto_nome` VARCHAR(120) NULL,
    `projeto_descricao` VARCHAR(500) NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    UNIQUE INDEX `organizacao_cnpj_key`(`cnpj`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `acao` (
    `id` VARCHAR(36) NOT NULL,
    `nome` VARCHAR(120) NOT NULL,
    `organizacao_id` VARCHAR(36) NOT NULL,
    `programa_id` VARCHAR(36) NULL,
    `periodo_inicio` DATE NOT NULL,
    `periodo_fim` DATE NOT NULL,
    `vagas` SMALLINT NOT NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    INDEX `acao_organizacao_id_idx`(`organizacao_id`),
    INDEX `acao_programa_id_idx`(`programa_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `acao_horario` (
    `acao_id` VARCHAR(36) NOT NULL,
    `dia_semana` SMALLINT NOT NULL,
    `nome_turno` VARCHAR(40) NOT NULL,

    PRIMARY KEY (`acao_id`, `dia_semana`, `nome_turno`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `documento_normativo` (
    `id` VARCHAR(36) NOT NULL,
    `tipo` ENUM('REGIMENTO', 'TERMO_AUTORIZACAO') NOT NULL,
    `identificacao` VARCHAR(120) NOT NULL,
    `versao` VARCHAR(20) NOT NULL,
    `vigente_desde` DATE NOT NULL,
    `link` VARCHAR(500) NULL,
    `texto_hash` VARCHAR(64) NOT NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    INDEX `documento_normativo_tipo_vigente_desde_idx`(`tipo`, `vigente_desde`),
    UNIQUE INDEX `documento_normativo_tipo_versao_key`(`tipo`, `versao`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `turno` ADD CONSTRAINT `turno_configuracao_id_fkey` FOREIGN KEY (`configuracao_id`) REFERENCES `configuracao_funcionamento`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `excecao_data` ADD CONSTRAINT `excecao_data_espaco_id_fkey` FOREIGN KEY (`espaco_id`) REFERENCES `espaco_trabalho`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `edital` ADD CONSTRAINT `edital_programa_id_fkey` FOREIGN KEY (`programa_id`) REFERENCES `programa`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `modalidade` ADD CONSTRAINT `modalidade_edital_id_fkey` FOREIGN KEY (`edital_id`) REFERENCES `edital`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `modalidade_turno` ADD CONSTRAINT `modalidade_turno_modalidade_id_fkey` FOREIGN KEY (`modalidade_id`) REFERENCES `modalidade`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `acao` ADD CONSTRAINT `acao_organizacao_id_fkey` FOREIGN KEY (`organizacao_id`) REFERENCES `organizacao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `acao` ADD CONSTRAINT `acao_programa_id_fkey` FOREIGN KEY (`programa_id`) REFERENCES `programa`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `acao_horario` ADD CONSTRAINT `acao_horario_acao_id_fkey` FOREIGN KEY (`acao_id`) REFERENCES `acao`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
