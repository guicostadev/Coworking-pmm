'use client';

import { SENHA_MINIMA, trocaSenhaSchema } from '@coworking/contratos';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { trocarSenha } from '../../src/api-cliente/auth';
import { mensagemDeErro } from '../../src/api-cliente';
import { Campo } from '../../src/ui/Campo';
import { Principal } from '../../src/ui/Principal';

export default function TrocarSenha() {
  const router = useRouter();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [repeticao, setRepeticao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const parsed = trocaSenhaSchema.safeParse({ senhaAtual: atual, novaSenha: nova });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Senha inválida.');
      return;
    }
    if (nova !== repeticao) {
      setErro('As senhas novas não conferem.');
      return;
    }
    setEnviando(true);
    try {
      await trocarSenha(atual, nova);
      router.replace('/painel');
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Principal>
      <h1>Trocar senha</h1>
      <p>Escolha uma senha só sua antes de continuar.</p>
      {erro ? <p role="alert">{erro}</p> : null}
      <form onSubmit={enviar}>
        <Campo
          id="senha-atual"
          rotulo="Senha atual"
          type="password"
          autoComplete="current-password"
          required
          value={atual}
          onChange={(e) => setAtual(e.target.value)}
        />
        <Campo
          id="nova-senha"
          rotulo="Nova senha"
          ajuda={`Pelo menos ${SENHA_MINIMA} caracteres. Frases longas são boas senhas.`}
          type="password"
          autoComplete="new-password"
          required
          value={nova}
          onChange={(e) => setNova(e.target.value)}
        />
        <Campo
          id="repita-senha"
          rotulo="Repita a nova senha"
          type="password"
          autoComplete="new-password"
          required
          value={repeticao}
          onChange={(e) => setRepeticao(e.target.value)}
        />
        <button type="submit" disabled={enviando}>
          {enviando ? 'Salvando…' : 'Trocar senha'}
        </button>
      </form>
    </Principal>
  );
}
