import { useState } from 'react';
import api from '../api/client.js';
import Modal from './Modal.jsx';

export default function AuthAdminModal({ perfil = 'Bibliotecario', onFechar, onSucesso }) {
  const [form, setForm] = useState({ usuario: '', senha: '', perfil });
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const alterar = (campo) => (evento) => {
    setForm((atual) => ({ ...atual, [campo]: evento.target.value }));
    setErro('');
  };

  async function enviar(evento) {
    evento.preventDefault();
    if (!form.usuario.trim() || !form.senha) {
      setErro('Informe usuário e senha.');
      return;
    }
    setOcupado(true);
    setErro('');
    try {
      const resposta = await api.loginAdmin({
        usuario: form.usuario.trim(),
        senha: form.senha,
        perfil: form.perfil,
      });
      onSucesso?.(resposta);
    } catch (e) {
      setErro(e.message || 'Não foi possível entrar no painel administrativo.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Modal
      titulo={`Acesso ${perfil === 'Gerente' ? 'do Gerente' : 'do Bibliotecário'}`}
      subtitulo="Informe as credenciais da equipe para acessar o painel administrativo."
      onFechar={onFechar}
      largura="max-w-md"
    >
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <div>
          <label className="gw-label" htmlFor="admin-usuario-modal">Usuário</label>
          <input id="admin-usuario-modal" className="gw-input" value={form.usuario} onChange={alterar('usuario')} autoComplete="username" />
        </div>
        <div>
          <label className="gw-label" htmlFor="admin-senha-modal">Senha</label>
          <input id="admin-senha-modal" type="password" className="gw-input" value={form.senha} onChange={alterar('senha')} autoComplete="current-password" />
        </div>
        <div>
          <label className="gw-label" htmlFor="admin-perfil-modal">Perfil</label>
          <select id="admin-perfil-modal" className="gw-select" value={form.perfil} onChange={alterar('perfil')}>
            <option value="Bibliotecario">Bibliotecário</option>
            <option value="Gerente">Gerente</option>
          </select>
        </div>
        {erro && (
          <p className="rounded-md border border-gw-hq bg-gw-hq/10 px-3 py-2 text-xs text-[#FF8A8A]">{erro}</p>
        )}
        <div className="mt-1 flex gap-2">
          <button type="submit" disabled={ocupado} className="gw-btn-primary flex-1">
            {ocupado ? 'Aguarde…' : 'Entrar'}
          </button>
          <button type="button" onClick={onFechar} className="gw-btn-ghost">
            Cancelar
          </button>
        </div>
      </form>
    </Modal>
  );
}
