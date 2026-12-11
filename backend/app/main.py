import os
import uuid
from typing import List, Optional
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from pydantic import BaseModel
from . import models, database, auth, softlab_parser, comparador_ia

models.Base.metadata.create_all(bind=database.engine)

os.makedirs("uploads_guias", exist_ok=True)

app = FastAPI(title="API Auditoria de Guias - Laboratório Paulo Gurgel")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/arquivos", StaticFiles(directory="uploads_guias"), name="arquivos")


class FinalizarAuditoriaSchema(BaseModel):
    status_auditoria: str
    observacao_auditoria: str


class NovoUsuarioSchema(BaseModel):
    nome: str
    username: str
    senha: str
    perfil: str


@app.on_event("startup")
def criar_admin_inicial():
    db = database.SessionLocal()
    if not db.query(models.Usuario).filter(models.Usuario.username == "admin").first():
        admin = models.Usuario(
            nome="Administrador TI",
            username="admin",
            senha_hash=auth.gerar_hash_senha("admin123"),
            perfil="admin",
        )
        db.add(admin)
        db.commit()
    db.close()


@app.post("/login")
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(database.get_db),
):
    user = db.query(models.Usuario).filter(models.Usuario.username == form_data.username).first()
    if not user or not auth.verificar_senha(form_data.password, user.senha_hash):
        raise HTTPException(status_code=400, detail="Usuário ou senha incorretos")
    token = auth.criar_token_acesso(
        data={"sub": user.username, "perfil": user.perfil, "nome": user.nome}
    )
    return {"access_token": token, "token_type": "bearer", "nome": user.nome, "perfil": user.perfil}


@app.get("/usuarios/me")
def ver_meu_perfil(atual: models.Usuario = Depends(auth.obter_usuario_atual)):
    return {
        "id": atual.id,
        "nome": atual.nome,
        "username": atual.username,
        "perfil": atual.perfil,
    }


@app.get("/usuarios")
def listar_usuarios(
    db: Session = Depends(database.get_db),
    atual: models.Usuario = Depends(auth.obter_usuario_atual),
):
    if atual.perfil != "admin":
        raise HTTPException(status_code=403, detail="Acesso restrito a administradores.")
    usuarios = db.query(models.Usuario).all()
    return [
        {"id": u.id, "nome": u.nome, "username": u.username, "perfil": u.perfil}
        for u in usuarios
    ]


@app.post("/usuarios")
def criar_usuario(
    dados: NovoUsuarioSchema,
    db: Session = Depends(database.get_db),
    atual: models.Usuario = Depends(auth.obter_usuario_atual),
):
    if atual.perfil != "admin":
        raise HTTPException(status_code=403, detail="Apenas administradores podem cadastrar usuários.")

    if dados.perfil not in ["conferente", "admin"]:
        raise HTTPException(status_code=400, detail="Perfil inválido.")

    existe = db.query(models.Usuario).filter(models.Usuario.username == dados.username).first()
    if existe:
        raise HTTPException(status_code=400, detail="Este nome de usuário já está em uso.")

    novo = models.Usuario(
        nome=dados.nome,
        username=dados.username,
        senha_hash=auth.gerar_hash_senha(dados.senha),
        perfil=dados.perfil,
    )
    db.add(novo)
    db.commit()
    return {"mensagem": f"Usuário {dados.nome} cadastrado com sucesso!"}


@app.post("/importar-softlab")
async def importar_relatorio(
    arquivo: UploadFile = File(...),
    db: Session = Depends(database.get_db),
    atual: models.Usuario = Depends(auth.obter_usuario_atual),
):
    conteudo = await arquivo.read()
    pedidos_extraidos = softlab_parser.extrair_pedidos_e_exames(conteudo)
    novos = 0
    for item in pedidos_extraidos:
        existe = db.query(models.Pedido).filter(models.Pedido.numero_pedido == item["numero_pedido"]).first()
        if not existe:
            novo_pedido = models.Pedido(
                numero_pedido=item["numero_pedido"],
                data_atendimento=item["data_atendimento"],
                paciente_nome=item["paciente_nome"],
                convenio=item["convenio"],
            )
            for ex in item["exames"]:
                novo_pedido.exames.append(
                    models.ExamePedido(
                        sigla_exame=ex["sigla_exame"],
                        descricao_exame=ex["descricao_exame"],
                    )
                )
            db.add(novo_pedido)
            novos += 1
    db.commit()
    return {"mensagem": f"{novos} novos pedidos de convênio importados."}


