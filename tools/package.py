#!/usr/bin/env python3
"""Builds the package that is uploaded to the Chrome Web Store.

    python3 tools/package.py with-thmanyah
    python3 tools/package.py without-thmanyah

The package is every file git tracks, less what is not part of the extension
(LEFT_OUT), with manifest.json at the top.

"with-thmanyah" adds the Thmanyah fonts, which are not in this repository:
their license forbids offering the font files for download, and forbids
making them available in any manner that lets others extract them as font
files, software products included; it allows them inside a compiled,
packaged or obfuscated product. Whether an extension package, which anyone
can unpack, is such a product is for Thmanyah to say (ask@thmanyah.com):
see "Fonts and licenses" in README.md before publishing one. Put the
official .otf files from https://font.thmanyah.com in fonts/thmanyah/ (git
ignores that folder). Each is checked against the SHA-256 below, stored as a
gzip archive of the untouched file, and named in the package's manifest,
which is how fonts.js knows the package has them. The manifest offers them
to X's pages under an address that changes with every session, so that a
page cannot ask for them by a fixed one.

The script refuses to run while one of those files is anywhere git keeps
files: a commit on any branch, a tag, a stash, what is staged, and what git
has kept of all these and not yet thrown away. It knows one by what the file
holds, whatever the file is called: as it is, or inside what Python can
unpack, which is a gzip, zlib, bzip2, xz or lzma stream and whatever follows
it, a zip or a tar found anywhere in the file, and base64 text; one inside
another, DEEPEST deep. What it cannot look into is refused, there and in the
package: an archive that is damaged, locked, larger than LARGEST or of a
kind Python has nothing to open with, and a file kept in Git LFS.

It also refuses any font file git keeps that is not listed below (KNOWN_FONTS,
ONCE_HELD), whatever it is called. That is how a Thmanyah font converted to
TTF, WOFF or WOFF2 is caught. One converted to something that does not begin
as a font file (EOT, SVG, brotli) is known only by a name with "thmanyah" in
it.

What it cannot see: a file changed in any byte, cut in parts, or packed in a
way that does not show; and anything that is not in this copy of the
repository. A shallow copy, which lacks part of the history, is refused for
that reason. The copy on GitHub is not looked at.

Both write the package unpacked to dist/<name>/ and zipped to
dist/<name>.zip, then read the zip back and check it. Needs Python 3.8 or
later and git; nothing to install.

A folder with uncommitted changes is refused, so that a package is always a
commit, and its files are then read from the commit itself, not from the
folder. --allow-dirty packages the folder as it is, for testing, and marks
the name with "-dirty".

The package is not written into a repository where git does not ignore it:
there it could be committed, fonts and all.
"""

import argparse
import base64
import bz2
import gzip
import hashlib
import io
import json
import lzma
import os
import re
import shutil
import subprocess
import sys
import tarfile
import zipfile
import zlib
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NAME = "minimal-midnight-for-x"

# Tracked files that are not part of the extension.
LEFT_OUT = (".gitignore", "docs/", "tools/")

# Where the official files are put, where the package keeps them, and how
# its manifest names them. fonts.js reads that last line.
THMANYAH_SOURCE = "fonts/thmanyah/{}.otf"
THMANYAH_PACKED = "fonts/thmanyah/{}.otf.gz"
THMANYAH_RESOURCES = THMANYAH_PACKED.format("*")

# The official files of version 1.003, by SHA-256. fonts.js names the same
# files, and the characters it leaves to other fonts were worked out from
# exactly these (tools/thmanyah-gaps.py). When Thmanyah publishes a new
# version, run that script, update fonts.js, then update these.
THMANYAH = {
    "thmanyahsans-Regular": "f45a420632384b42a37ec9b24298ddc6502faa52d55d973144779262ebc023dc",
    "thmanyahsans-Medium": "f2762ffbe17351193e3d630dd10f0c3a965e6c873998dfdeda2bd0dcad7985c6",
    "thmanyahsans-Bold": "72cc27021cc1a503e5c03b072df8b16d55c78983e5fd73a4cdf92b5a600af2f7",
    "thmanyahsans-Black": "e846f6087a4fcf7d2eeff4bd4d1d74cf9c37c2eb92c9a14ebbbbfcb851c26b43",
    "thmanyahseriftext-Regular": "db7294cfea2b2a537c028305dc142fb3b743da1c4738f0fac3a7dd31c0c47b5f",
    "thmanyahseriftext-Medium": "f1b25193017b2edf9a4b4e4b4c531336435f31a86028132a8a25f288f4465d77",
    "thmanyahseriftext-Bold": "001cc1586b6920139780b8ea05f3df399a4c11dc5a86d96102ff356c727a0a35",
    "thmanyahseriftext-Black": "dca14597277eade6ca471ca897070054aa64a55646299c466b22f6f0fb110e4a",
}

