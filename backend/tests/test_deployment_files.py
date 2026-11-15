"""Guards for the Docker deployment files.

These are plain-text checks: the image build itself isn't run in CI, but the two
mistakes below were real and are cheap to keep out.
"""

from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]


def _lines(name: str) -> list[str]:
    return [
        line.strip()
        for line in (BACKEND / name).read_text().splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    ]


def test_dockerignore_keeps_secrets_and_local_databases_out_of_the_image():
    ignored = _lines(".dockerignore")
    for pattern in (".env", "*.db", "venv/", ".hypothesis/"):
        assert pattern in ignored, f"{pattern} would be copied into the image"
    # The committed example file is allowed through; real env files are not.
    assert "!.env.example" in ignored
    assert ".env.*" in ignored


def test_uvicorn_trusts_the_proxy_headers_behind_caddy():
    """Without this every client looks like Caddy's container, so the per-IP rate
    limits share one bucket and the audit log records the wrong address."""
    command = " ".join(_lines("Dockerfile"))
    assert "--proxy-headers" in command
    assert "--forwarded-allow-ips" in command
