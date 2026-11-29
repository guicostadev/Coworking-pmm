-- CreateTable
CREATE TABLE `autorizacao_imagem` (
    `id` VARCHAR(36) NOT NULL,
    `pessoa_id` VARCHAR(36) NOT NULL,
    `autorizada_em` DATE NOT NULL,
    `revogada_em` DATE NULL,
    `vigente` BOOLEAN NULL,
    `registrado_por` VARCHAR(36) NULL,
    `revogado_por` VARCHAR(36) NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `autorizacao_imagem_pessoa_id_vigente_key`(`pessoa_id`, `vigente`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `requisicao_dados` (
    `id` VARCHAR(36) NOT NULL,
    `pessoa_id` VARCHAR(36) NOT NULL,
    `tipo` ENUM('ACESSO', 'CORRECAO', 'PORTABILIDADE', 'TERCEIRO') NOT NULL,
    `numero_protocolo` VARCHAR(60) NOT NULL,
    `solicitante` VARCHAR(150) NOT NULL,
    `registrada_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `registrada_por` VARCHAR(36) NULL,
    `atendida_em` DATETIME(3) NULL,

    UNIQUE INDEX `requisicao_dados_numero_protocolo_key`(`numero_protocolo`),
    INDEX `requisicao_dados_pessoa_id_idx`(`pessoa_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `autorizacao_imagem` ADD CONSTRAINT `autorizacao_imagem_pessoa_id_fkey` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoa`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `requisicao_dados` ADD CONSTRAINT `requisicao_dados_pessoa_id_fkey` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoa`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
