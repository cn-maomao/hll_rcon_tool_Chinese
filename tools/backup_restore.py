#!/usr/bin/env python
from __future__ import annotations

import argparse
import json
import os
import platform
import shutil
import subprocess
import sys
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable, Optional, Sequence

ROOT_DIR = Path(__file__).resolve().parents[1]
DEFAULT_BACKUP_DIR = ROOT_DIR / "backups"


class BackupRestoreError(RuntimeError):
    pass


def _required_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise BackupRestoreError(f"Missing required environment variable: {name}")
    return value


def _resolve_path(path_value: Optional[str], default: Path) -> Path:
    if not path_value:
        return default
    path = Path(path_value)
    if not path.is_absolute():
        path = ROOT_DIR / path
    return path


def _ensure_zip_path(path: Path) -> Path:
    if path.suffix.lower() != ".zip":
        return path.with_suffix(".zip")
    return path


def _run_command(
    command: Sequence[str],
    *,
    stdout_path: Optional[Path] = None,
    stdin_path: Optional[Path] = None,
    cwd: Optional[Path] = None,
    extra_env: Optional[dict[str, str]] = None,
) -> None:
    env = os.environ.copy()
    if extra_env:
        env.update(extra_env)

    stdout_handle = open(stdout_path, "w", encoding="utf-8") if stdout_path else None
    stdin_handle = open(stdin_path, "r", encoding="utf-8") if stdin_path else None
    try:
        completed = subprocess.run(
            list(command),
            cwd=str(cwd) if cwd else None,
            env=env,
            stdin=stdin_handle,
            stdout=stdout_handle or subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            check=False,
        )
    finally:
        if stdout_handle:
            stdout_handle.close()
        if stdin_handle:
            stdin_handle.close()

    if completed.returncode != 0:
        stderr = (completed.stderr or "").strip()
        stdout = ""
        if not stdout_handle and isinstance(completed.stdout, str):
            stdout = completed.stdout.strip()
        details = stderr or stdout or "Unknown command failure"
        raise BackupRestoreError(
            f"Command failed ({completed.returncode}): {' '.join(command)}\n{details}"
        )


def _resolve_python_executable() -> str:
    configured = os.getenv("PYTHON_EXE", "").strip()
    if configured:
        return configured
    return sys.executable


def _detect_server_numbers() -> list[int]:
    server_numbers = {int(os.getenv("SERVER_NUMBER", "1"))}
    for index in range(2, 11):
        host = os.getenv(f"HLL_HOST_{index}", "").strip()
        port = os.getenv(f"HLL_PORT_{index}", "").strip()
        password = os.getenv(f"HLL_PASSWORD_{index}", "").strip()
        if host and port and password:
            server_numbers.add(int(os.getenv(f"SERVER_NUMBER_{index}", str(index))))
    return sorted(server_numbers)


def _resolve_docker_compose_base(
    compose_file: Optional[Path], env_file: Optional[Path]
) -> Optional[list[str]]:
    if not compose_file:
        return None

    candidates = (["docker", "compose"], ["docker-compose"])
    for base in candidates:
        try:
            probe = subprocess.run(
                base + ["version"],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                check=False,
                text=True,
            )
        except FileNotFoundError:
            continue
        if probe.returncode != 0:
            continue
        command = list(base)
        if env_file:
            command.extend(["--env-file", str(env_file)])
        command.extend(["-f", str(compose_file)])
        return command

    raise BackupRestoreError(
        "Docker Compose was requested for backup/restore, but no docker compose command was found."
    )


def _archive_logs(logs_dir: Path, destination: Path) -> bool:
    if not logs_dir.exists():
        return False

    destination.parent.mkdir(parents=True, exist_ok=True)
    archive_base = destination.with_suffix("")
    shutil.make_archive(str(archive_base), "zip", root_dir=str(logs_dir))
    return destination.exists()


def _export_user_settings(server_numbers: Iterable[int], destination_dir: Path) -> None:
    destination_dir.mkdir(parents=True, exist_ok=True)
    python_exe = _resolve_python_executable()
    manage_py = ROOT_DIR / "manage.py"

    for server_number in server_numbers:
        output_file = destination_dir / f"server_{server_number}.json"
        _run_command(
            [python_exe, str(manage_py), "get_user_settings", str(server_number), str(output_file)],
            cwd=ROOT_DIR,
        )


