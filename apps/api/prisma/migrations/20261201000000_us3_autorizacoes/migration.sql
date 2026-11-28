-- CreateTable
CREATE TABLE `autorizacao` (
    `id` VARCHAR(36) NOT NULL,
    `titular_pessoa_id` VARCHAR(36) NULL,
    `titular_organizacao_id` VARCHAR(36) NULL,
    `edital_id` VARCHAR(36) NULL,
    `modalidade_id` VARCHAR(36) NULL,
    `acao_id` VARCHAR(36) NULL,
    `inicio` DATE NOT NULL,
    `fim` DATE NOT NULL,
    `encerrada_em` DATE NULL,
    `motivo_encerramento` VARCHAR(255) NULL,
    `renovada_de_id` VARCHAR(36) NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    INDEX `autorizacao_titular_pessoa_id_idx`(`titular_pessoa_id`),
    INDEX `autorizacao_titular_organizacao_id_idx`(`titular_organizacao_id`),
    INDEX `autorizacao_edital_id_idx`(`edital_id`),
    INDEX `autorizacao_modalidade_id_idx`(`modalidade_id`),
    INDEX `autorizacao_acao_id_idx`(`acao_id`),
    INDEX `autorizacao_renovada_de_id_idx`(`renovada_de_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `indicacao` (
    `id` VARCHAR(36) NOT NULL,
    `autorizacao_id` VARCHAR(36) NOT NULL,
    `pessoa_id` VARCHAR(36) NOT NULL,
    `indicada_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `indicada_por` VARCHAR(36) NULL,
    `situacao_base` ENUM('AGUARDANDO_APROVACAO', 'RECUSADA', 'APROVADA', 'RETIRADA') NOT NULL DEFAULT 'AGUARDANDO_APROVACAO',
    `decidida_em` DATETIME(3) NULL,
    `decidida_por` VARCHAR(36) NULL,
    `motivo_recusa` VARCHAR(255) NULL,
    `retirada_em` DATE NULL,
    `ocupa_vaga` BOOLEAN NOT NULL DEFAULT false,
    `renovada_de_id` VARCHAR(36) NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    INDEX `indicacao_pessoa_id_idx`(`pessoa_id`),
    INDEX `indicacao_autorizacao_id_ocupa_vaga_idx`(`autorizacao_id`, `ocupa_vaga`),
    UNIQUE INDEX `indicacao_autorizacao_id_pessoa_id_key`(`autorizacao_id`, `pessoa_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ocupacao_vigente` (
    `pessoa_id` VARCHAR(36) NOT NULL,
    `indicacao_id` VARCHAR(36) NOT NULL,
    `desde` DATE NOT NULL,

    UNIQUE INDEX `ocupacao_vigente_indicacao_id_key`(`indicacao_id`),
    PRIMARY KEY (`pessoa_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aceite` (
    `id` VARCHAR(36) NOT NULL,
    `indicacao_id` VARCHAR(36) NOT NULL,
    `regimento_id` VARCHAR(36) NOT NULL,
    `termo_id` VARCHAR(36) NOT NULL,
    `forma` ENUM('ELETRONICO_TERMINAL', 'ELETRONICO_PORTAL', 'SEI') NOT NULL,
    `processo_sei` VARCHAR(30) NULL,
    `codigo_confirmacao_hash` VARCHAR(64) NULL,
    `ip_origem` VARCHAR(45) NULL,
    `conduzido_por` VARCHAR(36) NULL,
    `situacao` ENUM('VALIDO', 'AGUARDANDO_APROVACAO_GESTOR', 'RECUSADO') NOT NULL,
    `decidido_por` VARCHAR(36) NULL,
    `decidido_em` DATETIME(3) NULL,
    `motivo_recusa` VARCHAR(255) NULL,
    `responsavel_legal_aceite` BOOLEAN NOT NULL DEFAULT false,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    INDEX `aceite_indicacao_id_situacao_idx`(`indicacao_id`, `situacao`),
    INDEX `aceite_regimento_id_idx`(`regimento_id`),
    INDEX `aceite_termo_id_idx`(`termo_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `autorizacao` ADD CONSTRAINT `autorizacao_titular_pessoa_id_fkey` FOREIGN KEY (`titular_pessoa_id`) REFERENCES `pessoa`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `autorizacao` ADD CONSTRAINT `autorizacao_titular_organizacao_id_fkey` FOREIGN KEY (`titular_organizacao_id`) REFERENCES `organizacao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `autorizacao` ADD CONSTRAINT `autorizacao_edital_id_fkey` FOREIGN KEY (`edital_id`) REFERENCES `edital`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `autorizacao` ADD CONSTRAINT `autorizacao_modalidade_id_fkey` FOREIGN KEY (`modalidade_id`) REFERENCES `modalidade`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `autorizacao` ADD CONSTRAINT `autorizacao_acao_id_fkey` FOREIGN KEY (`acao_id`) REFERENCES `acao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `autorizacao` ADD CONSTRAINT `autorizacao_renovada_de_id_fkey` FOREIGN KEY (`renovada_de_id`) REFERENCES `autorizacao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `indicacao` ADD CONSTRAINT `indicacao_autorizacao_id_fkey` FOREIGN KEY (`autorizacao_id`) REFERENCES `autorizacao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `indicacao` ADD CONSTRAINT `indicacao_pessoa_id_fkey` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoa`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `indicacao` ADD CONSTRAINT `indicacao_renovada_de_id_fkey` FOREIGN KEY (`renovada_de_id`) REFERENCES `indicacao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ocupacao_vigente` ADD CONSTRAINT `ocupacao_vigente_pessoa_id_fkey` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoa`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ocupacao_vigente` ADD CONSTRAINT `ocupacao_vigente_indicacao_id_fkey` FOREIGN KEY (`indicacao_id`) REFERENCES `indicacao`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aceite` ADD CONSTRAINT `aceite_indicacao_id_fkey` FOREIGN KEY (`indicacao_id`) REFERENCES `indicacao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aceite` ADD CONSTRAINT `aceite_regimento_id_fkey` FOREIGN KEY (`regimento_id`) REFERENCES `documento_normativo`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aceite` ADD CONSTRAINT `aceite_termo_id_fkey` FOREIGN KEY (`termo_id`) REFERENCES `documento_normativo`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
