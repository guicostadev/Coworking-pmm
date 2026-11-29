-- CreateTable
CREATE TABLE `revisao_modalidade` (
    `id` VARCHAR(36) NOT NULL,
    `autorizacao_id` VARCHAR(36) NOT NULL,
    `modalidade_anterior_id` VARCHAR(36) NOT NULL,
    `modalidade_nova_id` VARCHAR(36) NOT NULL,
    `efeito_em` DATE NOT NULL,
    `motivo` VARCHAR(255) NOT NULL,
    `aprovado_por` VARCHAR(36) NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `revisao_modalidade_autorizacao_id_efeito_em_idx`(`autorizacao_id`, `efeito_em`),
    INDEX `revisao_modalidade_modalidade_anterior_id_idx`(`modalidade_anterior_id`),
    INDEX `revisao_modalidade_modalidade_nova_id_idx`(`modalidade_nova_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `revisao_modalidade` ADD CONSTRAINT `revisao_modalidade_autorizacao_id_fkey` FOREIGN KEY (`autorizacao_id`) REFERENCES `autorizacao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `revisao_modalidade` ADD CONSTRAINT `revisao_modalidade_modalidade_anterior_id_fkey` FOREIGN KEY (`modalidade_anterior_id`) REFERENCES `modalidade`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `revisao_modalidade` ADD CONSTRAINT `revisao_modalidade_modalidade_nova_id_fkey` FOREIGN KEY (`modalidade_nova_id`) REFERENCES `modalidade`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
