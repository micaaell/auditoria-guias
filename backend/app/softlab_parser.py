import re
import io
import pandas as pd

def extrair_pedidos_e_exames(conteudo_bytes: bytes):
    pedidos_agrupados = {}
    ignorar_convenios = {"PARTICULAR", "PREÇO LABO"}

    # TENTATIVA 1: Se o arquivo já foi aberto e salvo como Excel (.xlsx)
    try:
        df_bruto = pd.read_excel(io.BytesIO(conteudo_bytes), header=None)
        linha_cab = df_bruto[df_bruto.apply(lambda r: r.astype(str).str.contains('Pedido').any(), axis=1)].index
        if len(linha_cab) > 0:
            df = pd.read_excel(io.BytesIO(conteudo_bytes), skiprows=linha_cab[0])
            df = df.dropna(how='all', axis=1)
            df.columns = [str(c).strip() for c in df.columns]
            
            # Garante que as colunas existem no Excel salvo
            cols = list(df.columns)
            if 'Pedido' in cols and 'Data' in cols:
                for _, row in df.iterrows():
                    num_pedido = str(row.get('Pedido', '')).strip()
                    if not re.match(r'^\d+-\d+$', num_pedido):
                        continue
                    
                    data_atend = str(row.get('Data', '')).strip()[:10]
                    paciente = str(row.get('Nome', '')).strip()
                    convenio = str(row.get('Convenio', '')).strip()
                    sigla = str(row.get('Exame', '')).strip()
                    # A descrição costuma ficar na coluna logo após 'Exame' (sem título no cabeçalho)
                    idx_exame = cols.index('Exame')
                    descricao = str(row.iloc[idx_exame + 1]).strip() if idx_exame + 1 < len(cols) else sigla

                    if convenio.upper() in ignorar_convenios:
                        continue

                    if num_pedido not in pedidos_agrupados:
                        pedidos_agrupados[num_pedido] = {
                            "numero_pedido": num_pedido,
                            "data_atendimento": data_atend,
                            "paciente_nome": paciente,
                            "convenio": convenio,
                            "exames": []
                        }
                    pedidos_agrupados[num_pedido]["exames"].append({
                        "sigla_exame": sigla,
                        "descricao_exame": descricao
                    })
                if pedidos_agrupados:
                    return list(pedidos_agrupados.values())
    except Exception:
        pass

    # TENTATIVA 2: Se o arquivo veio bruto direto do Softlab (.xls binário antigo/texto)
    texto = conteudo_bytes.decode("latin1", errors="ignore")
    texto_sem_nulos = texto.replace("\x00", "")
    texto_limpo = re.sub(r"[\x01-\x1f\x7f-\x9f]+", " | ", texto_sem_nulos)

    padrao = re.compile(
        r"(\d{2}/\d{2}/\d{4})\s*\|\s*(\d{5,8}-\d{2})\s*\|\s*(.*?)(?=\s*\|\s*\d{2}/\d{2}/\d{4}\s*\||$)"
    )

    for match in padrao.finditer(texto_limpo):
        data_atend = match.group(1).strip()
        num_pedido = match.group(2).strip()
        resto = match.group(3)

        partes = [p.strip() for p in re.split(r"\s*\|\s*|\s{3,}", resto) if p.strip()]
        partes_limpas = []
        for p in partes:
            p_limpo = re.sub(r'^[+#%!"$&\'()*,\-./0-9\s]+', '', p).strip()
            if p_limpo:
                partes_limpas.append(p_limpo)

        if len(partes_limpas) >= 4:
            paciente = partes_limpas[0]
            convenio = partes_limpas[1]
            sigla = partes_limpas[2]
            descricao = " ".join(partes_limpas[3:])

            if convenio.upper() in ignorar_convenios:
                continue

            if num_pedido not in pedidos_agrupados:
                pedidos_agrupados[num_pedido] = {
                    "numero_pedido": num_pedido,
                    "data_atendimento": data_atend,
                    "paciente_nome": paciente,
                    "convenio": convenio,
                    "exames": []
                }

            pedidos_agrupados[num_pedido]["exames"].append({
                "sigla_exame": sigla,
                "descricao_exame": descricao
            })

    return list(pedidos_agrupados.values())
