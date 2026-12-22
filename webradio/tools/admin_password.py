import getpass
import json
import os
import secrets
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import accounts

CRED_FILE = Path(__file__).resolve().parent.parent / "admin_credentials.json"
MIN_LENGTH = 8


def write_password(password, path=CRED_FILE):
    salt = secrets.token_hex(16)
    cred = {"user": "admin", "salt": salt, "hash": accounts.hash_pw(password, salt), "default": False}
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(cred, indent=2), encoding="utf-8")
    os.replace(tmp, path)


def main():
    password = getpass.getpass(f"Nouveau mot de passe admin ({MIN_LENGTH} caractères au moins) : ")
    if len(password) < MIN_LENGTH:
        sys.exit("Trop court, rien n'a été modifié.")
    if getpass.getpass("Confirmation : ") != password:
        sys.exit("Les mots de passe diffèrent, rien n'a été modifié.")
    write_password(password)
    print("Mot de passe enregistré. Relancer le serveur : .\\services.ps1 restart -Only serveur")


if __name__ == "__main__":
    main()
