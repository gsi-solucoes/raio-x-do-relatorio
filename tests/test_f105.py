"""F-105: importar a carga da sala de aula para o app (scripts/importar_carga.py), numa cópia do repo."""
import json, shutil, subprocess, sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


def copia(tmp_path, nome='rx'):
    d = tmp_path / nome
    (d / 'src').mkdir(parents=True); (d / 'scripts').mkdir()
    shutil.copy(RAIZ / 'scripts' / 'importar_carga.py', d / 'scripts')
    for f in ('memoria_carga.json', 'livro_de_conceitos.json'):
        shutil.copy(RAIZ / 'src' / f, d / 'src')
    return d


def roda(d, carga, tmp_path):
    p = tmp_path / 'nova.json'; p.write_text(json.dumps(carga), encoding='utf-8')
    r = subprocess.run([sys.executable, '-I', str(d / 'scripts' / 'importar_carga.py'), str(p)], capture_output=True, text=True)
    return r.returncode, json.loads((d / 'src' / 'memoria_carga.json').read_text(encoding='utf-8'))


def atual():
    return json.loads((RAIZ / 'src' / 'memoria_carga.json').read_text(encoding='utf-8'))


def test_versao_maior_entra_e_tira_nome_de_pessoa(tmp_path):
    d = copia(tmp_path); nova = atual(); nova['versao'] += 1
    nova['tipo']['rot:fulano'] = {'Outra': 1.0}; nova['tipo']['viz:total'] = {'Outra': 0.5}
    cod, ficou = roda(d, nova, tmp_path)
    assert cod == 0 and ficou['versao'] == nova['versao']
    assert 'rot:fulano' not in ficou['tipo'] and 'viz:total' in ficou['tipo']


def test_versao_igual_ou_menor_nao_troca(tmp_path):
    d = copia(tmp_path); antes = (d / 'src' / 'memoria_carga.json').read_text(encoding='utf-8')
    cod, _ = roda(d, atual(), tmp_path)
    assert cod == 3 and (d / 'src' / 'memoria_carga.json').read_text(encoding='utf-8') == antes


def test_carga_ruim_e_recusada_e_o_app_fica_com_a_anterior(tmp_path):
    for i, ruim in enumerate(({'versao': 999, 'aulas': 1.5, 'tipo': {}, 'data': {}},
                 {**atual(), 'versao': 999, 'tipo': {'regra:x': {'Outra': 'muito'}}})):
        d = copia(tmp_path, f'rx{i}'); antes = (d / 'src' / 'memoria_carga.json').read_text(encoding='utf-8')
        cod, _ = roda(d, ruim, tmp_path)
        assert cod == 2 and (d / 'src' / 'memoria_carga.json').read_text(encoding='utf-8') == antes
