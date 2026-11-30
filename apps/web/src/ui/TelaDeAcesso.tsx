import type { ReactNode } from 'react';
import { Principal } from './Principal';

/** Moldura das telas sem sessão (entrar, trocar senha): painel de marca e cartão do formulário. */
export function TelaDeAcesso({ children }: { children: ReactNode }) {
  return (
    <div className="mn-auth">
      <div className="mn-auth-brand">
        <div>
          <img
            className="mn-logo mn-auth-logo"
            src="/ds-pmm/assets/logo/svg/prefeitura-maringa-branco-horizontal.svg"
            alt="Prefeitura de Maringá — Trabalhando por você"
            width={275}
            height={88}
          />
          <p className="mn-auth-brand-title">Coworking Impulso Maringá</p>
          <p className="mn-auth-brand-text">
            Espaço Coworking Público, AMTECH — Prefeitura de Maringá.
          </p>
        </div>
      </div>
      <Principal className="mn-auth-form-side">
        <div className="mn-auth-card">{children}</div>
      </Principal>
    </div>
  );
}
