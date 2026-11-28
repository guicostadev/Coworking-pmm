'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { entrar } from '../../src/api-cliente/auth';
import { mensagemDeErro } from '../../src/api-cliente';
import { Campo } from '../../src/ui/Campo';
import { Principal } from '../../src/ui/Principal';

export default function Entrar() {
  const router = useRouter();
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const campoSenha = useRef<HTMLInputElement>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const { deveTrocarSenha } = await entrar(usuario.trim(), senha);
      router.replace(deveTrocarSenha ? '/trocar-senha' : '/painel');
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setSenha(''); // a senha nunca fica na tela depois de uma falha
      campoSenha.current?.focus();
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Principal>
      <h1>Entrar</h1>
      <p>Acesso da equipe do Espaço Coworking, com o usuário e a senha do sistema.</p>
      {erro ? <p role="alert">{erro}</p> : null}
      <form onSubmit={enviar} noValidate={false}>
        <Campo
          id="usuario"
          rotulo="Usuário"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={usuario}
          onChange={(e) => setUsuario(e.target.value)}
        />
        <div className="campo">
          <label htmlFor="senha">Senha</label>
          <input
            id="senha"
            ref={campoSenha}
            type="password"
            autoComplete="current-password"
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </div>
        <button type="submit" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </Principal>
  );
}
