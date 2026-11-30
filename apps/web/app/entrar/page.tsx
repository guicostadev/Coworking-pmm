'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { entrar } from '../../src/api-cliente/auth';
import { mensagemDeErro } from '../../src/api-cliente';
import { Alerta } from '../../src/ui/Alerta';
import { Campo } from '../../src/ui/Campo';
import { TelaDeAcesso } from '../../src/ui/TelaDeAcesso';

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
    <TelaDeAcesso>
      <h1 className="mn-h2">Entrar</h1>
      <p>Acesso da equipe do Espaço Coworking, com o usuário e a senha do sistema.</p>
      {erro ? <Alerta>{erro}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={enviar}>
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
        <Campo
          id="senha"
          rotulo="Senha"
          ref={campoSenha}
          type="password"
          autoComplete="current-password"
          required
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        <button
          type="submit"
          className="mn-btn mn-btn-primary"
          disabled={enviando}
          aria-busy={enviando}
        >
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </TelaDeAcesso>
  );
}
