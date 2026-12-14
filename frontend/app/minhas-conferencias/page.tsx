"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "../components/Sidebar";
import {
  ClipboardCheck,
  CheckCircle2,
  AlertTriangle,
  Search,
  ChevronRight,
  FileText,
  ExternalLink,
} from "lucide-react";

interface DocumentoSalvo {
  id: number;
  nome_original: string;
  url: string;
}

interface Pedido {
  id: number;
  numero_pedido: string;
  data_atendimento: string;
  paciente_nome: string;
  convenio: string;
  status_auditoria: string;
  observacao_auditoria: string | null;
  auditado_por: string | null;
  documentos: DocumentoSalvo[];
}

export default function MinhasConferenciasPage() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [nomeUsuario, setNomeUsuario] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<"TODOS" | "Aprovado" | "Divergente">("TODOS");
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/");
      return;
    }

    const carregarDados = async () => {
      setCarregando(true);
      try {
        const [resUser, resPedidos] = await Promise.all([
          fetch("http://localhost:8000/usuarios/me", {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch("http://localhost:8000/pedidos", {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (resUser.status === 401 || resPedidos.status === 401) {
          localStorage.clear();
          router.push("/");
          return;
        }

        const dadosUser = await resUser.json();
        const todosPedidos: Pedido[] = await resPedidos.json();

        setNomeUsuario(dadosUser.nome);

        // Filtra apenas pedidos auditados pela conta logada
        const meusPedidos = todosPedidos.filter(
          (p) =>
            p.auditado_por &&
            p.auditado_por.trim().toLowerCase() === dadosUser.nome.trim().toLowerCase()
        );

        setPedidos(meusPedidos);
      } finally {
        setCarregando(false);
      }
    };

    carregarDados();
  }, [router]);

  const totalAprovados = pedidos.filter((p) => p.status_auditoria === "Aprovado").length;
  const totalDivergentes = pedidos.filter((p) => p.status_auditoria === "Divergente").length;

  const listaFiltrada = pedidos.filter((p) => {
    const bateStatus = filtroStatus === "TODOS" || p.status_auditoria === filtroStatus;
    const termo = busca.trim().toLowerCase();
    const bateBusca =
      termo === "" ||
      p.numero_pedido.toLowerCase().includes(termo) ||
      p.paciente_nome.toLowerCase().includes(termo) ||
      p.convenio.toLowerCase().includes(termo);

    return bateStatus && bateBusca;
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex">
      <Sidebar />

      <main className="flex-1 p-6 overflow-y-auto">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Cabeçalho */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <ClipboardCheck className="text-blue-600" size={24} />
                Minhas Conferências
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Histórico de pedidos auditados por{" "}
                <strong className="text-slate-700">{nomeUsuario || "sua conta"}</strong>
              </p>
            </div>

            <div className="flex gap-3">
              <div className="bg-slate-100 px-4 py-2.5 rounded-xl text-center">
                <span className="block text-xs font-semibold text-slate-500 uppercase">Total</span>
                <span className="text-lg font-bold text-slate-800">{pedidos.length}</span>
              </div>
              <div className="bg-green-50 border border-green-200 px-4 py-2.5 rounded-xl text-center">
                <span className="block text-xs font-semibold text-green-700 uppercase">Aprovados</span>
                <span className="text-lg font-bold text-green-700">{totalAprovados}</span>
              </div>
              <div className="bg-red-50 border border-red-200 px-4 py-2.5 rounded-xl text-center">
                <span className="block text-xs font-semibold text-red-700 uppercase">Divergentes</span>
                <span className="text-lg font-bold text-red-700">{totalDivergentes}</span>
              </div>
            </div>
          </div>

          {/* Barra de Filtros */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="flex gap-2">
              <button
                onClick={() => setFiltroStatus("TODOS")}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  filtroStatus === "TODOS"
                    ? "bg-slate-800 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Todos ({pedidos.length})
              </button>
              <button
                onClick={() => setFiltroStatus("Aprovado")}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                  filtroStatus === "Aprovado"
                    ? "bg-green-600 text-white"
                    : "bg-green-50 text-green-700 hover:bg-green-100"
                }`}
              >
                <CheckCircle2 size={14} /> Aprovados ({totalAprovados})
              </button>
              <button
                onClick={() => setFiltroStatus("Divergente")}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                  filtroStatus === "Divergente"
                    ? "bg-red-600 text-white"
                    : "bg-red-50 text-red-700 hover:bg-red-100"
                }`}
              >
                <AlertTriangle size={14} /> Divergentes ({totalDivergentes})
              </button>
            </div>

            <div className="relative w-full md:w-72">
              <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar pedido, paciente ou convênio..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Tabela de Conferências */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs uppercase text-slate-600">
                  <th className="p-4">Pedido</th>
                  <th className="p-4">Data</th>
                  <th className="p-4">Paciente</th>
                  <th className="p-4">Convênio</th>
                  <th className="p-4">Resultado</th>
                  <th className="p-4">Documentos</th>
                  <th className="p-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {carregando ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      Carregando suas conferências...
                    </td>
                  </tr>
                ) : listaFiltrada.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      Nenhuma conferência encontrada para esta conta.
                    </td>
                  </tr>
                ) : (
                  listaFiltrada.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 transition">
                      <td className="p-4 font-mono font-semibold text-blue-700">
                        {p.numero_pedido}
                      </td>
                      <td className="p-4 text-slate-600">{p.data_atendimento}</td>
                      <td className="p-4 font-medium">{p.paciente_nome}</td>
                      <td className="p-4">
                        <span className="bg-slate-200 text-slate-700 px-2 py-1 rounded text-xs font-semibold">
                          {p.convenio}
                        </span>
                      </td>
                      <td className="p-4">
                        {p.status_auditoria === "Aprovado" ? (
                          <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 px-2.5 py-1 rounded-full text-xs font-bold">
                            <CheckCircle2 size={13} /> Aprovado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 px-2.5 py-1 rounded-full text-xs font-bold">
                            <AlertTriangle size={13} /> Divergente
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        {p.documentos && p.documentos.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {p.documentos.map((doc) => (
                              <a
                                key={doc.id}
                                href={doc.url}
                                target="_blank"
                                                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-2 py-1 rounded text-xs font-medium"
                              >
                                <FileText size={12} />{" "}
                                {doc.nome_original.slice(0, 16)}{" "}
                                <ExternalLink size={10} />
                              </a>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Sem anexos
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() =>
                            router.push(`/pedido/${p.numero_pedido}`)
                          }
                          className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold px-3 py-1.5 rounded-lg text-xs transition"
                        >
                          Abrir <ChevronRight size={15} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
