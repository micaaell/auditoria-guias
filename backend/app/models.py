from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base

class Usuario(Base):
    __tablename__ = "usuarios"
    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String, nullable=False)
    username = Column(String, unique=True, index=True, nullable=False)
    senha_hash = Column(String, nullable=False)
    perfil = Column(String, default="recepcionista") # admin ou recepcionista

class Pedido(Base):
    __tablename__ = "pedidos"
    id = Column(Integer, primary_key=True, index=True)
    numero_pedido = Column(String, unique=True, index=True, nullable=False)
    data_atendimento = Column(String, nullable=False)
    paciente_nome = Column(String, nullable=False)
    convenio = Column(String, nullable=False)
    status_auditoria = Column(String, default="Pendente")
    observacao_auditoria = Column(Text, nullable=True)
    auditado_por = Column(String, nullable=True)
    atualizado_em = Column(DateTime, default=datetime.utcnow)

    exames = relationship("ExamePedido", back_populates="pedido", cascade="all, delete-orphan")
    documentos = relationship("DocumentoPedido", back_populates="pedido", cascade="all, delete-orphan")


class ExamePedido(Base):
    __tablename__ = "exames_pedido"
    id = Column(Integer, primary_key=True, index=True)
    pedido_id = Column(Integer, ForeignKey("pedidos.id"))
    sigla_exame = Column(String, nullable=False)     # Ex: H, GLI, TSH
    descricao_exame = Column(String, nullable=False) # Ex: HEMOGRAMA, GLICOSE
    status_item = Column(String, default="Pendente") # Ok, Faltando na Guia, Não Solicitado

    pedido = relationship("Pedido", back_populates="exames")
class DocumentoPedido(Base):
    __tablename__ = "documentos_pedido"
    id = Column(Integer, primary_key=True, index=True)
    pedido_id = Column(Integer, ForeignKey("pedidos.id"))
    nome_original = Column(String, nullable=False)
    caminho_arquivo = Column(String, nullable=False)
    tipo_mime = Column(String, nullable=False)
    enviado_em = Column(DateTime, default=datetime.utcnow)

    pedido = relationship("Pedido", back_populates="documentos")