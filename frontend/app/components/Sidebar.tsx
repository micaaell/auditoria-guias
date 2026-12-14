"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  UserCircle,
  UserPlus,
  ClipboardCheck,
  ShieldCheck,
  LogOut,
  Link,
} from "lucide-react";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [nome, setNome] = useState("Usuário");
  const [perfil, setPerfil] = useState("conferente");

  useEffect(() => {
    setNome(localStorage.getItem("usuario_nome") || "Usuário");
    setPerfil(localStorage.getItem("usuario_perfil") || "conferente");
  }, []);

  const sair = () => {
    localStorage.clear();
    router.push("/");
  };

  const ehAdmin = perfil === "admin";

  const linkClass = (ativo: boolean) =>
    `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
      ativo
        ? "bg-blue-600 text-white"
        : "text-slate-300 hover:bg-slate-800 hover:text-white"
    }`;

  return (
    <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col justify-between shrink-0 min-h-screen h-screen sticky top-0 shrink-0">

      <div>
        <div className="p-6 border-b border-slate-800">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-400">
            Laboratório Paulo Gurgel
          </span>
          <h1 className="text-lg font-bold text-white mt-1">Auditoria de Guias</h1>
        </div>

        <nav className="p-4 space-y-1.5">
          <button
            onClick={() => router.push("/dashboard")}
            className={linkClass(pathname === "/dashboard")}
          >
            <LayoutDashboard size={18} /> Conferência de Guias
          </button>

          <button
            onClick={() => router.push("/perfil")}
            className={linkClass(pathname === "/perfil")}
          >
            <UserCircle size={18} /> Ver Meu Perfil
          </button>

          <button
            onClick={() => router.push("/minhas-conferencias")}
            className={linkClass(pathname === "/minhas-conferencias")}
          >
            <ClipboardCheck size={18} /> Minhas Conferências
          </button>



          {ehAdmin && (
            <div className="pt-4 mt-4 border-t border-slate-800 space-y-1.5">
              <p className="px-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Administração
              </p>

              <button
                onClick={() => router.push("/usuarios/novo?tipo=conferente")}
                className={linkClass(pathname === "/usuarios/novo")}
              >
                <UserPlus size={18} /> Adicionar Conferente
              </button>

              <button
                onClick={() => router.push("/usuarios/novo?tipo=admin")}
                className={linkClass(pathname === "/usuarios/novo")}
              >
                <ShieldCheck size={18} /> Adicionar Adm
              </button>
            </div>
          )}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-800">
        <div className="mb-3 px-2">
          <p className="text-sm font-semibold text-white truncate">{nome}</p>
          <span className="inline-block mt-0.5 text-[11px] uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-blue-400">
            {ehAdmin ? "Administrador" : "Conferente"}
          </span>
        </div>
        <button
          onClick={sair}
          className="w-full flex items-center justify-center gap-2 text-sm text-red-400 hover:bg-red-950/50 hover:text-red-300 px-3 py-2 rounded-lg transition"
        >
          <LogOut size={16} /> Sair do Sistema
        </button>
      </div>
    </aside>
  );
}
