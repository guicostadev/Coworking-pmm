-- AlterTable
ALTER TABLE `organizacao` ADD COLUMN `texto_busca` VARCHAR(700) NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE `pessoa` (
    `id` VARCHAR(36) NOT NULL,
    `nome_completo` VARCHAR(150) NOT NULL,
    `nome_social` VARCHAR(150) NULL,
    `cpf_cifrado` LONGBLOB NOT NULL,
    `cpf_hmac` VARCHAR(64) NOT NULL,
    `cpf_meio` VARCHAR(6) NOT NULL,
    `nascimento_cifrado` LONGBLOB NOT NULL,
    `e_menor_ate` DATE NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `telefone_cifrado` LONGBLOB NOT NULL,
    `perfil` ENUM('EMPREENDEDOR', 'STARTUP', 'AUTONOMO', 'ESTUDANTE', 'PESQUISADOR', 'AGENTE_INOVACAO', 'ALUNO_ACAO', 'REPRESENTANTE_INSTITUICAO') NOT NULL,
    `projeto_nome` VARCHAR(120) NULL,
    `projeto_descricao` VARCHAR(500) NULL,
    `foto_id` VARCHAR(36) NULL,
    `texto_busca` VARCHAR(700) NOT NULL,
    `situacao_cadastro` ENUM('COMPLETO', 'AGUARDANDO_TERMO_RESPONSAVEL', 'RECUSADO', 'ANONIMIZADO') NOT NULL DEFAULT 'COMPLETO',
    `anonimizado_em` DATETIME(3) NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    UNIQUE INDEX `pessoa_cpf_hmac_key`(`cpf_hmac`),
    UNIQUE INDEX `pessoa_email_key`(`email`),
    INDEX `pessoa_situacao_cadastro_idx`(`situacao_cadastro`),
    INDEX `pessoa_perfil_idx`(`perfil`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `termo_responsavel` (
    `id` VARCHAR(36) NOT NULL,
    `pessoa_id` VARCHAR(36) NOT NULL,
    `responsavel_nome` VARCHAR(150) NOT NULL,
    `responsavel_cpf_hmac` VARCHAR(64) NOT NULL,
    `responsavel_cpf_cifrado` LONGBLOB NOT NULL,
    `parentesco` VARCHAR(40) NOT NULL,
    `arquivo_id` VARCHAR(36) NULL,
    `registrado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `registrado_por` VARCHAR(36) NULL,

    UNIQUE INDEX `termo_responsavel_pessoa_id_key`(`pessoa_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vinculo_organizacao` (
    `id` VARCHAR(36) NOT NULL,
    `organizacao_id` VARCHAR(36) NOT NULL,
    `pessoa_id` VARCHAR(36) NOT NULL,
    `papel` ENUM('RESPONSAVEL', 'INTEGRANTE') NOT NULL,
    `inicio` DATE NOT NULL,
    `fim` DATE NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizado_em` DATETIME(3) NOT NULL,
    `criado_por` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(36) NULL,

    INDEX `vinculo_organizacao_organizacao_id_pessoa_id_idx`(`organizacao_id`, `pessoa_id`),
    INDEX `vinculo_organizacao_pessoa_id_idx`(`pessoa_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `pessoa` ADD CONSTRAINT `pessoa_foto_id_fkey` FOREIGN KEY (`foto_id`) REFERENCES `arquivo`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `termo_responsavel` ADD CONSTRAINT `termo_responsavel_pessoa_id_fkey` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoa`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `termo_responsavel` ADD CONSTRAINT `termo_responsavel_arquivo_id_fkey` FOREIGN KEY (`arquivo_id`) REFERENCES `arquivo`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vinculo_organizacao` ADD CONSTRAINT `vinculo_organizacao_organizacao_id_fkey` FOREIGN KEY (`organizacao_id`) REFERENCES `organizacao`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vinculo_organizacao` ADD CONSTRAINT `vinculo_organizacao_pessoa_id_fkey` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoa`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
