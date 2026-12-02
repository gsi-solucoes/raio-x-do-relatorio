"""F-127: pendências da F-126. Núcleo em Node; tela com Playwright. Dados só fictícios, gerados aqui (nomes "... TESTE")."""
import datetime as dt, hashlib, json, os, pathlib, subprocess, sys
from conftest import DADOS, RAIZ

F = "%d/%m/%Y %H:%M"


# ---------- (3) os testes não regravam tests/dados/ (observação da revisão F-126) ----------
def test_dados_de_teste_vao_para_pasta_temporaria():
    repo = RAIZ / "tests" / "dados"
    assert DADOS.resolve() != repo.resolve(), DADOS
    antes = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in repo.glob("*") if p.is_file()}
    subprocess.run([sys.executable, str(RAIZ / "tests" / "gerar_dados.py")], check=True)
    depois = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in repo.glob("*") if p.is_file()}
    assert antes == depois
    assert (DADOS / "vendas.csv").exists() and (DADOS / "vendas.xlsx").exists()
