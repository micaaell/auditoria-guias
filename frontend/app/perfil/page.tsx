"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "../components/Sidebar";
import { UserCircle, Shield, CheckCircle2 } from "lucide-react";

export default function PerfilPage() {
  const router = useRouter();
  const [usuario, setUsuario] = useState<{ nome: string; username: string; perfil: string } | null>(null);
  const [totalAuditados, setTotalAuditados] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/");
      return;
    }

    fetch("http://localhost:8000/usuarios/me", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) {
          router.push("/");
          return;
        }
        setUsuario(data);

        // Busca pedidos para contar quantos foram auditados por este usuário
        fetch("http://localhost:8000/pedidos", {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((r) => r.json())
          .then((lista) => {
            const feitos = lista.filter((p: any) => p.auditado_por === data.nome).length;
            setTotalAuditados(feitos);
          });
      });
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex">
      <Sidebar />

      <main className="flex-1 p-8">
        <div className="max-w-2xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Meu Perfil</h1>
            <p className="text-sm text-slate-500">Informações da sua conta no sistema de auditoria.</p>
          </div>

          {!usuario ? (
            <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-slate-500">
              Carregando informações do perfil...
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-6">
              <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
                <div className="bg-blue-100 text-blue-700 p-4 rounded-full">
                  <UserCircle size={44} />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">{usuario.nome}</h2>
                  <p className="text-sm text-slate-500">
                    Login de acesso: <strong className="text-slate-700">@{usuario.username}</strong>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-5 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3">
                  <Shield className="text-blue-600 mt-0.5" size={20} />
                  <div>
                    <span className="text-xs font-bold uppercase text-slate-500">Cargo / Permissão</span>
                    <p className="text-base font-bold text-slate-800 mt-1">
                      {usuario.perfil === "admin" ? "Administrador" : "Conferente / Recepção"}
                    </p>
                  </div>
                </div>

                <div className="p-5 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3">
                  <CheckCircle2 className="text-green-600 mt-0.5" size={20} />
                  <div>
                    <span className="text-xs font-bold uppercase text-slate-500">Guias Conferidas</span>
                    <p className="text-2xl font-bold text-slate-900 mt-0.5">{totalAuditados}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}