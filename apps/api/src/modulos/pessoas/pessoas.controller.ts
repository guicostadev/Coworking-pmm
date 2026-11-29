import {
  atualizarPessoaSchema,
  buscaPorCpfSchema,
  consultaPessoasSchema,
  fichaSchema,
  novaPessoaSchema,
  termoResponsavelSchema,
} from '@coworking/contratos';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { type ImagemEnviada, PessoasService } from './pessoas.service.js';

const LIMITE_IMAGEM = { fileSize: 5 * 1024 * 1024 };

@Controller('pessoas')
export class PessoasController {
  constructor(private readonly servico: PessoasService) {}

  @Permissoes('cadastrar_pessoas')
  @Post()
  @UseInterceptors(FileInterceptor('foto', { limits: LIMITE_IMAGEM }))
  criar(
    @Body() corpo: unknown,
    @UploadedFile() foto: ImagemEnviada | undefined,
    @Req() req: Request,
  ) {
    return this.servico.criar(analisar(novaPessoaSchema, corpo), foto, req.servidor!.id);
  }

  @Permissoes('consultar_situacao')
  @Get()
  listar(@Query() consulta: unknown) {
    return this.servico.listar(analisar(consultaPessoasSchema, consulta));
  }

  /** CPF no corpo e não na URL, para não aparecer em log de acesso (FR-014). */
  @Permissoes('consultar_situacao')
  @Post('busca')
  @HttpCode(200)
  buscar(@Body() corpo: unknown) {
    return this.servico.buscarPorCpf(analisar(buscaPorCpfSchema, corpo).cpf);
  }

  @Permissoes('consultar_situacao')
  @Get(':id')
  obter(@Param('id') id: string, @Query('ficha') ficha: unknown, @Req() req: Request) {
    const completa = analisar(fichaSchema, ficha) === 'completa';
    const servidor = req.servidor!;
    return this.servico.obter(
      id,
      completa,
      servidor.permissoes.has('ver_ficha_completa'),
      servidor.id,
    );
  }

  @Permissoes('consultar_situacao')
  @Get(':id/foto')
  async foto(@Param('id') id: string, @Res() res: Response) {
    const { conteudo, tipoMime } = await this.servico.foto(id);
    res.setHeader('content-type', tipoMime);
    res.setHeader('cache-control', 'private, no-store');
    res.send(conteudo);
  }

  @Permissoes('cadastrar_pessoas')
  @Patch(':id')
  @UseInterceptors(FileInterceptor('foto', { limits: LIMITE_IMAGEM }))
  atualizar(
    @Param('id') id: string,
    @Body() corpo: unknown,
    @UploadedFile() foto: ImagemEnviada | undefined,
    @Req() req: Request,
  ) {
    return this.servico.atualizar(
      id,
      analisar(atualizarPessoaSchema, corpo),
      foto,
      req.servidor!.id,
    );
  }

  @Permissoes('registrar_termo_responsavel')
  @Post(':id/termo-responsavel')
  @UseInterceptors(FileInterceptor('arquivo', { limits: LIMITE_IMAGEM }))
  termo(
    @Param('id') id: string,
    @Body() corpo: unknown,
    @UploadedFile() arquivo: ImagemEnviada | undefined,
    @Req() req: Request,
  ) {
    if (corpo === undefined || corpo === null) {
      throw new ErroNegocio(400, 'ENTRADA_INVALIDA', 'Os dados enviados são inválidos.');
    }
    return this.servico.registrarTermo(
      id,
      analisar(termoResponsavelSchema, corpo),
      arquivo,
      req.servidor!.id,
    );
  }
}