@app.get("/pedidos")
def listar_pedidos(
    data: Optional[str] = None,
    convenio: Optional[str] = None,
    db: Session = Depends(database.get_db),
    atual: models.Usuario = Depends(auth.obter_usuario_atual),
):
    query = db.query(models.Pedido)
    if data:
        query = query.filter(models.Pedido.data_atendimento == data)
    if convenio and convenio != "TODOS":
        query = query.filter(models.Pedido.convenio == convenio)
    pedidos = query.all()
    return [
        {
            "id": p.id,
            "numero_pedido": p.numero_pedido,
            "data_atendimento": p.data_atendimento,
            "paciente_nome": p.paciente_nome,
            "convenio": p.convenio,
            "status_auditoria": p.status_auditoria,
            "observacao_auditoria": p.observacao_auditoria,
            "qtd_exames": len(p.exames),
            "auditado_por": p.auditado_por,
            "documentos": [
                {
                    "id": d.id,
                    "nome_original": d.nome_original,
                    "url": f"http://localhost:8000/arquivos/{d.caminho_arquivo}",
                }
                for d in p.documentos
            ],
        }
        for p in pedidos
    ]


@app.get("/pedidos/{numero_pedido}")
def detalhe_pedido(
    numero_pedido: str,
    db: Session = Depends(database.get_db),
    atual: models.Usuario = Depends(auth.obter_usuario_atual),
):
    pedido = db.query(models.Pedido).filter(models.Pedido.numero_pedido == numero_pedido).first()
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    return {
        "numero_pedido": pedido.numero_pedido,
        "data_atendimento": pedido.data_atendimento,
        "paciente_nome": pedido.paciente_nome,
        "convenio": pedido.convenio,
        "status_auditoria": pedido.status_auditoria,
        "observacao_auditoria": pedido.observacao_auditoria,
        "auditado_por": pedido.auditado_por,
        "exames": [
            {"id": e.id, "sigla": e.sigla_exame, "descricao": e.descricao_exame, "status": e.status_item}
            for e in pedido.exames
        ],
        "documentos": [
            {
                "id": d.id,
                "nome_original": d.nome_original,
                "url": f"http://localhost:8000/arquivos/{d.caminho_arquivo}",
            }
            for d in pedido.documentos
        ],
    }


@app.post("/pedidos/{numero_pedido}/analisar-ia")
def analisar_pedido_com_ia(
    numero_pedido: str,
    arquivos: List[UploadFile] = File(...),
    db: Session = Depends(database.get_db),
    atual: models.Usuario = Depends(auth.obter_usuario_atual),
):
    pedido = db.query(models.Pedido).filter(models.Pedido.numero_pedido == numero_pedido).first()
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")

    lista_para_ia = []
    for arq in arquivos:
        conteudo = arq.file.read()
        extensao = os.path.splitext(arq.filename or "")[1] or ".pdf"
        nome_salvo = f"{numero_pedido}_{uuid.uuid4().hex[:8]}{extensao}"
        caminho_completo = os.path.join("uploads_guias", nome_salvo)

        with open(caminho_completo, "wb") as f:
            f.write(conteudo)

        novo_doc = models.DocumentoPedido(
            pedido_id=pedido.id,
            nome_original=arq.filename or "documento.pdf",
            caminho_arquivo=nome_salvo,
            tipo_mime=arq.content_type or "application/pdf",
        )
        db.add(novo_doc)

        lista_para_ia.append(
            {
                "bytes": conteudo,
                "mime_type": arq.content_type or "application/pdf",
            }
        )

    db.commit()

    pedido_dict = {
        "paciente_nome": pedido.paciente_nome,
        "convenio": pedido.convenio,
        "data_atendimento": pedido.data_atendimento,
        "exames": [{"sigla": e.sigla_exame, "descricao": e.descricao_exame} for e in pedido.exames],
    }

    resultado_ia = comparador_ia.analisar_requisicao_medica(
        lista_arquivos=lista_para_ia,
        pedido_info=pedido_dict,
    )
    return resultado_ia


@app.put("/pedidos/{numero_pedido}/finalizar")
def finalizar_auditoria(
    numero_pedido: str,
    dados: FinalizarAuditoriaSchema,
    db: Session = Depends(database.get_db),
    atual: models.Usuario = Depends(auth.obter_usuario_atual),
):
    pedido = db.query(models.Pedido).filter(models.Pedido.numero_pedido == numero_pedido).first()
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")

    pedido.status_auditoria = dados.status_auditoria
    pedido.observacao_auditoria = dados.observacao_auditoria
    pedido.auditado_por = atual.nome
    db.commit()
    return {"mensagem": "Auditoria salva com sucesso!"}

@app.delete("/documentos/{doc_id}")
def excluir_documento(
    doc_id: int,
    db: Session = Depends(database.get_db),
    usuario_atual: models.Usuario = Depends(auth.obter_usuario_atual),
):
    doc = db.query(models.DocumentoPedido).filter(models.DocumentoPedido.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Documento não encontrado.")

    # Remove o arquivo físico da pasta uploads_guias se ele existir
    caminho_arquivo = os.path.join("uploads_guias", doc.nome_original)
    if os.path.exists(caminho_arquivo):
        try:
            os.remove(caminho_arquivo)
        except Exception:
            pass

    db.delete(doc)
    db.commit()
    return {"mensagem": "Documento excluído com sucesso."}