OFFICIAL = {expected: name for name, expected in THMANYAH.items()}

# A font file of Thmanyah's by its name, in any form, wherever it is kept.
# A file that was converted to another format is known only this way.
THMANYAH_FILE = re.compile(
    r"thmanyah.*\.(otf|otc|ttf|ttc|woff2?|eot|pfa|pfb|gz|tgz|bz2|xz|lzma|zst|br|zip|7z|rar|tar|b64|base64)$", re.IGNORECASE
)

# The font files that are in the repository and go into every package, by
# SHA-256. Any other font file found in a package is refused, whatever its
# name.
KNOWN_FONTS = {
    "fonts/ReadexPro-HEXP-wght.ttf": "268bba7e1e8f3b14d798b3fb0e40ebaa3fc39308c9ac0020e2faf6df181cc30e",
}

# Font files the repository held once and its history still does, by
# SHA-256: all under the SIL Open Font License. Any other font file git
# keeps is refused, whatever its name, for it could be a Thmanyah font in
# another format.
ONCE_HELD = {
    "494f6b61469d7a02a2d63f0fc4930bb007388d8cfe551de5eb98354e100889f3": "fonts/NotoKufiArabic-wght.ttf",
    "67b5a525a661b607971fbd3f96a81b89d3a768e74534fca84f18ac97e6fab72f": "fonts/NotoNaskhArabic-wght.ttf",
    "63111b5b2e074dd48cc67692e0a2726d86ee94c1c37fe8598257b7b4e87e869e": "fonts/NotoSansArabic-wdth-wght.ttf",
}

# How a font file begins: OpenType and TrueType, a collection of them, and
# either packed for the web.
SFNT_STARTS = (b"OTTO", b"\x00\x01\x00\x00", b"true", b"typ1")
COLLECTION_STARTS = (b"ttcf\x00\x01\x00\x00", b"ttcf\x00\x02\x00\x00")
WEB_STARTS = (b"wOFF", b"wOF2")


def font(data):
    """Whether a file is a font file. It is known by how it begins and by
    the list of its tables that follows, so that a text which only begins
    with the same letters is not taken for one."""
    if data[:4] in WEB_STARTS:
        return data[4:8] in SFNT_STARTS or data[4:8] == b"ttcf"
    if data[:8] in COLLECTION_STARTS:
        return True
    if data[:4] not in SFNT_STARTS:
        return False
    tables = int.from_bytes(data[4:6], "big")
    listed_at = range(12, 12 + 16 * tables, 16)
    return (
        tables > 0
        and len(data) >= 12 + 16 * tables
        and all(0x20 <= letter <= 0x7E for at in listed_at for letter in data[at : at + 4])
        and all(int.from_bytes(data[at + 8 : at + 12], "big") + int.from_bytes(data[at + 12 : at + 16], "big") <= len(data) for at in listed_at)
    )


class Refused(Exception):
    pass


# git is asked about the repository this script is in, whatever the shell
# it is run from has set, and without its replacements: with those it shows
# another file in the place of one it keeps.
GIT_ENV = {name: value for name, value in os.environ.items() if not name.startswith("GIT_")}
GIT_ENV["GIT_NO_REPLACE_OBJECTS"] = "1"


def ask_git(args, folder=ROOT, asked=None):
    try:
        return subprocess.run(["git", *args], cwd=folder, input=asked, capture_output=True, env=GIT_ENV)
    except FileNotFoundError:
        raise Refused("git was not found. This script reads the files and their history from it.") from None


