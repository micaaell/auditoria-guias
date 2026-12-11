"use client";
import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
/*import { FileText, ExternalLink, Trash2 } from "lucide-react";*/
import {
  ArrowLeft,
  FileText,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Save,
  ExternalLink,
  Play,
} from "lucide-react";


interface Exame {
  id: number;
  sigla: string;
  descricao: string;
  status: string;
}

interface DocumentoSalvo {
  id: number;
  nome_original: string;
  url: string;
}

interface DetalhePedido {
  numero_pedido: string;
  data_atendimento: string;
  paciente_nome: string;
  convenio: string;
  status_auditoria: string;
  observacao_auditoria?: string;
  exames: Exame[];
  documentos: DocumentoSalvo[];
}

function ConteudoPedido() {
  
  const params = useParams();
  const router = useRouter();
  const [pedido, setPedido] = useState<DetalhePedido | null>(null);
  const [arquivosFila, setArquivosFila] = useState<File[]>([]);
  const [analisando, setAnalisando] = useState(false);
  const [resultadoIA, setResultadoIA] = useState<any>(null);
  const [statusFinal, setStatusFinal] = useState("Aprovado");
  const [observacao, setObservacao] = useState("");
  const [salvando, setSalvando] = useState(false);

  const carregarDetalhe = () => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/");
      return;
    }

    fetch(`http://localhost:8000/pedidos/${params.numero}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        setPedido(data);
        if (data.observacao_auditoria) setObservacao(data.observacao_auditoria);
        if (data.status_auditoria && data.status_auditoria !== "Pendente") {
          setStatusFinal(data.status_auditoria);
        }
      });
  };

  useEffect(() => {
    carregarDetalhe();
  }, [params.numero]);

  const handleAdicionarArquivos = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const novos = Array.from(e.target.files);
      setArquivosFila((prev) => [...prev, ...novos]);
    }
    e.target.value = "";
  };

  const handleRemoverArquivo = (indexRemover: number) => {
    setArquivosFila((prev) => prev.filter((_, idx) => idx !== indexRemover));
  };
  const handleExcluirDocumento = async (docId: number, nomeOriginal: string) => {
    if (!confirm(`Deseja realmente excluir o documento "${nomeOriginal}"?`)) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const res = await fetch(`http://localhost:8000/documentos/${docId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok && pedido) {
        setPedido({
          ...pedido,
          documentos: pedido.documentos.filter((d) => d.id !== docId),
        });
      } else {
        alert("Não foi possível excluir o documento.");
      }
    } catch {
      alert("Erro de conexão ao tentar excluir o documento.");
    }
  };


  const handleVerificarGuias = async () => {
    if (!pedido || arquivosFila.length === 0) return;

    const token = localStorage.getItem("token");
    const formData = new FormData();
    arquivosFila.forEach((file) => {
      formData.append("arquivos", file);
    });

    setAnalisando(true);
    setResultadoIA(null);

    try {
      const res = await fetch(
        `http://localhost:8000/pedidos/${pedido.numero_pedido}/analisar-ia`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        }
      );

      if (!res.ok) throw new Error("Falha na verificação.");

      const data = await res.json();
      setResultadoIA(data);
      setStatusFinal(data.status_sugerido || "Aprovado");
      setObservacao(data.resumo_auditoria || "");
      setArquivosFila([]);
      carregarDetalhe();
    } catch {
      alert("Erro ao analisar as guias com a IA. Tente novamente.");
    } finally {
      setAnalisando(false);
    }
  };

  const handleSalvarAuditoria = async () => {
    if (!pedido) return;
    const token = localStorage.getItem("token");
    setSalvando(true);

    try {
      const res = await fetch(
        `http://localhost:8000/pedidos/${pedido.numero_pedido}/finalizar`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status_auditoria: statusFinal,
            observacao_auditoria: observacao,
          }),
        }
      );
      if (res.ok) router.push("/dashboard");
    } finally {
      setSalvando(false);
    }
  };

  if (!pedido) {
    return (
      <div className="p-8 text-center text-slate-500">
        Carregando pedido...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <button
        onClick={() => router.push("/dashboard")}
        className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 font-medium"
      >
        <ArrowLeft size={16} /> Voltar para as Pastas do Dashboard
      </button>

      {/* Cabeçalho do Paciente */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-wrap justify-between items-center gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
            Pedido #{pedido.numero_pedido}
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            {pedido.paciente_nome}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Data: <strong>{pedido.data_atendimento}</strong> • Convênio:{" "}
            <strong>{pedido.convenio}</strong>
          </p>
        </div>
        <div className="bg-slate-100 text-slate-800 px-4 py-2 rounded-lg text-sm font-semibold">
          Status: {pedido.status_auditoria}
        </div>
      </div>

      {/* Grade Lado a Lado */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Esquerda: Exames do Softlab + Documentos Já Registrados */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="text-lg font-bold flex items-center gap-2 mb-4">
              <FileText size={20} className="text-blue-600" /> Exames Lançados no
              Softlab ({pedido.exames.length})
            </h2>
            <ul className="divide-y divide-slate-100">
              {pedido.exames.map((ex) => {
                const analiseItem = resultadoIA?.exames_analisados?.find(
                  (a: any) => a.sigla === ex.sigla
                );
                return (
                  <li
                    key={ex.id}
                    className="py-3 flex justify-between items-center"
                  >
                    <div>
                      <span className="font-mono text-xs bg-slate-100 px-2 py-1 rounded font-bold text-slate-700 mr-2">
                        {ex.sigla}
                      </span>
                      <span className="text-sm font-medium text-slate-800">
                        {ex.descricao}
                      </span>
                    </div>
                    {analiseItem ? (
                      <span
                        className={`text-xs font-bold px-2 py-1 rounded ${
                          analiseItem.status === "Ok"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {analiseItem.status}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">{ex.status}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Documentos já salvos no sistema para este pedido */}
          {pedido.documentos && pedido.documentos.length > 0 && (
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-sm font-bold uppercase text-slate-600 mb-3">
                Documentos Registrados no Sistema ({pedido.documentos.length})
              </h3>
              <div className="space-y-2">
                {pedido.documentos.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between p-2.5 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-lg text-sm transition"
                  >
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-blue-700 font-medium flex-1 truncate"
                    >
                      <FileText size={16} className="shrink-0" />
                      <span className="truncate">{doc.nome_original}</span>
                      <ExternalLink size={14} className="shrink-0" />
                    </a>

                    <button
                      type="button"
                      onClick={() => handleExcluirDocumento(doc.id, doc.nome_original)}
                      title="Excluir documento"
                      className="ml-3 p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Direita: Fila de Múltiplos Arquivos + Botão Verificar */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2 mb-1">
              <Sparkles size={20} className="text-purple-600" /> Anexar e
              Verificar Guias
            </h2>
            <p className="text-sm text-slate-500">
              Adicione quantos documentos quiser (requisição, guia TISS,
              autorização) e clique em Verificar.
            </p>
          </div>

          <label className="cursor-pointer border-2 border-dashed border-blue-300 hover:border-blue-500 rounded-xl p-4 flex items-center justify-center gap-2 bg-blue-50/50 text-blue-700 font-semibold text-sm transition">
            <Plus size={18} /> Adicionar Guias ou Documentos (PDF / Imagem)
            <input
              type="file"
              multiple
              accept="image/*,.pdf"
              onChange={handleAdicionarArquivos}
              disabled={analisando}
              className="hidden"
            />
          </label>

          {arquivosFila.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <p className="text-xs font-bold uppercase text-slate-500">
                Arquivos prontos para análise ({arquivosFila.length}):
              </p>
              {arquivosFila.map((file, idx) => (
                <div
                  key={idx}
                                    className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-slate-200 text-sm"
                >
                  <span className="truncate max-w-xs font-medium text-slate-700">
                    {file.name}
                  </span>
                  <button
                    onClick={() => handleRemoverArquivo(idx)}
                    disabled={analisando}
                    className="text-red-500 hover:text-red-700 p-1"
                    title="Remover arquivo"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}

              <button
                onClick={handleVerificarGuias}
                disabled={analisando}
                className="w-full mt-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Play size={16} />
                {analisando
                  ? `Verificando ${arquivosFila.length} documento(s) com IA...`
                  : `Verificar ${arquivosFila.length} Documento(s) Agora`}
              </button>
            </div>
          )}

          {resultadoIA && (
            <div
              className={`p-4 rounded-xl border text-sm space-y-2 ${
                resultadoIA.status_sugerido === "Aprovado"
                  ? "bg-green-50 border-green-200 text-green-900"
                  : "bg-red-50 border-red-200 text-red-900"
              }`}
            >
              <div className="font-bold flex items-center gap-2">
                {resultadoIA.status_sugerido === "Aprovado" ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <AlertTriangle size={18} />
                )}
                Parecer da IA: {resultadoIA.status_sugerido}
              </div>
              <p>{resultadoIA.resumo_auditoria}</p>
              <div className="text-xs pt-2 border-t border-black/10 flex flex-wrap gap-4">
                <span>
                  Paciente:{" "}
                  <strong>
                    {resultadoIA.paciente_confere ? "OK" : "Divergente"}
                  </strong>
                </span>
                <span>
                  CRM/Assinatura:{" "}
                  <strong>
                    {resultadoIA.assinatura_crm_ok ? "OK" : "Verificar"}
                  </strong>
                </span>
                <span>
                  Data:{" "}
                  <strong>
                    {resultadoIA.data_valida ? "Válida" : "Vencida"}
                  </strong>
                </span>
              </div>
              {resultadoIA.exames_faltantes_no_sistema?.length > 0 && (
                <div className="text-xs font-semibold text-red-700 pt-1">
                  Faltou lançar no sistema:{" "}
                  {resultadoIA.exames_faltantes_no_sistema.join(", ")}
                </div>
              )}
            </div>
          )}

          {/* Bloco de Decisão Final */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <label className="block text-xs font-bold uppercase text-slate-600">
              Decisão da Conferente
            </label>
            <select
              value={statusFinal}
              onChange={(e) => setStatusFinal(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium"
            >
              <option value="Aprovado">
                ✅ Aprovado (Mover para Pasta Aprovados)
              </option>
              <option value="Divergente">
                ⚠️ Divergente (Mover para Pasta Divergentes)
              </option>
              <option value="Pendente">
                ⏳ Manter Pendente
              </option>
            </select>

            <textarea
              rows={2}
              placeholder="Observações da conferência (opcional)..."
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
            />

            <button
              onClick={handleSalvarAuditoria}
              disabled={salvando}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 rounded-lg text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Save size={16} />{" "}
              {salvando ? "Salvando..." : "Salvar e Arquivar na Pasta"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PedidoDetalhePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-6">
      <Suspense
        fallback={
          <div className="p-8 text-center text-slate-500">Carregando...</div>
        }
      >
        <ConteudoPedido />
      </Suspense>
    </div>
  );
}
