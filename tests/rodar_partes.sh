#!/usr/bin/env bash
# Roda a suíte em N partes ao mesmo tempo (cada parte com o seu servidor, porta 8771+). Uso: tests/rodar_partes.sh [N]
# Saída: uma linha por parte e "PARTES: OK" ou "PARTES: FALHOU"; logs em /tmp/raiox_parte_<i>.log
cd "$(dirname "$0")/.." || exit 2
N=${1:-4}; PY=${PY:-/tmp/venv-testes-raio-x-do-relatorio/bin/python}
python3 tests/gerar_dados.py >/dev/null || exit 2
mapfile -t GRUPOS < <("$PY" - "$N" <<'PYEOF'
import subprocess, sys, collections
n = int(sys.argv[1])
out = subprocess.run([sys.executable, '-m', 'pytest', '--collect-only', '-q', '-p', 'no:cacheprovider', 'tests'], capture_output=True, text=True).stdout
cont = collections.Counter(l.split('::')[0] for l in out.splitlines() if '::' in l)
partes = [[0, []] for _ in range(n)]
for f, c in sorted(cont.items(), key=lambda x: -x[1]):
    p = min(partes, key=lambda x: x[0]); p[0] += c; p[1].append(f)
for p in partes: print(' '.join(p[1]))
PYEOF
)
pids=()
for i in "${!GRUPOS[@]}"; do
  [ -z "${GRUPOS[$i]}" ] && continue
  RAIOX_PORTA=$((8771 + i)) RAIOX_DADOS_PRONTOS=1 "$PY" -m pytest -q --tb=short -p no:cacheprovider ${GRUPOS[$i]} > /tmp/raiox_parte_$i.log 2>&1 &
  pids+=($!)
done
ok=1; for i in "${!pids[@]}"; do wait "${pids[$i]}" || ok=0; echo "parte $i: $(tail -1 /tmp/raiox_parte_$i.log)"; done
[ $ok = 1 ] && echo "PARTES: OK" || { echo "PARTES: FALHOU"; grep -h "^FAILED\|^ERROR" /tmp/raiox_parte_*.log | head -40; }
[ $ok = 1 ]
