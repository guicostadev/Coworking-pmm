-- CreateTable
CREATE TABLE `decisao_administrativa` (
    `id` VARCHAR(36) NOT NULL,
    `tipo` ENUM('ADVERTENCIA', 'SUSPENSAO', 'DESCREDENCIAMENTO', 'RECURSO', 'REVOGACAO') NOT NULL,
    `indicacao_id` VARCHAR(36) NULL,
    `autorizacao_id` VARCHAR(36) NULL,
    `processo_sei` VARCHAR(30) NOT NULL,
    `autoridade` VARCHAR(120) NOT NULL,
    `data_decisao` DATE NOT NULL,
    `fundamentacao` VARCHAR(1000) NOT NULL,
    `efeito_inicio` DATE NULL,
    `suspensao_dias` INTEGER NULL,
    `intimacao_em` DATE NULL,
    `protocolado_em` DATE NULL,
    `recurso_de_id` VARCHAR(36) NULL,
    `recurso_resultado` ENUM('PROVIDO', 'NAO_PROVIDO', 'PENDENTE') NULL,
    `fora_do_prazo` BOOLEAN NOT NULL DEFAULT false,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `criado_por` VARCHAR(36) NULL,
    `atualizado_em` DATETIME(3) NOT NULL,
    `atualizado_por` VARCHAR(36) NULL,

    INDEX `decisao_administrativa_indicacao_id_idx`(`indicacao_id`),
    INDEX `decisao_administrativa_autorizacao_id_idx`(`autorizacao_id`),
    INDEX `decisao_administrativa_recurso_de_id_idx`(`recurso_de_id`),
    PRIMARY KEY (`id`),
    CONSTRAINT `decisao_administrativa_suspensao_dias_check` CHECK (`suspensao_dias` IS NULL OR `suspensao_dias` BETWEEN 5 AND 30)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `decisao_administrativa` ADD CONSTRAINT `decisao_administrativa_indicacao_id_fkey` FOREIGN KEY (`indicacao_id`) REFERENCES `indicacao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `decisao_administrativa` ADD CONSTRAINT `decisao_administrativa_autorizacao_id_fkey` FOREIGN KEY (`autorizacao_id`) REFERENCES `autorizacao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `decisao_administrativa` ADD CONSTRAINT `decisao_administrativa_recurso_de_id_fkey` FOREIGN KEY (`recurso_de_id`) REFERENCES `decisao_administrativa`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
