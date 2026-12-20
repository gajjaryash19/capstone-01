import sys
from pathlib import Path

# make `import config`, `import features` ... work when pytest runs from the repo root
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
