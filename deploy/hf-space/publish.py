"""Publish the committed pitch branch into an authenticated Docker Space."""
import argparse
import shutil
import subprocess
import tempfile
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description="Create and upload a Hugging Face Docker Space")
    parser.add_argument("space", nargs="?", help="Hugging Face namespace/space-name")
    args = parser.parse_args()
    try:
        from huggingface_hub import HfApi, get_token, login
    except ImportError:
        parser.exit(2, 'Install huggingface_hub and run "hf auth login" first.\n')
    space = args.space or input("Hugging Face namespace/space-name: ").strip()
    if not get_token():
        login(add_to_git_credential=False)
    root = Path(__file__).resolve().parents[2]
    api = HfApi()
    api.create_repo(space, repo_type="space", space_sdk="docker", exist_ok=False)
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder)
        archive = target / "source.tar"
        subprocess.run(["git", "archive", "--format=tar", "--output", str(archive), "HEAD"],
                       cwd=root, check=True)
        subprocess.run(["tar", "-xf", str(archive), "-C", str(target)], check=True)
        archive.unlink()
        shutil.copyfile(target / "deploy/hf-space/Dockerfile", target / "Dockerfile")
        shutil.copyfile(target / "deploy/hf-space/README.md", target / "README.md")
        api.upload_folder(repo_id=space, repo_type="space", folder_path=str(target),
                          commit_message="Deploy Ravelina pitch")
    print(f"https://huggingface.co/spaces/{space}")


if __name__ == "__main__":
    main()
