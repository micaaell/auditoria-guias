"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "../components/Sidebar";
import {
  Upload,
  Search,
  ChevronRight,
  Clock,
  FolderCheck,
  FolderX,
  FileText,
  ExternalLink,
  X,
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
  qtd_exames: number;
  auditado_por: string | null;
  documentos: DocumentoSalvo[];
}

export default function DashboardPage() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [abaPasta, setAbaPasta] = useState<"Pendente" | "Aprovado" | "Divergente">("Pendente");
  const [filtroPedido, setFiltroPedido] = useState("");
  const [filtroPaciente, setFiltroPaciente] = useState("");
  const [filtroDataInicio, setFiltroDataInicio] = useState("");
  const [filtroDataFim, setFiltroDataFim] = useState("");
  const [filtroPosto, setFiltroPosto] = useState("TODOS");

  const extrairPosto = (numeroPedido: string) => {
    if (!numeroPedido || !numeroPedido.includes("-")) return "Sem Posto";
    const partes = numeroPedido.split("-");
    return partes[partes.length - 1].trim();
  };


  const converterBRParaISO = (dataBR: string) => {
    if (!dataBR || !dataBR.includes("/")) return "";
    const [dia, mes, ano] = dataBR.split("/");
    return `${ano}-${mes}-${dia}`;
  };

  const [filtroConvenio, setFiltroConvenio] = useState("TODOS");
  const [mensagemUpload, setMensagemUpload] = useState("");
  const [carregando, setCarregando] = useState(true);
  const router = useRouter();

  const formatarDataParaBR = (dataISO: string) => {
    if (!dataISO) return "";
    const [ano, mes, dia] = dataISO.split("-");
    return `${dia}/${mes}/${ano}`;
  };

  const carregarPedidos = async (token: string, dataParam = "", convParam = "TODOS") => {
    setCarregando(true);
    try {
      const params = new URLSearchParams();
      if (dataParam) params.append("data", dataParam);
      if (convParam !== "TODOS") params.append("convenio", convParam);

      const res = await fetch(`http://localhost:8000/pedidos?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        localStorage.clear();
        router.push("/");
        return;
      }
      setPedidos(await res.json());
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/");
      return;
    }
    carregarPedidos(token);
  }, [router]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files.length > 0 ? e.target.files[0] : null;
    if (!file) return;
    const token = localStorage.getItem("token");
    if (!token) return;

    const formData = new FormData();
    formData.append("arquivo", file);
    setMensagemUpload("Importando relatório do Softlab...");

    try {
      const res = await fetch("http://localhost:8000/importar-softlab", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      setMensagemUpload(data.mensagem || "Importação concluída!");
      carregarPedidos(token, "", filtroConvenio);
    } catch {
      setMensagemUpload("Erro ao importar arquivo.");
    }
  };
  const limparFiltros = () => {
    setFiltroPedido("");
    setFiltroPaciente("");
    setFiltroPosto("TODOS");
    setFiltroDataInicio("");
    setFiltroDataFim("");
    setFiltroConvenio("TODOS");
    const token = localStorage.getItem("token");
    if (token) carregarPedidos(token, "", "TODOS");
  };

  const pedidosFiltrados = pedidos.filter((p) => {
    const batePedido =
      filtroPedido.trim() === "" ||
      p.numero_pedido.toLowerCase().includes(filtroPedido.trim().toLowerCase());
    const batePaciente =
      filtroPaciente.trim() === "" ||
      p.paciente_nome.toLowerCase().includes(filtroPaciente.trim().toLowerCase());
    const batePosto =
      filtroPosto === "TODOS" || extrairPosto(p.numero_pedido) === filtroPosto;

    const dataPedidoISO = converterBRParaISO(p.data_atendimento);
    const bateDataInicio =
      filtroDataInicio === "" || (dataPedidoISO !== "" && dataPedidoISO >= filtroDataInicio);
    const bateDataFim =
      filtroDataFim === "" || (dataPedidoISO !== "" && dataPedidoISO <= filtroDataFim);

    return batePedido && batePaciente && batePosto && bateDataInicio && bateDataFim;
  });

  const pendentes = pedidosFiltrados.filter((p) => p.status_auditoria === "Pendente");
  const aprovados = pedidosFiltrados.filter((p) => p.status_auditoria === "Aprovado");
  const divergentes = pedidosFiltrados.filter((p) => p.status_auditoria === "Divergente");

  const listaExibida =
    abaPasta === "Pendente" ? pendentes : abaPasta === "Aprovado" ? aprovados : divergentes;

  const conveniosUnicos = ["TODOS", ...Array.from(new Set(pedidos.map((p) => p.convenio)))];
  const postosUnicos = [
    "TODOS",
    ...Array.from(new Set(pedidos.map((p) => extrairPosto(p.numero_pedido)))).sort(),
  ];

  const temFiltroAtivo =
    filtroPedido !== "" ||
    filtroPaciente !== "" ||
    filtroPosto !== "TODOS" ||
    filtroDataInicio !== "" ||
    filtroDataFim !== "" ||
    filtroConvenio !== "TODOS";


  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex">
      <Sidebar />

      <main className="flex-1 p-6 overflow-y-auto">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Pastas Clicáveis */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              onClick={() => setAbaPasta("Pendente")}
              className={`p-5 rounded-xl border text-left transition flex items-center justify-between ${
                abaPasta === "Pendente"
                  ? "bg-amber-50 border-amber-400 ring-2 ring-amber-200 shadow-sm"
                  : "bg-white border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div>
                <span className="text-xs font-bold uppercase text-amber-700">Fila de Trabalho</span>
                <h2 className="text-lg font-bold text-slate-800 mt-0.5">Pedidos Pendentes</h2>
                <p className="text-xs text-slate-500 mt-1">Aguardando conferência</p>
              </div>
              <div className="bg-amber-100 text-amber-700 p-3 rounded-xl font-bold text-xl flex items-center gap-2">
                <Clock size={22} /> {pendentes.length}
              </div>
            </button>

            <button
              onClick={() => setAbaPasta("Aprovado")}
              className={`p-5 rounded-xl border text-left transition flex items-center justify-between ${
                abaPasta === "Aprovado"
                  ? "bg-green-50 border-green-500 ring-2 ring-green-200 shadow-sm"
                  : "bg-white border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div>
                <span className="text-xs font-bold uppercase text-green-700">Pasta de Conferidos</span>
                <h2 className="text-lg font-bold text-slate-800 mt-0.5">Pedidos Aprovados</h2>
                <p className="text-xs text-slate-500 mt-1">Com guias anexadas</p>
              </div>
              <div className="bg-green-100 text-green-700 p-3 rounded-xl font-bold text-xl flex items-center gap-2">
                <FolderCheck size={24} /> {aprovados.length}
              </div>
            </button>

            <button
              onClick={() => setAbaPasta("Divergente")}
              className={`p-5 rounded-xl border text-left transition flex items-center justify-between ${
                abaPasta === "Divergente"
                  ? "bg-red-50 border-red-500 ring-2 ring-red-200 shadow-sm"
                  : "bg-white border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div>
                <span className="text-xs font-bold uppercase text-red-700">Pasta de Pendências</span>
                <h2 className="text-lg font-bold text-slate-800 mt-0.5">Pedidos Divergentes</h2>
                <p className="text-xs text-slate-500 mt-1">Com alertas e docs</p>
              </div>
              <div className="bg-red-100 text-red-700 p-3 rounded-xl font-bold text-xl flex items-center gap-2">
                <FolderX size={24} /> {divergentes.length}
              </div>
            </button>
          </div>

          {/* Barra de Filtros e Upload */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap gap-3 items-end justify-between">
              <div className="flex flex-wrap gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nº do Pedido
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 551001"
                    value={filtroPedido}
                    onChange={(e) => setFiltroPedido(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm w-36 font-mono"
                  />
                </div>
                                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Posto
                  </label>
                  <select
                    value={filtroPosto}
                    onChange={(e) => setFiltroPosto(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm w-32"
                  >
                    {postosUnicos.map((posto) => (
                      <option key={posto} value={posto}>
                        {posto === "TODOS" ? "TODOS" : `Posto ${posto}`}
                      </option>
                    ))}
                  </select>
                </div>


                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nome do Paciente
                  </label>
                  <input
                    type="text"
                    placeholder="Buscar paciente..."
                    value={filtroPaciente}
                    onChange={(e) => setFiltroPaciente(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm w-56"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Data Início
                  </label>
                  <input
                    type="date"
                    value={filtroDataInicio}
                    onChange={(e) => setFiltroDataInicio(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm w-38 text-slate-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Data Fim
                  </label>
                  <input
                    type="date"
                    value={filtroDataFim}
                    onChange={(e) => setFiltroDataFim(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm w-38 text-slate-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Convênio
                  </label>
                  <select
                    value={filtroConvenio}
                    onChange={(e) => setFiltroConvenio(e.target.value)}
                                        className="border border-slate-300 rounded-lg px-3 py-2 text-sm w-44"
                  >
                    {conveniosUnicos.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={() => {
                    const token = localStorage.getItem("token");
                    if (token) {
                      carregarPedidos(token, "", filtroConvenio);
                    }
                  }}
                  className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2"
                >
                  <Search size={16} /> Filtrar
                </button>

                {temFiltroAtivo && (
                  <button
                    onClick={limparFiltros}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-1"
                    title="Limpar todos os filtros"
                  >
                    <X size={16} /> Limpar
                  </button>
                )}
              </div>

              <label className="cursor-pointer bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2">
                <Upload size={16} /> Importar Exames Softlab (.xls)
                <input
                  type="file"
                  accept=".xls,.xlsx,.txt"
                  onChange={handleUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {mensagemUpload && (
            <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-sm rounded-lg">
              {mensagemUpload}
            </div>
          )}

          {/* Tabela de Pedidos */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs uppercase text-slate-600">
                  <th className="p-4">Pedido</th>
                  <th className="p-4">Data</th>
                  <th className="p-4">Paciente</th>
                  <th className="p-4">Convênio</th>
                  <th className="p-4">Documentos Salvos</th>
                  <th className="p-4">Conferente</th>
                  <th className="p-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {carregando ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      Carregando...
                    </td>
                  </tr>
                ) : listaExibida.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      Nenhum pedido encontrado com esses filtros.
                    </td>
                  </tr>
                ) : (
                  listaExibida.map((p) => (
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
                                {doc.nome_original.slice(0, 18)}{" "}
                                <ExternalLink size={10} />
                              </a>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Nenhum anexo
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-xs text-slate-600">
                        {p.auditado_por || "-"}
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