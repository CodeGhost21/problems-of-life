# Problems of Life: the public record

Every answer sent through the site and judged, one JSON object per line, written by
.github/workflows/ledger.yml from the server's records. Files are only ever added. The first line of each
file names the SHA-256 of the previous file, so the files form a chain. Format: docs/answer-protocol.md
on main, section 6. The answer files themselves are not here: they are in S3, named by their sha256.
