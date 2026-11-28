-- CreateTable
CREATE TABLE `servidor` (
    `id` VARCHAR(36) NOT NULL,
    `nome` VARCHAR(150) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `email_verificado` BOOLEAN NOT NULL DEFAULT false,
    `image` VARCHAR(500) NULL,
    `usuario` VARCHAR(60) NULL,
    `usuario_exibicao` VARCHAR(60) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `desativado_em` DATETIME(3) NULL,
    `deve_trocar_senha` BOOLEAN NOT NULL DEFAULT false,
    `tentativas_falhas` INTEGER NOT NULL DEFAULT 0,
    `bloqueado_ate` DATETIME(3) NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,

    UNIQUE INDEX `servidor_email_key`(`email`),
    UNIQUE INDEX `servidor_usuario_key`(`usuario`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sessao` (
    `id` VARCHAR(36) NOT NULL,
    `expira_em` DATETIME(3) NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `ip` VARCHAR(45) NULL,
    `agente` VARCHAR(500) NULL,
    `servidor_id` VARCHAR(36) NOT NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,

    UNIQUE INDEX `sessao_token_key`(`token`),
    INDEX `sessao_servidor_id_idx`(`servidor_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `conta` (
    `id` VARCHAR(36) NOT NULL,
    `conta_externa_id` VARCHAR(191) NOT NULL,
    `provedor` VARCHAR(60) NOT NULL,
    `servidor_id` VARCHAR(36) NOT NULL,
    `token_acesso` TEXT NULL,
    `token_renovacao` TEXT NULL,
    `token_id` TEXT NULL,
    `token_acesso_expira_em` DATETIME(3) NULL,
    `token_renovacao_expira_em` DATETIME(3) NULL,
    `scope` VARCHAR(500) NULL,
    `senha_hash` VARCHAR(500) NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,

    INDEX `conta_servidor_id_idx`(`servidor_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `verificacao` (
    `id` VARCHAR(36) NOT NULL,
    `identificador` VARCHAR(254) NOT NULL,
    `valor` VARCHAR(500) NOT NULL,
    `expira_em` DATETIME(3) NOT NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,

    INDEX `verificacao_identificador_idx`(`identificador`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `perfil` (
    `id` VARCHAR(36) NOT NULL,
    `nome` VARCHAR(60) NOT NULL,
    `sistema` BOOLEAN NOT NULL DEFAULT false,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    UNIQUE INDEX `perfil_nome_key`(`nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `perfil_permissao` (
    `perfil_id` VARCHAR(36) NOT NULL,
    `permissao` VARCHAR(60) NOT NULL,

    PRIMARY KEY (`perfil_id`, `permissao`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `servidor_perfil` (
    `servidor_id` VARCHAR(36) NOT NULL,
    `perfil_id` VARCHAR(36) NOT NULL,

    INDEX `servidor_perfil_perfil_id_idx`(`perfil_id`),
    PRIMARY KEY (`servidor_id`, `perfil_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `registro_auditoria` (
    `id` VARCHAR(36) NOT NULL,
    `ocorrido_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `servidor_id` VARCHAR(36) NULL,
    `ator` VARCHAR(20) NOT NULL DEFAULT 'SERVIDOR',
    `acao` VARCHAR(60) NOT NULL,
    `entidade` VARCHAR(40) NOT NULL,
    `entidade_id` VARCHAR(36) NULL,
    `antes` JSON NULL,
    `depois` JSON NULL,
    `requisicao_id` VARCHAR(36) NULL,

    INDEX `registro_auditoria_ocorrido_em_idx`(`ocorrido_em`),
    INDEX `registro_auditoria_entidade_entidade_id_idx`(`entidade`, `entidade_id`),
    INDEX `registro_auditoria_servidor_id_idx`(`servidor_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `arquivo` (
    `id` VARCHAR(36) NOT NULL,
    `caminho` VARCHAR(500) NOT NULL,
    `tipo_mime` VARCHAR(100) NOT NULL,
    `tamanho` INTEGER NOT NULL,
    `sha256` VARCHAR(64) NOT NULL,
    `classificacao` ENUM('FOTO', 'TERMO', 'DOCUMENTO', 'IMPORTACAO') NOT NULL,
    `elimina_apos` DATE NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `criado_por` VARCHAR(36) NULL,

    INDEX `arquivo_elimina_apos_idx`(`elimina_apos`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `feriado` (
    `id` VARCHAR(36) NOT NULL,
    `data` DATE NOT NULL,
    `descricao` VARCHAR(120) NOT NULL,
    `abrangencia` ENUM('NACIONAL', 'ESTADUAL', 'MUNICIPAL', 'PONTO_FACULTATIVO') NOT NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    UNIQUE INDEX `feriado_data_key`(`data`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `codigo_confirmacao` (
    `id` VARCHAR(36) NOT NULL,
    `email_destino` VARCHAR(254) NOT NULL,
    `finalidade` ENUM('ACEITE_TERMINAL') NOT NULL,
    `codigo_hash` VARCHAR(64) NOT NULL,
    `expira_em` DATETIME(3) NOT NULL,
    `tentativas` INTEGER NOT NULL DEFAULT 0,
    `usado_em` DATETIME(3) NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `codigo_confirmacao_email_destino_finalidade_idx`(`email_destino`, `finalidade`),
    INDEX `codigo_confirmacao_expira_em_idx`(`expira_em`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `regra_retencao` (
    `tipo` ENUM('CADASTRO_RECUSADO_OU_INCOMPLETO', 'MENOR_AGUARDANDO_TERMO', 'TERMO_RESPONSAVEL', 'FOTO_ROSTO', 'LOG_AUDITORIA') NOT NULL,
    `prazo_dias` INTEGER NOT NULL,
    `referencia` VARCHAR(255) NOT NULL,
    `atualizado_em` DATETIME(3) NOT NULL,
    `atualizado_por` VARCHAR(36) NULL,

    PRIMARY KEY (`tipo`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sessao` ADD CONSTRAINT `sessao_servidor_id_fkey` FOREIGN KEY (`servidor_id`) REFERENCES `servidor`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `conta` ADD CONSTRAINT `conta_servidor_id_fkey` FOREIGN KEY (`servidor_id`) REFERENCES `servidor`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `perfil_permissao` ADD CONSTRAINT `perfil_permissao_perfil_id_fkey` FOREIGN KEY (`perfil_id`) REFERENCES `perfil`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `servidor_perfil` ADD CONSTRAINT `servidor_perfil_servidor_id_fkey` FOREIGN KEY (`servidor_id`) REFERENCES `servidor`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `servidor_perfil` ADD CONSTRAINT `servidor_perfil_perfil_id_fkey` FOREIGN KEY (`perfil_id`) REFERENCES `perfil`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `registro_auditoria` ADD CONSTRAINT `registro_auditoria_servidor_id_fkey` FOREIGN KEY (`servidor_id`) REFERENCES `servidor`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

