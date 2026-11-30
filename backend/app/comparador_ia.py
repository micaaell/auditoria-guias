import os
import json
import time
from dotenv import load_dotenv
from google import genai
from google.genai import types
from google.genai.errors import ServerError, ClientError

load_dotenv()

CHAVE_API = os.getenv("GEMINI_API_KEY")

def obter_modelos_flash_validos(client):
    modelos_encontrados = []
    try:
        for m in client.models.list():
            nome = m.name.replace("models/", "")
            if "gemini" in nome and "flash" in nome and "tts" not in nome and "audio" not in nome:
                modelos_encontrados.append(nome)
    except Exception:
        pass
    modelos_encontrados.sort(reverse=True)
    return modelos_encontrados if modelos_encontrados else ["gemini-3.8-flash", "gemini-2.5-flash"]

def analisar_requisicao_medica(lista_arquivos: list, pedido_info: dict):
    client = genai.Client(
        api_key=CHAVE_API,
        http_options=types.HttpOptions(timeout=60000)
    )

    lista_exames_softlab = "\n".join(
        [f"- [{e['sigla']}] {e['descricao']}" for e in pedido_info["exames"]]
    )

    prompt = f"""
    Você é um auditor especialista em faturamento médico e laboratorial.
    Foram anexados {len(lista_arquivos)} documento(s) referentes a este atendimento (ex: requisição médica, guia TISS, autorização do convênio, documento do paciente).
    Analise TODOS os documentos em conjunto e compare rigorosamente com os dados lançados no sistema do laboratório:

    DADOS DO SISTEMA (SOFTLAB):
    - Paciente: {pedido_info['paciente_nome']}
    - Convênio: {pedido_info['convenio']}
    - Data do Atendimento: {pedido_info['data_atendimento']}
    - Exames Lançados no Sistema:
    {lista_exames_softlab}

    TAREFA:
    1. Relacione os documentos enviados entre si e verifique se o nome do paciente bate com "{pedido_info['paciente_nome']}".
    2. Verifique se há assinatura/carimbo/CRM do médico legíveis e se a data do pedido está válida em relação a {pedido_info['data_atendimento']}.
    3. Compare todos os exames solicitados nos documentos com a lista lançada no sistema. Aponte se algum exame do sistema NÃO foi pedido, ou se algum exame pedido ficou faltando lançar.

    Responda EXCLUSIVAMENTE no seguinte formato JSON:
    {{
        "status_sugerido": "Aprovado" ou "Divergente",
        "paciente_confere": true,
        "assinatura_crm_ok": true,
        "data_valida": true,
        "resumo_auditoria": "Explicação curta e direta relacionando os documentos enviados e apontando o que está certo ou divergente.",
        "exames_analisados": [
            {{
                "sigla": "SIGLA DO EXAME NO SISTEMA",
                "status": "Ok"
            }}
        ],
        "exames_faltantes_no_sistema": []
    }}
    """

    # Monta o pacote com todos os PDFs/imagens enviados + o prompt
    conteudos_envio = []
    for arq in lista_arquivos:
        conteudos_envio.append(
            types.Part.from_bytes(data=arq["bytes"], mime_type=arq["mime_type"])
        )
    conteudos_envio.append(prompt)

    modelos_disponiveis = obter_modelos_flash_validos(client)
    ultimo_erro = None

    for modelo in modelos_disponiveis:
        for tentativa in range(2):
            try:
                response = client.models.generate_content(
                    model=modelo,
                    contents=conteudos_envio,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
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
                time.sleep(3)
            except ClientError as e:
                ultimo_erro = e
                break

    raise Exception(f"Falha na análise dos documentos. Detalhe: {ultimo_erro}")
