import Link from 'next/link';
import { Principal } from '../src/ui/Principal';

export default function Inicio() {
  return (
    <Principal>
      <h1 className="mn-h1">Coworking Impulso Maringá</h1>
      <p>Sistema de gestão do Espaço Coworking Público, AMTECH — Prefeitura de Maringá.</p>
      <p>
        <Link href="/entrar">Entrar no painel</Link>
      </p>
    </Principal>
  );
}