def git(*args):
    done = ask_git(args)
    if done.returncode:
        raise Refused(f"git {' '.join(args)} failed: {done.stderr.decode(errors='replace').strip()}")
    # A name that is not UTF-8 text is kept as it is, and refused where a
    # package would carry it.
    return done.stdout.decode(errors="surrogateescape")


def shown(path):
    """A file's name as it can be printed."""
    return path.encode("utf-8", "backslashreplace").decode()


def whole_repository():
    """The history that is searched is that of the repository this folder is
    the top of, and all of it."""
    top = git("rev-parse", "--show-toplevel").strip()
    if not os.path.samefile(top, ROOT):
        raise Refused(
            f"{ROOT} is not a git repository of its own: it lies inside the one at {top}. "
            "This script packages a repository and searches its history, so it is run from the top of one."
        )
    if (ROOT / git("rev-parse", "--git-path", "shallow").strip()).exists():
        raise Refused(
            "This is a shallow copy of the repository: part of its history is not here, so it cannot be told "
            "whether a Thmanyah font file was ever committed. Fetch the rest first (git fetch --unshallow)."
        )


def listed(*args):
    return [path for path in git(*args, "-z").split("\0") if path]


def sha256(data):
    return hashlib.sha256(data).hexdigest()


class Closed(Exception):
    """A file that cannot be looked into."""


# How an archive begins that this script has nothing to open with.
CLOSED_STARTS = {
    b"7z\xbc\xaf\x27\x1c": "7z",
    b"Rar!\x1a\x07": "rar",
    b"\x28\xb5\x2f\xfd": "zstd",
    b"\x04\x22\x4d\x18": "lz4",
    b"LZIP": "lzip",
    b"\x1f\x9d": "compress",
    b"\x1f\xa0": "compress",
    b"MSCF": "cab",
    b"xar!": "xar",
}

# Archives are looked into this many deep: an archive in an archive in an
# archive.
DEEPEST = 3

# The most an archive may unpack to, in bytes. A larger one is not unpacked.
LARGEST = 256 * 1024 * 1024
TOO_LARGE = f"it unpacks to more than {LARGEST:,} bytes"

# A file that stands for one kept in Git LFS, which names that file's
# SHA-256.
LFS_POINTER = re.compile(rb"version https://git-lfs\.github\.com/spec/v\d+\n(?:[^\n]*\n)*?oid sha256:([0-9a-f]{64})\n")

# A long run of base64 in a text, as a data: address has it, and a text that
# is base64 from end to end.
BASE64_RUN = re.compile(rb"(?:[A-Za-z0-9+/]{4}){256,}(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?")
BASE64_WHOLE = re.compile(rb"(?:[A-Za-z0-9+/]{4}){256,}(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?\Z")


def begins_gzip(data):
    return data[:2] == b"\x1f\x8b"


def begins_bzip2(data):
    return data[:3] == b"BZh" and data[3:4] in (b"1", b"2", b"3", b"4", b"5", b"6", b"7", b"8", b"9") and data[4:10] in (b"1AY&SY", b"\x17rE8P\x90")


def begins_xz(data):
    return data[:6] == b"\xfd7zXZ\x00"


def streams(data, new, begins):
    """What a file of packed streams, one after another, unpacks to; and
    after the last of them, whatever else the file goes on with."""
    files = []
    while begins(data):
        one = new()
        files.append(one.decompress(data, LARGEST + 1))
        if len(files[-1]) > LARGEST:
            raise Closed(TOO_LARGE)
        if not one.eof:
            raise Closed("it ends before its end")
        data = one.unused_data
    if data.strip(b"\0"):
        files.append(data)
    return files


def stream(data, new):
    """The same for a kind of stream that has no mark of its own at its
    start: the file is taken for one only if it unpacks whole. None if not."""
    one = new()
    try:
        out = one.decompress(data, LARGEST + 1)
    except (zlib.error, lzma.LZMAError, OSError, EOFError):
        return None
    if len(out) > LARGEST:
        raise Closed(TOO_LARGE)
    if not one.eof:
        return None
    return [out] + ([one.unused_data] if one.unused_data.strip(b"\0") else [])


