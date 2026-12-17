"""CRM accounts. Only salted password hashes are written to the private file."""
import hashlib
import os
import secrets
import tempfile
import sys
from getpass import getpass
from pathlib import Path

ACCOUNTS = {
    "dalikuziev": ("Diyorbek Aliqo'ziyev", "admin"),
    "uchkoprik": ("Uchko'prik", "viewer"),
    "yangiqorgon": ("Yangiqo'rg'on", "viewer"),
}
HASH_FILE = Path(__file__).resolve().parents[1] / ".crm-passwords"
ITERATIONS = 600_000


def digest(password: str, salt: bytes) -> bytes:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ITERATIONS)


def make_hash(password: str) -> str:
    salt = secrets.token_bytes(16)
    return salt.hex() + ":" + digest(password, salt).hex()


def load_hashes():
    if not HASH_FILE.is_file():
        return {}
    return dict(line.split("=", 1) for line in HASH_FILE.read_text().splitlines() if line)


def verify_password(username: str, password: str) -> bool:
    value = load_hashes().get(username, "") if username in ACCOUNTS else ""
    try:
        salt, expected = map(bytes.fromhex, value.split(":"))
    except ValueError:
        salt, expected = bytes(16), b""
    return secrets.compare_digest(digest(password, salt), expected)


def configure():
    hashes = {}
    used = set()
    for username in ACCOUNTS:
        password = getpass(f"{username} - yangi parol (kamida 16 belgi): ")
        if len(password.strip()) < 16 or password in used or password != getpass("Takrorlang: "):
            raise SystemExit("Parollar mos emas, qisqa yoki takrorlangan. Fayl o'zgarmadi.")
        used.add(password)
        hashes[username] = make_hash(password)
    with tempfile.NamedTemporaryFile(mode="w", dir=HASH_FILE.parent, prefix=".crm-passwords.", delete=False) as out:
        for username, value in hashes.items():
            print(f"{username}={value}", file=out)
    os.replace(out.name, HASH_FILE)
    print("Parol xeshlari saqlandi. API xizmatini qayta ishga tushiring.")


def bootstrap():
    """Provision once on deployment; never print credentials."""
    if HASH_FILE.exists():
        if set(load_hashes()) != set(ACCOUNTS):
            raise SystemExit("CRM account hash file requires configuration.")
        return
    credentials = HASH_FILE.with_name(".crm-passwords.initial")
    passwords = {name: secrets.token_urlsafe(24) for name in ACCOUNTS}
    fd = os.open(credentials, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w") as output:
        for name, password in passwords.items():
            print(f"{name}={password}", file=output)
    fd = os.open(HASH_FILE, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w") as output:
        for name, password in passwords.items():
            print(f"{name}={make_hash(password)}", file=output)


if __name__ == "__main__":
    if sys.argv[1:] == ["--bootstrap"]:
        bootstrap()
        raise SystemExit(0)
    if not sys.stdin.isatty():
        raise SystemExit("Parollarni interaktiv terminalda kiriting.")
    configure()
