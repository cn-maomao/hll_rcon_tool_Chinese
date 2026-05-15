import mimetypes
from pathlib import Path

from django.conf import settings
from django.http import FileResponse, Http404


def _optional_path(value: str | Path | None) -> Path | None:
    if not value:
        return None

    text = str(value).strip()
    if not text:
        return None

    return Path(text)


def _frontend_roots(public: bool = False) -> list[Path]:
    repo_root = Path(settings.BASE_DIR).parent
    roots: list[Path] = []

    static_root = _optional_path(getattr(settings, "STATIC_ROOT", ""))
    if static_root:
        roots.append(static_root / ("frontend_public" if public else "frontend"))

    if public:
        configured_root = _optional_path(getattr(settings, "FRONTEND_PUBLIC_DIR", ""))
        if configured_root:
            roots.append(configured_root)
        roots.extend(
            [
                repo_root / "rcongui_public" / "dist",
                repo_root / "rcongui_public",
            ]
        )
    else:
        configured_root = _optional_path(getattr(settings, "FRONTEND_DIR", ""))
        if configured_root:
            roots.append(configured_root)
        roots.append(repo_root / "rcongui" / "dist")

    unique_roots: list[Path] = []
    seen: set[str] = set()
    for root in roots:
        root_key = str(root)
        if root_key in seen:
            continue
        seen.add(root_key)
        unique_roots.append(root)

    return unique_roots


def _resolve_file(path: str, public: bool = False, default_file: str | None = None) -> Path:
    requested_path = (path or "").lstrip("/").replace("\\", "/")

    for root in _frontend_roots(public=public):
        try:
            root = root.resolve()
        except FileNotFoundError:
            continue

        candidate = (root / requested_path).resolve() if requested_path else root
        if root != candidate and root not in candidate.parents:
            continue

        if candidate.is_file():
            return candidate

        if default_file:
            fallback = (root / default_file).resolve()
            if (root == fallback or root in fallback.parents) and fallback.is_file():
                return fallback

    raise Http404(f"Frontend file not found: {path}")


def _serve_file(file_path: Path) -> FileResponse:
    content_type, encoding = mimetypes.guess_type(file_path.name)
    response = FileResponse(open(file_path, "rb"), content_type=content_type)
    if encoding:
        response["Content-Encoding"] = encoding
    return response


def serve_frontend(request):
    return _serve_file(_resolve_file("", public=False, default_file="index.html"))


def serve_frontend_static(request, path: str):
    return _serve_file(_resolve_file(path, public=False))


def serve_public_frontend(request):
    return _serve_file(_resolve_file("", public=True, default_file="index.html"))


def serve_public_frontend_static(request, path: str):
    return _serve_file(_resolve_file(path, public=True))
