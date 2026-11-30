"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Sidebar from "../../components/Sidebar";
import { UserPlus, ShieldCheck, Users } from "lucide-react";

interface UsuarioSistema {
  id: number;
  nome: string;
  username: string;
  perfil: string;
}

function FormularioNovoUsuario() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tipoInicial = searchParams.get("tipo") === "admin" ? "admin" : "conferente";

  const [tipoPerfil, setTipoPerfil] = useState<"conferente" | "admin">(tipoInicial);
  const [nome, setNome] = useState("");
  const [username, setUsername] = useState("");
  const [senha, setSenha] = useState("");
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [equipe, setEquipe] = useState<UsuarioSistema[]>([]);
  const [autorizado, setAutorizado] = useState(false);

  useEffect(() => {
    setTipoPerfil(searchParams.get("tipo") === "admin" ? "admin" : "conferente");
    setMensagem(null);
  }, [searchParams]);

  const carregarEquipe = async (token: string) => {
    const res = await fetch("http://localhost:8000/usuarios", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setEquipe(await res.json());
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    const perfil = localStorage.getItem("usuario_perfil");

    if (!token || perfil !== "admin") {
      router.push("/dashboard");
      return;
    }

    setAutorizado(true);
    carregarEquipe(token);
  }, [router]);

  const handleCadastrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensagem(null);
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const res = await fetch("http://localhost:8000/usuarios", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nome,
          username: username.trim().toLowerCase(),
          senha,
          perfil: tipoPerfil,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setMensagem({ tipo: "erro", texto: data.detail || "Não foi possível cadastrar." });
        return;
      }

      setMensagem({ tipo: "ok", texto: data.mensagem });
      setNome("");
      setUsername("");
      setSenha("");
      carregarEquipe(token);
    } catch {
      setMensagem({ tipo: "erro", texto: "Erro ao conectar com o servidor." });
    }
  };

  if (!autorizado) return null;

  const ehCadastroAdm = tipoPerfil === "admin";

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {ehCadastroAdm ? "Adicionar Novo Administrador" : "Adicionar Novo Conferente"}
        </h1>
        <p className="text-sm text-slate-500">
          {ehCadastroAdm
            ? "Cadastre um usuário com permissão total de administração."
            : "Crie um acesso individual para uma recepcionista ou conferente de guias."}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-xl ${ehCadastroAdm ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
              {ehCadastroAdm ? <ShieldCheck size={24} /> : <UserPlus size={24} />}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">Dados de Acesso</h2>
              <span className="text-xs font-semibold text-slate-500">
                Perfil selecionado: {ehCadastroAdm ? "Administrador" : "Conferente"}
              </span>
            </div>
          </div>

          {mensagem && (
            <div
              className={`p-3 rounded-lg text-sm border ${
                mensagem.tipo === "ok"
                  ? "bg-green-50 border-green-200 text-green-800"
                  : "bg-red-50 border-red-200 text-red-800"
              }`}
            >
              {mensagem.texto}
            </div>
          )}

          <form onSubmit={handleCadastrar} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Nome Completo</label>
              <input
                type="text"
                required
                placeholder="Ex: Ana Paula Souza"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Usuário (Login)</label>
              <input
                type="text"
                required
                placeholder="Ex: ana.recepcao"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Senha Inicial</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 rounded-lg text-sm transition"
            >
              {ehCadastroAdm ? "Salvar Administrador" : "Salvar Conferente"}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2 mb-4">
            <Users size={18} className="text-slate-600" /> Usuários Cadastrados ({equipe.length})
          </h3>
          <ul className="divide-y divide-slate-100">
            {equipe.map((u) => (
              <li key={u.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{u.nome}</p>
                  <p className="text-xs text-slate-500">@{u.username}</p>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    u.perfil === "admin"
                      ? "bg-purple-100 text-purple-700"
                      : "bg-blue-100 text-blue-700"
                  }`}
                >
                  {u.perfil === "admin" ? "Adm" : "Conferente"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function NovoUsuarioPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex">
      <Sidebar />
      <main className="flex-1 p-8">
        <Suspense fallback={<div className="p-8 text-center text-slate-500">Carregando...</div>}>
          <FormularioNovoUsuario />
        </Suspense>
      </main>
    </div>
  );
}