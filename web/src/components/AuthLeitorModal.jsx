import { useState } from 'react';
import api from '../api/client.js';
import Modal from './Modal.jsx';

const FORM_INICIAL = {
  nome: '',
  email: '',
  telefone: '',
  senha: '',
  confirma: '',
};

export default function AuthLeitorModal({
  obrigatorio = false,
  titulo = 'Login necessário',
  modoInicial = 'entrar',
  onFechar,
  onSucesso,
}) {
  const [modo, setModo] = useState(obrigatorio ? null : modoInicial);
  const [form, setForm] = useState(FORM_INICIAL);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const alterar = (campo) => (evento) => {
    setForm((atual) => ({ ...atual, [campo]: evento.target.value }));
    setErro('');
  };

  const escolherModo = (novoModo) => {
    setErro('');
    setModo(novoModo);
  };

  async function enviar(evento) {
    evento.preventDefault();
    setErro('');

    if (modo === 'cadastrar') {
      if (!form.nome.trim() || !form.email.trim()) {
        setErro('Preencha nome e e-mail.');
        return;
      }
      if (form.senha.length < 4) {
        setErro('A senha deve ter no mínimo 4 caracteres.');
        return;
      }
      if (form.senha !== form.confirma) {
        setErro('A senha e a confirmação não coincidem.');
        return;
      }
    } else if (!form.email.trim() || !form.senha) {
      setErro('Informe e-mail e senha.');
      return;
    }

    setOcupado(true);
    try {
      const resposta =
        modo === 'entrar'
          ? await api.loginLeitor({ email: form.email.trim(), senha: form.senha })
          : await api.registrarLeitor({
              nome: form.nome.trim(),
              email: form.email.trim(),
              telefone: form.telefone.trim(),
              senha: form.senha,
              confirma: form.confirma,
            });
      onSucesso?.(resposta);
    } catch (e) {
      setErro(e.message || 'Não foi possível concluir a operação.');
    } finally {
      setOcupado(false);
    }
  }

  if (modo === null) {
    return (
      <Modal titulo={titulo} subtitulo="Você precisa estar identificado para pegar um item emprestado." onFechar={onFechar} largura="max-w-md">
        <div className="flex flex-col gap-3">
          <button type="button" className="gw-btn-primary w-full" onClick={() => escolherModo('entrar')}>
            Entrar
          </button>
          <button type="button" className="gw-btn-ghost w-full" onClick={() => escolherModo('cadastrar')}>
            Criar cadastro
          </button>
          <button type="button" className="gw-btn w-full text-gw-suave hover:text-gw-texto" onClick={onFechar}>
            Cancelar
          </button>
        </div>
      </Modal>
    );
  }

  const cadastrando = modo === 'cadastrar';

  return (
    <Modal
      titulo={cadastrando ? 'Criar cadastro' : 'Entrar'}
      subtitulo={obrigatorio ? titulo : 'Acesse sua área para gerenciar empréstimos e dados.'}
      onFechar={onFechar}
      largura="max-w-md"
    >
      <form onSubmit={enviar} className="flex flex-col gap-4">
        {cadastrando && (
          <>
            <div>
              <label className="gw-label" htmlFor="auth-nome">Nome</label>
              <input id="auth-nome" className="gw-input" value={form.nome} onChange={alterar('nome')} autoComplete="name" />
            </div>
            <div>
              <label className="gw-label" htmlFor="auth-telefone">Telefone <span className="normal-case text-gw-suave">(opcional)</span></label>
              <input id="auth-telefone" className="gw-input" value={form.telefone} onChange={alterar('telefone')} placeholder="(00) 00000-0000" autoComplete="tel" />
            </div>
          </>
        )}

        <div>
          <label className="gw-label" htmlFor="auth-email">E-mail</label>
          <input id="auth-email" type="email" className="gw-input" value={form.email} onChange={alterar('email')} autoComplete="email" />
        </div>

        <div>
          <label className="gw-label" htmlFor="auth-senha">
            Senha {cadastrando && <span className="normal-case text-gw-suave">(mínimo 4 caracteres)</span>}
          </label>
          <input id="auth-senha" type="password" className="gw-input" value={form.senha} onChange={alterar('senha')} autoComplete={cadastrando ? 'new-password' : 'current-password'} />
        </div>

        {cadastrando && (
          <div>
            <label className="gw-label" htmlFor="auth-confirma">Confirmar senha</label>
            <input id="auth-confirma" type="password" className="gw-input" value={form.confirma} onChange={alterar('confirma')} autoComplete="new-password" />
          </div>
        )}

        {!cadastrando && (
          <p className="rounded-md border border-gw-borda bg-gw-fundo px-3 py-2 text-[11px] leading-relaxed text-gw-suave">
            Primeiro acesso? Se seu e-mail já está cadastrado sem senha, entre com ele e defina sua senha na área do leitor.
          </p>
        )}

        {erro && (
          <p className="rounded-md border border-gw-hq bg-gw-hq/10 px-3 py-2 text-xs text-[#FF8A8A]">
            {erro}
            {/senha|cadastr/i.test(erro) && !cadastrando && (
              <span className="mt-1 block text-gw-suave">
                Dica: use a opção “Não, criar cadastro” com o mesmo e-mail para definir uma senha.
              </span>
            )}
          </p>
        )}

        <div className="mt-1 flex flex-wrap gap-2">
          <button type="submit" disabled={ocupado} className="gw-btn-primary flex-1">
            {ocupado ? 'Aguarde…' : cadastrando ? 'Cadastrar' : 'Entrar'}
          </button>
          {obrigatorio && (
            <button type="button" onClick={onFechar} className="gw-btn-ghost">
              Cancelar
            </button>
          )}
        </div>

        {obrigatorio && (
          <button
            type="button"
            onClick={() => escolherModo(cadastrando ? 'entrar' : 'cadastrar')}
            className="self-center text-xs text-gw-suave underline hover:text-gw-destaque"
          >
            {cadastrando ? 'Já possuo cadastro' : 'Quero criar cadastro'}
          </button>
        )}
      </form>
    </Modal>
  );
}
