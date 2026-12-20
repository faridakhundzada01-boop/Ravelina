# Isolate SDK caches, diagnostics and queue threads in a disposable process.
import sys
from pathlib import Path

from gradio_client import Client, handle_file


def run(space, category):
    client = Client(space, verbose=False, analytics_enabled=False, download_files=Path.cwd(),
                    httpx_kwargs={"timeout": 10})
    person = {"background": handle_file("body.jpg"), "layers": [], "composite": None}
    garment = handle_file("item.jpg")
    result, _ = client.predict(person, garment, category, True, True, 30, 42, api_name="/tryon")
    client.close()
    path = Path(result).resolve()
    if path.is_relative_to(Path.cwd()) and path.stat().st_size <= 5242880:
        path.replace("result.jpg")


if __name__ == "__main__":
    try:
        run(*sys.argv[1:])
    except Exception as error:
        sys.exit(2 if any(s in str(error).lower() for s in ("credit", "quota", "402")) else 1)
