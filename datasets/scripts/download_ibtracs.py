"""
NOAA IBTrACS North Indian Ocean (NI) Dataset Downloader
SIH26070: Cyclone AI - Task 2

This module provides a reproducible downloader for the official NOAA NCEI
International Best Track Archive for Climate Stewardship (IBTrACS) dataset,
specifically for the North Indian Ocean basin (NI) including the Bay of Bengal
and the Arabian Sea.
"""

import os
import sys
import logging
from pathlib import Path
import requests

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("download_ibtracs")

# Official NOAA NCEI IBTrACS North Indian Ocean CSV endpoint
IBTRACS_NI_URL = (
    "https://www.ncei.noaa.gov/data/"
    "international-best-track-archive-for-climate-stewardship-ibtracs/"
    "v04r01/access/csv/ibtracs.NI.list.v04r01.csv"
)

DEFAULT_RAW_DIR = Path(__file__).resolve().parent.parent / "raw"
DEFAULT_TARGET_FILE = DEFAULT_RAW_DIR / "ibtracs.NI.list.v04r01.csv"


def download_ibtracs_ni(
    dest_path: Path = DEFAULT_TARGET_FILE,
    url: str = IBTRACS_NI_URL,
    force: bool = False,
    chunk_size: int = 1024 * 64,
) -> Path:
    """
    Downloads the NOAA IBTrACS North Indian Ocean CSV file.

    Parameters:
        dest_path: Destination file path.
        url: Source URL for the CSV file.
        force: If True, re-downloads even if the file already exists and is valid.
        chunk_size: Streaming chunk size in bytes.

    Returns:
        Path to the downloaded file.
    """
    dest_path = Path(dest_path)
    dest_path.parent.mkdir(parents=True, exist_ok=True)

    if dest_path.exists() and not force:
        file_size = dest_path.stat().st_size
        # NOAA IBTrACS NI file is ~26.6 MB (> 20 MB)
        if file_size > 10 * 1024 * 1024:
            logger.info("IBTrACS NI dataset already exists at %s (%0.2f MB). Skipping download.",
                        dest_path, file_size / (1024 * 1024))
            return dest_path
        else:
            logger.warning("Existing file at %s is small (%d bytes), re-downloading...",
                           dest_path, file_size)

    logger.info("Initiating download from: %s", url)
    headers = {"User-Agent": "CycloneAI-SIH26070-Research/1.0"}

    try:
        response = requests.get(url, headers=headers, stream=True, timeout=60)
        response.raise_for_status()

        total_size = int(response.headers.get("content-length", 0))
        total_mb = total_size / (1024 * 1024) if total_size else 0
        logger.info("Remote file size: %0.2f MB. Saving to: %s", total_mb, dest_path)

        downloaded = 0
        temp_dest = dest_path.with_suffix(".tmp")
        with open(temp_dest, "wb") as f:
            for chunk in response.iter_content(chunk_size=chunk_size):
                if chunk:
                    f.write(chunk)
                    downloaded += len(chunk)
                    if total_size and downloaded % (1024 * 1024 * 5) < chunk_size:
                        percent = (downloaded / total_size) * 100
                        logger.info("Download progress: %0.1f%% (%0.2f / %0.2f MB)",
                                    percent, downloaded / (1024 * 1024), total_mb)

        # Atomic rename once complete
        if temp_dest.exists():
            temp_dest.replace(dest_path)

        final_size = dest_path.stat().st_size
        logger.info("Download completed successfully: %s (%0.2f MB)",
                    dest_path, final_size / (1024 * 1024))
        return dest_path

    except requests.RequestException as e:
        logger.error("Network error during download: %s", e)
        raise RuntimeError(f"Failed to download NOAA IBTrACS dataset: {e}") from e


if __name__ == "__main__":
    force_download = "--force" in sys.argv
    try:
        saved_file = download_ibtracs_ni(force=force_download)
        print(f"Dataset ready at: {saved_file}")
    except Exception as err:
        print(f"Error: {err}", file=sys.stderr)
        sys.exit(1)