def _restore_user_settings(source_dir: Path) -> None:
    if not source_dir.exists():
        return

    python_exe = _resolve_python_executable()
    manage_py = ROOT_DIR / "manage.py"

    for settings_file in sorted(source_dir.glob("server_*.json")):
        server_number = settings_file.stem.split("_")[-1]
        _run_command(
            [python_exe, str(manage_py), "set_user_settings", server_number, str(settings_file)],
            cwd=ROOT_DIR,
        )
        _run_command(
            [
                python_exe,
                str(manage_py),
                "set_user_settings",
                server_number,
                str(settings_file),
                "--dry-run",
                "False",
            ],
            cwd=ROOT_DIR,
        )


def _export_database(sql_path: Path, compose_file: Optional[Path], env_file: Optional[Path]) -> None:
    db_user = _required_env("HLL_DB_USER")
    db_password = _required_env("HLL_DB_PASSWORD")
    db_name = _required_env("HLL_DB_NAME")
    compose_base = _resolve_docker_compose_base(compose_file, env_file)

    sql_path.parent.mkdir(parents=True, exist_ok=True)
    if compose_base:
        command = compose_base + [
            "exec",
            "-T",
            "-e",
            f"PGPASSWORD={db_password}",
            "postgres",
            "pg_dump",
            "-U",
            db_user,
            "-d",
            db_name,
            "--clean",
            "--if-exists",
            "--no-owner",
            "--no-privileges",
        ]
        _run_command(command, stdout_path=sql_path, cwd=ROOT_DIR)
        return

    pg_dump = shutil.which("pg_dump") or shutil.which("pg_dump.exe")
    if not pg_dump:
        raise BackupRestoreError(
            "pg_dump was not found. Install PostgreSQL client tools or use docker mode backup."
        )

    command = [
        pg_dump,
        "-h",
        _required_env("HLL_DB_HOST"),
        "-p",
        _required_env("HLL_DB_HOST_PORT"),
        "-U",
        db_user,
        "-d",
        db_name,
        "--clean",
        "--if-exists",
        "--no-owner",
        "--no-privileges",
    ]
    _run_command(
        command,
        stdout_path=sql_path,
        extra_env={"PGPASSWORD": db_password},
    )


def _restore_database(sql_path: Path, compose_file: Optional[Path], env_file: Optional[Path]) -> None:
    db_user = _required_env("HLL_DB_USER")
    db_password = _required_env("HLL_DB_PASSWORD")
    db_name = _required_env("HLL_DB_NAME")
    compose_base = _resolve_docker_compose_base(compose_file, env_file)

    if compose_base:
        command = compose_base + [
            "exec",
            "-T",
            "-e",
            f"PGPASSWORD={db_password}",
            "postgres",
            "psql",
            "-v",
            "ON_ERROR_STOP=1",
            "-U",
            db_user,
            "-d",
            db_name,
        ]
        _run_command(command, stdin_path=sql_path, cwd=ROOT_DIR)
        return

    psql = shutil.which("psql") or shutil.which("psql.exe")
    if not psql:
        raise BackupRestoreError(
            "psql was not found. Install PostgreSQL client tools or use docker mode restore."
        )

    command = [
        psql,
        "-h",
        _required_env("HLL_DB_HOST"),
        "-p",
        _required_env("HLL_DB_HOST_PORT"),
        "-U",
        db_user,
        "-d",
        db_name,
        "-v",
        "ON_ERROR_STOP=1",
    ]
    _run_command(
        command,
        stdin_path=sql_path,
        extra_env={"PGPASSWORD": db_password},
    )