def opened(data):
    """The files in a file that is an archive, each with the kind of archive
    it was found in; none for a file that is no archive. A file is read
    every way it can be: a zip and a tar are found wherever in it they are."""
    files = []
    try:
        if begins_gzip(data):
            files += [("gzip", member) for member in streams(data, lambda: zlib.decompressobj(31), begins_gzip)]
        elif begins_bzip2(data):
            files += [("bzip2", member) for member in streams(data, bz2.BZ2Decompressor, begins_bzip2)]
        elif begins_xz(data):
            files += [("xz", member) for member in streams(data, lambda: lzma.LZMADecompressor(lzma.FORMAT_XZ), begins_xz)]
        elif len(data) > 2 and data[0] & 0x0F == 8 and data[0] >> 4 < 8 and not (data[0] << 8 | data[1]) % 31:
            files += [("zlib", member) for member in stream(data, zlib.decompressobj) or ()]
        elif len(data) > 13 and data[0] == 0x5D:
            files += [("lzma", member) for member in stream(data, lambda: lzma.LZMADecompressor(lzma.FORMAT_ALONE, memlimit=LARGEST)) or ()]

        # A tar has no mark that every kind of it bears. Each block of the
        # file that adds up as the head of a file in a tar is taken for one,
        # so that a tar is found whatever precedes it and whatever follows.
        in_tar = []
        if len(data) >= tarfile.BLOCKSIZE:
            with tarfile.open(fileobj=io.BytesIO(data), mode="r:", ignore_zeros=True) as archive:
                members = [member for member in archive.getmembers() if member.isfile()]
                if sum(member.size for member in members) > LARGEST:
                    raise Closed(TOO_LARGE)
                in_tar = [("tar", archive.extractfile(member).read()) for member in members]
        files += in_tar

        if zipfile.is_zipfile(io.BytesIO(data)):
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                members = [info for info in archive.infolist() if not info.is_dir()]
                if sum(info.file_size for info in members) > LARGEST:
                    raise Closed(TOO_LARGE)
                files += [("zip", archive.read(info)) for info in members]
                # What the file holds ahead of the zip is looked into as a
                # file of its own. In a tar that is the tar's other files,
                # which were found above.
                ahead = data[: min([info.header_offset for info in archive.infolist()] + [archive.start_dir])]
                if not in_tar and ahead.strip(b"\0"):
                    files.append(("zip", ahead))
    except (OSError, EOFError, ValueError, RuntimeError, NotImplementedError, MemoryError, zlib.error, lzma.LZMAError, zipfile.BadZipFile, tarfile.TarError) as error:
        raise Closed(f"it is damaged, or locked with a password ({type(error).__name__})") from None
    for start, kind in CLOSED_STARTS.items():
        if data.startswith(start):
            raise Closed(f"a {kind} archive, which this script has nothing to open with")
    if LFS_POINTER.match(data):
        raise Closed("it stands for a file kept in Git LFS, which is not here")
    # base64 is looked for in text only: a file with a zero byte in it is
    # none.
    if b"\0" not in data:
        files += [("base64", base64.b64decode(run.group())) for run in BASE64_RUN.finditer(data)]
        unbroken = data.translate(None, b" \t\r\n")
        if len(unbroken) < len(data) and BASE64_WHOLE.match(unbroken):
            files.append(("base64", base64.b64decode(unbroken)))
    return files


def held(data, how=()):
    """What a file holds: itself, what is in it if it is an archive, and what
    is in that. With each, how it was reached. An archive that cannot be
    looked into, or that lies deeper than DEEPEST, raises Closed: what is in
    it cannot be told."""
    yield data, how
    files = opened(data)
    if files and len(how) == DEEPEST:
        raise Closed(f"archives inside one another more than {DEEPEST} deep")
    for kind, member in files:
        yield from held(member, how + (kind,))


def official(data):
    """The name of the official Thmanyah file that this is, if it is one, or
    that it stands for in Git LFS."""
    kept_elsewhere = LFS_POINTER.match(data)
    return OFFICIAL.get(kept_elsewhere.group(1).decode() if kept_elsewhere else sha256(data))


