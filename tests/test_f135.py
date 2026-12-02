"""F-135 (revisão F-102, B-3): o nome do cache do OCR no service worker acompanha os arquivos de vendor/ocr/."""
import hashlib, os, re

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def test_nome_do_cache_do_ocr_vem_do_sha256_dos_arquivos():
    sha = open(os.path.join(RAIZ, "vendor", "ocr", "SHA256.txt"), "rb").read()
    sw = open(os.path.join(RAIZ, "sw.js"), encoding="utf-8").read()
    assert re.findall(r"OCR = '([^']*)'", sw) == ["raiox-ocr-" + hashlib.sha256(sha).hexdigest()[:10]], "rode python3 build.py"


def test_sha256_txt_confere_com_os_arquivos_do_ocr():
    pasta = os.path.join(RAIZ, "vendor", "ocr")
    for linha in open(os.path.join(pasta, "SHA256.txt"), encoding="utf-8"):
        h, nome = linha.split()
        if nome.endswith(".tgz"):
            continue   # pacote do npm (conferido quando baixado)
        assert hashlib.sha256(open(os.path.join(pasta, nome), "rb").read()).hexdigest() == h, nome


def test_sw_apaga_cache_velho_do_ocr():
    sw = open(os.path.join(RAIZ, "sw.js"), encoding="utf-8").read()
    assert "k.startsWith('raiox-') && k !== V && k !== OCR" in sw