def _write_manifest(stage_dir: Path, server_numbers: Sequence[int]) -> None:
    manifest = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "platform": platform.platform(),
        "server_numbers": list(server_numbers),
        "database": {
            "host": os.getenv("HLL_DB_HOST", ""),
            "port": os.getenv("HLL_DB_HOST_PORT", ""),
            "name": os.getenv("HLL_DB_NAME", ""),
            "user": os.getenv("HLL_DB_USER", ""),
        },
    }
    (stage_dir / "manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )


def create_backup(output: Optional[str], compose_file: Optional[str], env_file: Optional[str]) -> Path:
    DEFAULT_BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    output_path = _ensure_zip_path(
        _resolve_path(output, DEFAULT_BACKUP_DIR / f"crcon_backup_{timestamp}.zip")
    )
    compose_path = _resolve_path(compose_file, ROOT_DIR / "docker-templates" / "one-server-unified.yaml") if compose_file else None
    env_path = _resolve_path(env_file, ROOT_DIR / ".env")
    logs_dir = _resolve_path(os.getenv("LOGGING_PATH", "./logs"), ROOT_DIR / "logs")
    server_numbers = _detect_server_numbers()

    with tempfile.TemporaryDirectory(prefix="crcon-backup-", dir=str(ROOT_DIR)) as temp_dir_name:
        temp_dir = Path(temp_dir_name)
        stage_dir = temp_dir / "bundle"
        stage_dir.mkdir(parents=True, exist_ok=True)

        env_bundle_dir = stage_dir / "env"
        env_bundle_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(env_path, env_bundle_dir / ".env")

        _export_user_settings(server_numbers, stage_dir / "user_settings")
        _export_database(stage_dir / "database" / "database.sql", compose_path, env_path)
        _archive_logs(logs_dir, stage_dir / "logs.zip")
        _write_manifest(stage_dir, server_numbers)

        output_path.parent.mkdir(parents=True, exist_ok=True)
        archive_base = output_path.with_suffix("")
        shutil.make_archive(str(archive_base), "zip", root_dir=str(stage_dir))

    return output_path


def restore_backup(
    input_path: str,
    compose_file: Optional[str],
    env_file: Optional[str],
    *,
    restore_env: bool,
    restore_db: bool,
    restore_settings: bool,
    restore_logs: bool,
) -> Path:
    archive_path = _resolve_path(input_path, ROOT_DIR / input_path)
    if not archive_path.exists():
        raise BackupRestoreError(f"Backup archive not found: {archive_path}")

    compose_path = _resolve_path(compose_file, ROOT_DIR / "docker-templates" / "one-server-unified.yaml") if compose_file else None
    env_path = _resolve_path(env_file, ROOT_DIR / ".env")
    logs_dir = _resolve_path(os.getenv("LOGGING_PATH", "./logs"), ROOT_DIR / "logs")

    with tempfile.TemporaryDirectory(prefix="crcon-restore-", dir=str(ROOT_DIR)) as temp_dir_name:
        temp_dir = Path(temp_dir_name)
        with zipfile.ZipFile(archive_path, "r") as backup_zip:
            backup_zip.extractall(temp_dir)

        if restore_env:
            bundled_env = temp_dir / "env" / ".env"
            if bundled_env.exists():
                shutil.copy2(bundled_env, env_path)


        if restore_db:
            sql_path = temp_dir / "database" / "database.sql"
            if not sql_path.exists():
                raise BackupRestoreError("The selected backup does not contain a database dump.")
            _restore_database(sql_path, compose_path, env_path)

        if restore_settings:
            _restore_user_settings(temp_dir / "user_settings")

        if restore_logs:
            logs_archive = temp_dir / "logs.zip"
            if logs_archive.exists():
                logs_dir.mkdir(parents=True, exist_ok=True)
                with zipfile.ZipFile(logs_archive, "r") as logs_zip:
                    logs_zip.extractall(logs_dir)

    return archive_path


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Backup or restore CRCON environment, settings, database, and logs."
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    backup_parser = subparsers.add_parser("backup")
    backup_parser.add_argument("--output", default=None, help="Output zip file path.")
    backup_parser.add_argument(
        "--docker-compose-file",
        default=None,
        help="Docker compose file to use for postgres exec operations.",
    )
    backup_parser.add_argument("--env-file", default=str(ROOT_DIR / ".env"))

    restore_parser = subparsers.add_parser("restore")
    restore_parser.add_argument("--input", required=True, help="Backup zip file path.")
    restore_parser.add_argument(
        "--docker-compose-file",
        default=None,
        help="Docker compose file to use for postgres exec operations.",
    )
    restore_parser.add_argument("--env-file", default=str(ROOT_DIR / ".env"))
    restore_parser.add_argument("--no-env", action="store_true", help="Skip restoring .env")
    restore_parser.add_argument(
        "--no-db", action="store_true", help="Skip restoring PostgreSQL data"
    )
    restore_parser.add_argument(
        "--no-settings", action="store_true", help="Skip restoring exported user settings"
    )
    restore_parser.add_argument(
        "--no-logs", action="store_true", help="Skip restoring archived logs"
    )

    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()

    try:
        if args.command == "backup":
            output_path = create_backup(args.output, args.docker_compose_file, args.env_file)
            print(f"Backup created: {output_path}")
        else:
            archive_path = restore_backup(
                args.input,
                args.docker_compose_file,
                args.env_file,
                restore_env=not args.no_env,
                restore_db=not args.no_db,
                restore_settings=not args.no_settings,
                restore_logs=not args.no_logs,
            )
            print(f"Backup restored: {archive_path}")
        return 0
    except BackupRestoreError as exc:
        print(str(exc), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