def contents(named):
    """What git holds under each id, for (name, id) pairs: the name and the
    file. An id that is not a file's is passed over."""
    named = list(named)
    asked = "".join(f"{blob}\n" for _, blob in named).encode()
    answer = ask_git(["cat-file", "--batch"], asked=asked)
    if answer.returncode:
        raise Refused(f"git cat-file failed: {answer.stderr.decode().strip()}")
    out, at = answer.stdout, 0
    for name, blob in named:
        line_end = out.index(b"\n", at)
        head = out[at:line_end].split()
        if len(head) != 3 or head[0].decode() != blob:
            raise Refused(f"git cat-file did not answer for {blob}.")
        size = int(head[2])
        if head[1] == b"blob":
            yield name, out[line_end + 1 : line_end + 1 + size]
        at = line_end + 1 + size + 1


def committed():
    """Every file git keeps, by its id, with a name it has there: in a commit
    that a branch, a tag or a stash names or once named (git remembers where
    each has been), in what is staged for the next commit, and what none of
    those names any more but git has not yet thrown away."""
    names = {}
    for line in git("rev-list", "--all", "--reflog", "--objects").splitlines():
        blob, _, path = line.partition(" ")
        names.setdefault(blob, path)
    for line in listed("ls-files", "--stage"):
        blob, path = line.split()[1], line.partition("\t")[2]
        names.setdefault(blob, path)
    for line in git("cat-file", "--batch-all-objects", "--batch-check").splitlines():
        blob, kind = line.split()[:2]
        if kind == "blob":
            names.setdefault(blob, f"a file no commit names any more (git object {blob[:12]})")
    return names


def never_committed():
    """The font files must not be in the repository, now or in its history."""
    whole_repository()
    names = committed()
    # By name: every name a file has or had, in a commit that joins two
    # branches too.
    seen = set(listed("ls-files")) | set(names.values()) | set(listed("log", "--all", "--reflog", "-m", "--no-renames", "--format=", "--name-only"))
    found = {shown(path) for path in seen if THMANYAH_FILE.search(path)}
    # Under another name too: every file git keeps, by what it holds, also
    # inside an archive.
    ours = set(KNOWN_FONTS.values()) | set(ONCE_HELD)
    unknown, closed = [], []
    for path, data in contents((shown(path), blob) for blob, path in names.items()):
        try:
            for inside, how in held(data):
                if official(inside):
                    found.add(f"{path} ({'holds' if how else 'is'} the official {official(inside)}.otf)")
                elif font(inside) and sha256(inside) not in ours:
                    unknown.append(f"{path} ({'holds' if how else 'is'} a font file, SHA-256 {sha256(inside)})")
        except Closed as why:
            closed.append(f"{path}: {why}")
    found = sorted(found)
    if found:
        raise Refused(
            "Thmanyah font files are in this repository or its history, which their license forbids:\n  "
            + "\n  ".join(found)
            + "\nTake them out of every commit, stash and staged change before anything is pushed. One that no commit "
            "names any more is gone once git has thrown it away (git reflog expire --expire-unreachable=now --all, then git gc --prune=now)."
        )
    if unknown:
        raise Refused(
            "This repository or its history holds font files this script does not know, so it cannot be told "
            "whether one is a Thmanyah font in another format:\n  "
            + "\n  ".join(sorted(unknown))
            + "\nIf the project may carry one, list its SHA-256 in tools/package.py: under KNOWN_FONTS if it goes "
            "into the package, under ONCE_HELD if only the history has it."
        )
    if closed:
        raise Refused(
            "This repository or its history holds files that cannot be looked into, so it cannot be told "
            "whether a Thmanyah font file is in one:\n  " + "\n  ".join(sorted(closed))
        )


def text_name(path):
    """A file's name, if a package can carry it."""
    try:
        path.encode("utf-8")
    except UnicodeEncodeError:
        raise Refused(f"{shown(path)} has a name that is not UTF-8 text. A package cannot carry it.") from None
    return path


