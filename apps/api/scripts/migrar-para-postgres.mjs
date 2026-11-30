// Cópia MySQL → PostgreSQL com conferência (T115, plano de migração do plan.md).
//
// Uso (as URLs vão por variável de ambiente para a senha não aparecer na lista de processos):
//   ORIGEM_URL=mysql://… DESTINO_URL=postgresql://… node scripts/migrar-para-postgres.mjs
//   (acrescente --so-verificar para só conferir um destino já copiado)
//
// Pré-requisitos: o destino já tem o schema (migração inicial do PostgreSQL, `db/portabilidade.md`)
// e está VAZIO. A cópia roda em UMA transação: ou copia tudo ou não copia nada.
// A conferência compara, por tabela, a contagem e um resumo SHA-256 de todas as linhas normalizadas
// (datas em milissegundos UTC, JSON com chaves ordenadas, bytes em hexadecimal).
// O relatório nunca imprime valores de colunas (há CPF cifrado, e-mails e telefones): só nomes de
// tabelas e colunas, contagens e resumos.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { URL } from 'node:url';
import mariadb from 'mariadb';
import pg from 'pg';

const OID_TIMESTAMP = 1114;
const OID_TIMESTAMPTZ = 1184;
const OID_DATE = 1082;

/** Datas e horas chegam do PostgreSQL como texto, sem conversão pelo fuso da máquina. */
const tiposPg = {
  getTypeParser(oid, formato) {
    if (oid === OID_TIMESTAMP || oid === OID_TIMESTAMPTZ || oid === OID_DATE) return (v) => v;
    return pg.types.getTypeParser(oid, formato);
  },
};

const aspas = (nome) => `"${String(nome).replaceAll('"', '""')}"`;

