"""Generate a QR image for the deployed pitch URL.

Install the dependency once with: python -m pip install "qrcode[pil]"
"""
import argparse
from pathlib import Path
from urllib.parse import urlsplit


def main():
    parser = argparse.ArgumentParser(description="Create a QR code for an HTTPS demo URL")
    parser.add_argument("url", help="Public HTTPS demo URL")
    parser.add_argument("--output", type=Path, default=Path("ravelina-qr.png"))
    args = parser.parse_args()
    url = urlsplit(args.url)
    if url.scheme != "https" or not url.hostname or url.username or url.password:
        parser.error("Provide a public HTTPS URL without credentials")
    try:
        import qrcode
    except ImportError:
        parser.exit(2, 'Install the dependency with: python -m pip install "qrcode[pil]"\n')
    image = qrcode.make(args.url, box_size=12, border=4)
    image.save(args.output)
    print(f"Saved {args.output}")


if __name__ == "__main__":
    main()