def source_files(allow_dirty):
    changed = git("status", "--porcelain").strip()
    if changed and not allow_dirty:
        raise Refused(
            "The folder has uncommitted changes:\n"
            + changed
            + "\nCommit them first, so that the package is a commit. To package the folder as it is, for testing, add --allow-dirty."
        )
    files = {}
    if changed:
        for path in sorted(set(listed("ls-files", "--cached", "--others", "--exclude-standard"))):
            if path.startswith(LEFT_OUT):
                continue
            here = ROOT / path
            # A link would bring in a file or a folder from somewhere else
            # under this name.
            if here.is_symlink():
                raise Refused(f"{shown(path)} is a link to another file or folder. A package holds only files of its own.")
            if here.is_dir():
                raise Refused(f"{shown(path)} is another repository set inside this one. A package holds only files of its own.")
            # A file git tracks that is no longer in the folder is not in
            # the folder as it is.
            if not here.exists():
                continue
            if not here.is_file():
                raise Refused(f"{shown(path)} is not a file. A package holds only files.")
            files[text_name(path)] = here.read_bytes()
        return files, True
    # The commit's own files, not the folder's. git can be told to overlook
    # a file that has changed, and then reports no change above.
    blobs = {}
    for entry in git("ls-tree", "-r", "-z", "--full-tree", "HEAD").split("\0"):
        if not entry:
            continue
        (mode, kind, blob), path = entry.partition("\t")[0].split(), entry.partition("\t")[2]
        if path.startswith(LEFT_OUT):
            continue
        if mode == "120000":
            raise Refused(f"{shown(path)} is a link to another file or folder. A package holds only files of its own.")
        if kind != "blob":
            raise Refused(f"{shown(path)} is another repository set inside this one. A package holds only files of its own.")
        blobs[text_name(path)] = blob
    files.update(contents(blobs.items()))
    if set(files) != set(blobs):
        raise Refused("git did not hand over every file of the commit.")
    return files, False


def named_in_fonts_js(files):
    """fonts.js and this script must speak of the same files."""
    if "fonts.js" not in files:
        raise Refused("fonts.js is not among the files.")
    script = files["fonts.js"].decode(errors="replace")
    if f'"{THMANYAH_RESOURCES}"' not in script:
        raise Refused(f'fonts.js does not look for "{THMANYAH_RESOURCES}" in the manifest.')
    named = set(re.findall(r'"(thmanyah[a-z]+-[A-Za-z]+)"', script))
    if named != set(THMANYAH):
        raise Refused(
            "fonts.js and tools/package.py name different Thmanyah files.\n"
            f"  only in fonts.js: {sorted(named - set(THMANYAH))}\n"
            f"  only in tools/package.py: {sorted(set(THMANYAH) - named)}"
        )


def manifest_of(files):
    """The manifest, as text and as what it says, and its version."""
    try:
        text = files["manifest.json"].decode("utf-8")
        manifest = json.loads(text)
        return text, manifest, manifest["version"]
    except (KeyError, TypeError, ValueError):
        raise Refused("manifest.json is missing, is not UTF-8 JSON, or names no version.") from None


def add_thmanyah(files):
    for name, expected in THMANYAH.items():
        source = ROOT / THMANYAH_SOURCE.format(name)
        if not source.is_file():
            raise Refused(
                f"{source.relative_to(ROOT)} is missing. Download the fonts from https://font.thmanyah.com and put "
                f"the .otf files in {Path(THMANYAH_SOURCE).parent}/ ({', '.join(sorted(THMANYAH))})."
            )
        data = source.read_bytes()
        if sha256(data) != expected:
            raise Refused(
                f"{source.relative_to(ROOT)} is not the file this was written for (SHA-256 {sha256(data)}, "
                f"expected {expected}). If Thmanyah has published a new version, run tools/thmanyah-gaps.py, "
                "update fonts.js, then update the hashes in tools/package.py."
            )
        files[THMANYAH_PACKED.format(name)] = gzip.compress(data, compresslevel=9, mtime=0)

    # What is added to the manifest: the files are offered to the pages the
    # fonts already named there are offered to, in an entry of their own,
    # under an address that changes with every session.
    manifest = manifest_of(files)[0]
    beside = re.search(r'"resources": \[[^\]]*"fonts/\*\.ttf"[^\]]*\],\s*"matches": (\[[^\]]*\])\s*\}', manifest)
    if not beside or manifest.count('"fonts/*.ttf"') != 1:
        raise Refused('manifest.json should name "fonts/*.ttf" once, under web_accessible_resources, with the pages it is offered to.')
    entry = f',\n    {{\n      "resources": ["{THMANYAH_RESOURCES}"],\n      "matches": {beside.group(1)},\n      "use_dynamic_url": true\n    }}'
    files["manifest.json"] = (manifest[: beside.end()] + entry + manifest[beside.end() :]).encode()