function jsonEstavel(v) {
  if (Array.isArray(v)) return `[${v.map(jsonEstavel).join(',')}]`;
  if (v !== null && typeof v === 'object') {
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${jsonEstavel(v[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}

/** Valor do MySQL no formato que o PostgreSQL aceita para a coluna. */
export function paraPostgres(valor, tipo) {
  if (valor === null || valor === undefined) return null;
  if (tipo === 'boolean') return Boolean(Number(valor));
  if (tipo === 'json' || tipo === 'jsonb')
    return typeof valor === 'string' ? valor : JSON.stringify(valor);
  return valor;
}

/** Forma canônica de um valor, igual nos dois bancos, para o resumo de conferência. */
export function normalizar(valor, tipo) {
  if (valor === null || valor === undefined) return '∅';
  switch (tipo) {
    case 'boolean':
      return valor === true || Number(valor) === 1 ? '1' : '0';
    case 'bytea':
      return Buffer.from(valor).toString('hex');
    case 'date':
      return String(valor).slice(0, 10);
    case 'timestamp without time zone':
    case 'timestamp with time zone': {
      const ms = Date.parse(`${String(valor).replace(' ', 'T')}Z`);
      return Number.isNaN(ms) ? `?${valor}` : String(ms);
    }
    case 'json':
    case 'jsonb':
      return jsonEstavel(typeof valor === 'string' ? JSON.parse(valor) : valor);
    default:
      return String(valor);
  }
}

/** Ordem de cópia: pais antes dos filhos (a auto-referência é tratada linha a linha). */
export function ordenarTabelas(tabelas, arestas) {
  const dependeDe = new Map(tabelas.map((t) => [t, new Set()]));
  for (const { filha, pai } of arestas) {
    if (filha !== pai && dependeDe.has(filha) && dependeDe.has(pai)) dependeDe.get(filha).add(pai);
  }
  const ordem = [];
  const restantes = new Set(tabelas);
  while (restantes.size > 0) {
    const prontas = [...restantes].filter((t) =>
      [...dependeDe.get(t)].every((p) => !restantes.has(p)),
    );
    if (prontas.length === 0)
      throw new Error(`Ciclo de chaves estrangeiras entre tabelas: ${[...restantes].join(', ')}`);
    prontas.sort();
    for (const t of prontas) {
      ordem.push(t);
      restantes.delete(t);
    }
  }
  return ordem;
}

/** Linhas com auto-referência: um pai sempre entra antes dos filhos. */
export function ordenarAutoReferencia(linhas, colunaId, colunasFk) {
  const inseridos = new Set();
  const pendentes = [...linhas];
  const ordem = [];
  while (pendentes.length > 0) {
    const antes = pendentes.length;
    for (let i = 0; i < pendentes.length;) {
      const l = pendentes[i];
      const ok = colunasFk.every((c) => l[c] == null || inseridos.has(l[c]));
      if (ok) {
        ordem.push(l);
        inseridos.add(l[colunaId]);
        pendentes.splice(i, 1);
      } else i++;
    }
    if (pendentes.length === antes)
      throw new Error('Auto-referência sem raiz (ciclo ou pai inexistente) em uma tabela.');
  }
  return ordem;
}

async function descreverDestino(pgc) {
  const tabelas = (
    await pgc.query(
      `select table_name from information_schema.tables
       where table_schema = 'public' and table_type = 'BASE TABLE' and table_name <> '_prisma_migrations'
       order by table_name`,
    )
  ).rows.map((r) => r.table_name);
  const colunas = new Map();
  const cols = await pgc.query(
    `select table_name, column_name, data_type from information_schema.columns
     where table_schema = 'public' order by table_name, ordinal_position`,
  );
  for (const r of cols.rows) {
    if (!colunas.has(r.table_name)) colunas.set(r.table_name, []);
    colunas.get(r.table_name).push({ nome: r.column_name, tipo: r.data_type });
  }
  const arestas = (
    await pgc.query(
      `select cf.relname as filha, cp.relname as pai
       from pg_constraint c
       join pg_class cf on cf.oid = c.conrelid
       join pg_class cp on cp.oid = c.confrelid
       where c.contype = 'f' and c.connamespace = 'public'::regnamespace`,
    )
  ).rows;
  const autoFk = new Map();
  const af = await pgc.query(
    `select cf.relname as tabela, a.attname as coluna
     from pg_constraint c
     join pg_class cf on cf.oid = c.conrelid
     join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
     where c.contype = 'f' and c.conrelid = c.confrelid and c.connamespace = 'public'::regnamespace`,
  );
  for (const r of af.rows) {
    if (!autoFk.has(r.tabela)) autoFk.set(r.tabela, []);
    autoFk.get(r.tabela).push(r.coluna);
  }
  return { tabelas, colunas, arestas, autoFk };
}

async function lerOrigem(my, tabela, colunas) {
  const lista = colunas.map((c) => `\`${c.nome}\``).join(', ');
  return my.query(`select ${lista} from \`${tabela}\``);
}

async function lerDestino(pgc, tabela, colunas) {
  const lista = colunas.map((c) => aspas(c.nome)).join(', ');
  return (await pgc.query(`select ${lista} from ${aspas(tabela)}`)).rows;
}

function resumo(linhas, colunas) {
  const digests = linhas.map((l) =>
    createHash('sha256')
      .update(colunas.map((c) => normalizar(l[c.nome], c.tipo)).join('\u001f'))
      .digest('hex'),
  );
  digests.sort();
  const h = createHash('sha256');
  for (const d of digests) h.update(d);
  return { total: digests.length, digest: h.digest('hex'), digests };
}

/**
 * Copia (a menos que `soVerificar`) e confere. Devolve `{ tabelas: [{ tabela, origem, destino, ok }], ok }`.
 * Lança erro se o schema dos dois lados divergir ou se o destino não estiver vazio.
 */
export async function migrar({
  origemUrl,
  destinoUrl,
  soVerificar = false,
  lote = 500,
  log = () => {},
}) {
  // Datas como texto (sem conversão pelo fuso da máquina): o DATETIME do Prisma já está em UTC.
  const urlOrigem = new URL(origemUrl);
  urlOrigem.searchParams.set('dateStrings', 'true');
  urlOrigem.searchParams.set('timezone', 'Z');
  const my = await mariadb.createConnection(urlOrigem.toString().replace(/^mysql:/i, 'mariadb:'));
  const pgc = new pg.Client({ connectionString: destinoUrl, types: tiposPg });
  await pgc.connect();
  try {
    const { tabelas, colunas, arestas, autoFk } = await descreverDestino(pgc);
    const ordem = ordenarTabelas(tabelas, arestas);

    // Schema dos dois lados precisa ter as mesmas tabelas e colunas.
    const doMy = (
      await my.query(
        `select table_name as t, column_name as c from information_schema.columns
         where table_schema = database() and table_name <> '_prisma_migrations'`,
      )
    ).reduce((m, r) => m.set(r.t, [...(m.get(r.t) ?? []), r.c]), new Map());
    const diferencas = [];
    for (const t of tabelas) {
      const a = (doMy.get(t) ?? []).sort().join(',');
      const b = colunas
        .get(t)
        .map((c) => c.nome)
        .sort()
        .join(',');
      if (a !== b) diferencas.push(t);
    }
    for (const t of doMy.keys()) if (!tabelas.includes(t)) diferencas.push(t);
    if (diferencas.length > 0)
      throw new Error(
        `Schema diferente entre origem e destino nas tabelas: ${diferencas.join(', ')}`,
      );

    if (!soVerificar) {
      for (const t of tabelas) {
        const n = Number((await pgc.query(`select count(*) as n from ${aspas(t)}`)).rows[0].n);
        if (n > 0)
          throw new Error(`O destino não está vazio (tabela ${t}); a cópia só roda em banco novo.`);
      }
      await pgc.query('begin');
      try {
        for (const t of ordem) {
          const cols = colunas.get(t);
          let linhas = await lerOrigem(my, t, cols);
          const fks = autoFk.get(t);
          if (fks && linhas.length > 0) {
            if (!cols.some((c) => c.nome === 'id'))
              throw new Error(`Tabela ${t} tem auto-referência mas não tem coluna id`);
            linhas = ordenarAutoReferencia(linhas, 'id', fks);
          }
          const porLote = Math.max(1, Math.min(lote, Math.floor(60000 / cols.length)));
          for (let i = 0; i < linhas.length; i += porLote) {
            const parte = linhas.slice(i, i + porLote);
            const nomes = cols.map((c) => aspas(c.nome)).join(',');
            // Auto-referência: cada linha vai sozinha para respeitar a ordem pai → filho.
            if (fks) {
              for (const l of parte) {
                await pgc.query(
                  `insert into ${aspas(t)} (${nomes}) values (${cols.map((_, k) => `$${k + 1}`).join(',')})`,
                  cols.map((c) => paraPostgres(l[c.nome], c.tipo)),
                );
              }
              continue;
            }
            const valores = [];
            const marcas = parte.map((l, r) => {
              const ph = cols.map((c, k) => {
                valores.push(paraPostgres(l[c.nome], c.tipo));
                return `$${r * cols.length + k + 1}`;
              });
              return `(${ph.join(',')})`;
            });
            await pgc.query(
              `insert into ${aspas(t)} (${nomes}) values ${marcas.join(',')}`,
              valores,
            );
          }
          log(`${t}: ${linhas.length} linha(s) copiada(s)`);
        }
        // Colunas com sequência (identidade ou serial): o próximo valor passa do maior copiado.
        const seqs = await pgc.query(
          `select c.relname as tabela, a.attname as coluna, pg_get_serial_sequence(quote_ident(c.relname), a.attname) as seq
           from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
           where c.relkind = 'r' and c.relnamespace = 'public'::regnamespace
             and pg_get_serial_sequence(quote_ident(c.relname), a.attname) is not null`,
        );
        for (const s of seqs.rows) {
          await pgc.query(
            `select setval($1, coalesce((select max(${aspas(s.coluna)}) from ${aspas(s.tabela)}), 1))`,
            [s.seq],
          );
        }
        await pgc.query('commit');
      } catch (e) {
        await pgc.query('rollback');
        throw e;
      }
    }

    const relatorio = [];
    for (const t of ordem) {
      const cols = colunas.get(t);
      const a = resumo(await lerOrigem(my, t, cols), cols);
      const b = resumo(await lerDestino(pgc, t, cols), cols);
      const ok = a.total === b.total && a.digest === b.digest;
      relatorio.push({ tabela: t, origem: a.total, destino: b.total, ok });
    }
    return { tabelas: relatorio, ok: relatorio.every((r) => r.ok) };
  } finally {
    await my.end();
    await pgc.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const origemUrl = process.env.ORIGEM_URL;
  const destinoUrl = process.env.DESTINO_URL;
  if (!origemUrl || !destinoUrl) {
    console.error('Informe ORIGEM_URL (mysql://…) e DESTINO_URL (postgresql://…) no ambiente.');
    process.exit(2);
  }
  const soVerificar = process.argv.includes('--so-verificar');
  try {
    const r = await migrar({ origemUrl, destinoUrl, soVerificar, log: console.log });
    for (const t of r.tabelas)
      console.log(`${t.ok ? 'OK ' : 'ERRO'} ${t.tabela}: origem ${t.origem}, destino ${t.destino}`);
    console.log(
      r.ok
        ? 'Conferência concluída: todas as tabelas batem.'
        : 'DIVERGÊNCIA: veja as tabelas marcadas com ERRO.',
    );
    process.exit(r.ok ? 0 : 1);
  } catch (e) {
    // A mensagem não inclui as URLs (carregam usuário e senha).
    console.error(`Falhou: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
