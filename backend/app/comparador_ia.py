import os
import io
import json
import time
from PIL import Image
from dotenv import load_dotenv
from google import genai
from google.genai import types
from google.genai.errors import ServerError, ClientError

load_dotenv()

CHAVE_API = os.getenv("GEMINI_API_KEY")

# Instancia o cliente uma única vez para reaproveitar conexões HTTP
client = genai.Client(
    api_key=CHAVE_API,
    http_options=types.HttpOptions(timeout=90000)
)

MODELOS_RAPIDOS = ["gemini-3.5-flash-lite", "gemini-3.5-flash"]

def otimizar_arquivo_para_ia(bytes_arquivo: bytes, mime_type: str):
    if not mime_type.startswith("image/"):
        return bytes_arquivo, mime_type

    try:
        img = Image.open(io.BytesIO(bytes_arquivo))
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")

        max_lado = 1280
        if max(img.size) > max_lado:
            img.thumbnail((max_lado, max_lado), Image.Resampling.LANCZOS)

        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=80, optimize=True)
        return buf.getvalue(), "image/jpeg"
    except Exception:
        return bytes_arquivo, mime_type

def analisar_requisicao_medica(lista_arquivos: list, pedido_info: dict):
    lista_exames_softlab = "\n".join(
        [f"- [{e['sigla']}] {e['descricao']}" for e in pedido_info["exames"]]
    )

    prompt = f"""
    Você é um auditor de faturamento laboratorial. Compare os {len(lista_arquivos)} documento(s) anexado(s) com os dados do Softlab:
    - Paciente: {pedido_info['paciente_nome']}
    - Convênio: {pedido_info['convenio']}
    - Data: {pedido_info['data_atendimento']}
    - Exames no sistema:
    {lista_exames_softlab}

    Verifique:
    1. Se o nome do paciente confere com "{pedido_info['paciente_nome']}".
    2. Se há assinatura/carimbo/CRM legíveis e se a data do pedido é válida para {pedido_info['data_atendimento']}.
    3. Se cada exame do sistema consta nos documentos e se algum exame solicitado deixou de ser lançado.

    Retorne APENAS JSON neste formato:
    {{
        "status_sugerido": "Aprovado" ou "Divergente",
        "paciente_confere": true,
        "assinatura_crm_ok": true,
        "data_valida": true,
        "resumo_auditoria": "Resumo curto e direto das conformidades ou divergências.",
        "exames_analisados": [
            {{"sigla": "SIGLA", "status": "Ok"}}
        ],
        "exames_faltantes_no_sistema": []
    }}
    """

    conteudos_envio = []
    for arq in lista_arquivos:
        dados_otimizados, mime_otimizado = otimizar_arquivo_para_ia(
            arq["bytes"], arq["mime_type"]
        )
        conteudos_envio.append(
            types.Part.from_bytes(data=dados_otimizados, mime_type=mime_otimizado)
        )
    conteudos_envio.append(prompt)

    ultimo_erro = None

    for modelo in MODELOS_RAPIDOS:
        for tentativa in range(2):
            try:
                response = client.models.generate_content(
                    model=modelo,
                    contents=conteudos_envio,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.1,
                        thinking_config=types.ThinkingConfig(thinking_budget=0),
                    ),
                )
                texto_limpo = response.text.strip()
                if texto_limpo.startswith("```json"):
                    texto_limpo = texto_limpo[7:-3].strip()
                elif texto_limpo.startswith("```"):
                    texto_limpo = texto_limpo[3:-3].strip()
                return json.loads(texto_limpo)
            except ServerError as e:
                ultimo_erro = e
                time.sleep(1)
            except ClientError as e:
                ultimo_erro = e
                break

    raise Exception(f"Falha na análise dos documentos. Detalhe: {ultimo_erro}")