class Linked(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ("src", "href") and value and "//" not in value:
                self.paths.append(value)


def check(zip_path, version, with_thmanyah):
    """Reads the zip back and refuses it if anything in it is not as meant."""
    with zipfile.ZipFile(zip_path) as package:
        wrong = package.testzip()
        if wrong:
            raise Refused(f"{wrong} is damaged in the zip.")
        files = {info.filename: package.read(info) for info in package.infolist()}

    manifest = manifest_of(files)[1]
    if manifest["version"] != version:
        raise Refused("The zip's manifest has another version.")
    try:
        if len(manifest["description"]) > 132:
            raise Refused(f"The description is {len(manifest['description'])} characters; the Web Store allows 132.")

        needed = {manifest["background"]["service_worker"], manifest["action"]["default_popup"]}
        needed.update(manifest["icons"].values())
        needed.update(manifest["action"]["default_icon"].values())
        for scripts in manifest["content_scripts"]:
            needed.update(scripts.get("js", []))
            needed.update(scripts.get("css", []))
        resources = manifest["web_accessible_resources"]
        patterns = [path for entry in resources for path in entry["resources"]]
        needed.update(path for path in patterns if "*" not in path)
        page = Linked()
        page.feed(files[manifest["action"]["default_popup"]].decode("utf-8"))
        needed.update(page.paths)
    except (KeyError, TypeError, AttributeError, ValueError) as error:
        raise Refused(f"manifest.json is not laid out as this script reads it, or names a popup that is missing or is not UTF-8 ({type(error).__name__}: {error}).") from None
    missing = sorted(needed - set(files))
    if missing:
        raise Refused(f"The manifest or the popup names files the zip does not have: {missing}")
    for pattern in patterns:
        if "*" in pattern and not any(re.fullmatch(re.escape(pattern).replace(r"\*", "[^/]*"), path) for path in files):
            raise Refused(f'Nothing in the zip matches "{pattern}", which the manifest offers to pages.')

    left_in = sorted(path for path in files if path.startswith(LEFT_OUT) or path.startswith(".") or "/." in path)
    if left_in:
        raise Refused(f"The zip holds files that are not part of the extension: {left_in}")

    # Exact names, letter case included: a name that differs only by case
    # still loads on a Mac and on Windows, and not on Linux or ChromeOS.
    thmanyah = {path for path in files if THMANYAH_FILE.search(path)}
    expected = {THMANYAH_PACKED.format(name) for name in THMANYAH} if with_thmanyah else set()
    if thmanyah != expected:
        raise Refused(
            f"The zip's Thmanyah files are not the ones meant.\n  extra: {sorted(thmanyah - expected)}\n  missing: {sorted(expected - thmanyah)}"
        )
    if (THMANYAH_RESOURCES in patterns) != with_thmanyah:
        raise Refused("The zip's manifest and its Thmanyah files disagree.")
    for entry in resources:
        if THMANYAH_RESOURCES in entry["resources"] and (entry["resources"] != [THMANYAH_RESOURCES] or entry.get("use_dynamic_url") is not True):
            raise Refused("The zip's manifest should offer the Thmanyah files in an entry of their own, with use_dynamic_url.")
    for name, expected_hash in THMANYAH.items() if with_thmanyah else ():
        if sha256(gzip.decompress(files[THMANYAH_PACKED.format(name)])) != expected_hash:
            raise Refused(f"{name} does not unpack to the official file.")

    # By what each file holds, whatever it is called and also inside
    # anything that can be unpacked (see opened): an official Thmanyah file
    # anywhere but its place, or a font file this script does not know.
    for path, data in files.items():
        try:
            for inside, how in held(data):
                name = official(inside)
                if name and not (with_thmanyah and path == THMANYAH_PACKED.format(name) and how == ("gzip",)):
                    raise Refused(f"{path} {'holds' if how else 'is'} the official {name}.otf, which does not belong there.")
                if not name and font(inside) and not (not how and KNOWN_FONTS.get(path) == sha256(data)):
                    raise Refused(f"{path} {'holds' if how else 'is'} a font file this script does not know. If it belongs in the package, add it to KNOWN_FONTS in tools/package.py.")
        except Closed as why:
            raise Refused(f"{path} cannot be looked into ({why}), so it cannot be told what the package would carry.") from None
    return files


def main():
    parser = argparse.ArgumentParser(description="Builds the Chrome Web Store package.")
    parser.add_argument("fonts", choices=["with-thmanyah", "without-thmanyah"])
    parser.add_argument("--allow-dirty", action="store_true", help="package the folder as it is, for testing")
    parser.add_argument("--out", default="dist", help="where to write, from the repository's root (default: dist)")
    args = parser.parse_args()
    with_thmanyah = args.fonts == "with-thmanyah"

    never_committed()
    files, dirty = source_files(args.allow_dirty)
    named_in_fonts_js(files)
    version = manifest_of(files)[2]
    if with_thmanyah:
        add_thmanyah(files)

    name = f"{NAME}-{version}" + ("" if with_thmanyah else "-without-thmanyah") + ("-dirty" if dirty else "")
    out = (ROOT / args.out).resolve()
    if out.exists() and not out.is_dir():
        raise Refused(f"--out {args.out} is a file. It names the folder the package is written to.")
    folder, zip_path = out / name, out / f"{name}.zip"
    # Written into a repository where git does not ignore it, the package
    # could be committed, fonts and all; in this one it would also be taken
    # for files of the extension by the next package. git is asked from the
    # nearest folder that exists, so that it is the one to say which
    # repository that is and what a name means there, letter case included.
    near = out
    while not near.is_dir():
        near = near.parent
    if ask_git(["rev-parse", "--is-inside-work-tree"], near).stdout.strip() == b"true":
        for made in (folder, zip_path):
            written = f"{made.relative_to(near)}{'/' if made is folder else ''}"
            if ask_git(["check-ignore", "-q", "--", written], near).returncode:
                top = ask_git(["rev-parse", "--show-toplevel"], near).stdout.decode(errors="replace").strip()
                raise Refused(f"--out {args.out} is in a git repository ({top}) that does not ignore {made.name} there. Write to dist, to another folder that git ignores, or outside any repository.")
    # Written under other names and checked there: a package that is refused
    # leaves nothing behind under the name of a good one.
    being_made, being_zipped = out / f".{name}.being-made", out / f".{name}.being-made.zip"
    try:
        shutil.rmtree(being_made, ignore_errors=True)
        for path, data in files.items():
            (being_made / path).parent.mkdir(parents=True, exist_ok=True)
            (being_made / path).write_bytes(data)

        # The same files in the same order with the commit's date give the
        # same zip every time.
        year, month, day, hour, minute, second = map(int, re.split(r"\D", git("log", "-1", "--format=%cd", "--date=format:%Y-%m-%d-%H-%M-%S").strip()))
        with zipfile.ZipFile(being_zipped, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as package:
            for path in sorted(files):
                info = zipfile.ZipInfo(path, (year, month, day, hour, minute, second))
                info.compress_type = zipfile.ZIP_DEFLATED
                info.external_attr = 0o644 << 16
                package.writestr(info, files[path])

        packed = check(being_zipped, version, with_thmanyah)
        if packed != files:
            raise Refused("The zip does not hold what was put in it.")
        shutil.rmtree(folder, ignore_errors=True)
        being_made.rename(folder)
        being_zipped.replace(zip_path)
    finally:
        shutil.rmtree(being_made, ignore_errors=True)
        being_zipped.unlink(missing_ok=True)

    print(f"{zip_path}  {zip_path.stat().st_size:,} bytes, {len(packed)} files, version {version}")
    print(f"  SHA-256 {sha256(zip_path.read_bytes())}")
    print(f"  commit {git('rev-parse', 'HEAD').strip()}" + (" plus uncommitted changes" if dirty else ""))
    print("  Thmanyah fonts: " + (f"{len(THMANYAH)} official files, each checked" if with_thmanyah else "none"))
    print(f"  unpacked copy: {folder}/")


if __name__ == "__main__":
    try:
        main()
    except Refused as refused:
        sys.exit(f"Not packaged.\n{refused}")
    except OSError as failed:
        # A folder that cannot be written to, a disk that is full.
        sys.exit(f"Not packaged.\n{failed}")
